import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createGameServer } from '../game-server.mjs';

export const toolsDir = fileURLToPath(new URL('.', import.meta.url));
export const tempDir = resolve(toolsDir, '.tmp');
const chromePath = process.env.CHROME ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function withTimeout(promise, milliseconds, message) {
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), milliseconds);
  });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}

export async function waitFor(action, message, milliseconds = 15000) {
  const deadline = Date.now() + milliseconds;
  while (Date.now() < deadline) {
    const result = await action();
    if (result) return result;
    await delay(85);
  }
  throw new Error(message);
}

export async function evaluate(devTools, expression) {
  const { result, exceptionDetails } = await devTools.send('Runtime.evaluate', {
    expression, awaitPromise: true, returnByValue: true,
  });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}

export async function navigate(devTools, url) {
  const navigation = await devTools.send('Page.navigate', { url });
  if (navigation.errorText) throw new Error(navigation.errorText);
}

async function connectDevTools(url, pageErrors) {
  const socket = new WebSocket(url);
  const pending = new Map();
  let serial = 0;
  const report = message => {
    pageErrors.push(message);
    console.error(message);
  };
  socket.addEventListener('message', event => {
    const packet = JSON.parse(event.data);
    const response = pending.get(packet.id);
    if (response) {
      pending.delete(packet.id);
      if (packet.error) response.reject(new Error(packet.error.message));
      else response.resolve(packet.result);
    }
    const { method, params } = packet;
    if (method === 'Runtime.exceptionThrown') {
      const detail = params.exceptionDetails;
      report(detail.exception?.description ?? detail.text);
    } else if (method === 'Runtime.consoleAPICalled' && (params.type === 'error' || params.type === 'assert')) {
      report(params.args.map(argument => argument.description ?? argument.value).join(' '));
    } else if (method === 'Log.entryAdded' && params.entry.level === 'error') {
      report(params.entry.text);
    }
  });
  socket.addEventListener('close', () => {
    for (const response of pending.values()) response.reject(new Error('Chrome closed the DevTools connection'));
    pending.clear();
  });
  try {
    await withTimeout(new Promise((resolveOpen, rejectOpen) => {
      socket.addEventListener('open', resolveOpen, { once: true });
      socket.addEventListener('error', () => rejectOpen(new Error('DevTools WebSocket failed')), { once: true });
    }), 5000, 'DevTools WebSocket connection timed out');
  } catch (error) {
    socket.close();
    throw error;
  }
  return {
    close: () => socket.close(),
    send(method, params = {}) {
      const id = ++serial;
      const response = new Promise((resolveRequest, reject) => {
        pending.set(id, { resolve: resolveRequest, reject });
        socket.send(JSON.stringify({ id, method, params }));
      });
      return withTimeout(response, 7000, `DevTools timed out on ${method}`).finally(() => pending.delete(id));
    },
  };
}

export async function withGameBrowser(run) {
  await mkdir(tempDir, { recursive: true });
  const profile = await mkdtemp(join(tempDir, 'chrome-'));
  const server = createGameServer();
  const pageErrors = [];
  let browser;
  let devTools;
  let closed;
  let browserIsClosed = false;
  let browserError;
  let browserLog = '';
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const origin = `http://127.0.0.1:${server.address().port}`;
    browser = spawn(chromePath, [
      '--headless=new', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1',
      '--disable-gpu',
      ...(process.env.MOSSBACK_CHROME_NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
      '--disable-background-networking', '--disable-component-update', '--disable-extensions',
      '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`, 'about:blank',
    ], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    browser.on('error', error => { browserError = error; });
    closed = new Promise(resolveClose => browser.once('close', () => {
      browserIsClosed = true;
      resolveClose();
    }));
    browser.stderr.on('data', chunk => { browserLog = (browserLog + chunk).slice(-1600); });
    const port = await waitFor(async () => {
      if (browserError) throw browserError;
      if (browserIsClosed) throw new Error(`Chrome exited before DevTools was ready. ${browserLog.trim()}`);
      try {
        const text = await readFile(join(profile, 'DevToolsActivePort'), 'utf8');
        return Number(text.split('\n')[0]);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        return false;
      }
    }, 'Chrome did not create DevToolsActivePort');
    const targets = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(5000) });
    const page = (await targets.json()).find(target => target.type === 'page');
    if (!page) throw new Error('Chrome DevTools did not expose a page');
    devTools = await connectDevTools(page.webSocketDebuggerUrl, pageErrors);
    await devTools.send('Page.enable');
    await devTools.send('Runtime.enable');
    await devTools.send('Log.enable');
    await devTools.send('Emulation.setDeviceMetricsOverride', {
      width: 1280, height: 800, deviceScaleFactor: 1, mobile: false,
    });
    await run(devTools, origin, pageErrors);
    if (pageErrors.length) throw new Error(`Chrome reported page errors: ${pageErrors[0]}`);
  } catch (error) {
    if (browserLog.trim()) console.error(browserLog.trim());
    throw error;
  } finally {
    if (devTools && !browserIsClosed) {
      await Promise.race([devTools.send('Browser.close').catch(() => {}), closed, delay(1000)]);
      devTools.close();
      await Promise.race([closed, delay(1000)]);
    }
    if (browser && !browserIsClosed && browser.pid) {
      if (process.platform === 'win32') {
        const terminate = spawn('taskkill.exe', ['/pid', String(browser.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
        await withTimeout(once(terminate, 'close'), 3000, 'Chrome process tree did not stop').catch(() => {});
      }
      if (!browserIsClosed) browser.kill('SIGKILL');
      await Promise.race([closed, delay(1000)]);
    }
    server.close();
    server.closeAllConnections();
    const underTemp = relative(tempDir, profile);
    if (underTemp.startsWith('chrome-') && !isAbsolute(underTemp) && !underTemp.includes('..')) {
      await rm(profile, { recursive: true, force: true, maxRetries: 3 }).catch(error => console.error(error.message));
    }
  }
}

