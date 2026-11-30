import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { evaluate, navigate, toolsDir, waitFor, withGameBrowser } from './game-browser.mjs';

const shotsDir = resolve(toolsDir, '../screenshots');
const limit = 256 * 1024;

async function captureShot(devTools, origin, shot, pageErrors) {
  const url = `${origin}/?shot=${encodeURIComponent(shot.name)}&seed=${shot.seed}`;
  await navigate(devTools, url);
  await waitFor(async () => {
    if (pageErrors.length) throw new Error(`Page errors while rendering ${shot.name}`);
    try {
      return await evaluate(devTools, `location.href === ${JSON.stringify(url)} && window.__shotReady === true &&
        document.title.startsWith('MOSSBACK') && typeof window.__mossbackPlaytest === 'undefined'`);
    } catch (error) {
      if (!/execution context|cannot find context/i.test(error.message)) throw error;
      return false;
    }
  }, `Game never set __shotReady for ${shot.name}`);
  for (let quality = 94; quality >= 10; quality -= 7) {
    const image = await devTools.send('Page.captureScreenshot', { format: 'jpeg', quality });
    const bytes = Buffer.from(image.data, 'base64');
    if (pageErrors.length) throw new Error(`Page errors while capturing ${shot.name}`);
    if (bytes.length > limit) continue;
    await writeFile(join(shotsDir, `${shot.name}.jpg`), bytes);
    console.log(`${shot.name}.jpg (${bytes.length} bytes, JPEG quality ${quality})`);
    return;
  }
  throw new Error(`Could not fit ${shot.name} under ${limit} bytes`);
}

try {
  const shots = JSON.parse(await readFile(join(toolsDir, 'shots.json'), 'utf8'));
  const names = new Set(process.argv.slice(2));
  const selected = names.size ? shots.filter(shot => names.has(shot.name)) : shots;
  if (names.size && selected.length !== names.size) throw new Error('Unknown screenshot name');
  await mkdir(shotsDir, { recursive: true });
  await withGameBrowser(async (devTools, origin, pageErrors) => {
    for (const shot of selected) await captureShot(devTools, origin, shot, pageErrors);
  });
} catch (error) {
  console.error(`MOSSBACK screenshot capture failed: ${error.message}`);
  process.exitCode = 1;
}
