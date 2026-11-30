import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DAY_SECONDS } from '../game/src/world/journey.mjs';
import { CENTER_Y } from '../game/src/render/scene.js';
import { evaluate, navigate, tempDir, waitFor, withGameBrowser } from './game-browser.mjs';

const KEYS = {
  Enter: ['Enter', 13], Escape: ['Escape', 27], ArrowDown: ['ArrowDown', 40], ArrowUp: ['ArrowUp', 38],
  c: ['KeyC', 67], f: ['KeyF', 70], e: ['KeyE', 69], r: ['KeyR', 82], m: ['KeyM', 77],
  2: ['Digit2', 50], 6: ['Digit6', 54],
};

async function playtest(cdp, origin, pageErrors) {
  const hook = 'window.__mossbackPlaytest';
  const js = expression => evaluate(cdp, expression);
  const checkErrors = () => assert.equal(pageErrors.length, 0, pageErrors[0]);

  async function documentAt(url, condition) {
    await navigate(cdp, url);
    await waitFor(async () => {
      checkErrors();
      try {
        return await js('location.href === ' + JSON.stringify(url) +
          ' && document.readyState === "complete" && (' + condition + ')');
      } catch (error) {
        if (!/execution context|cannot find context/i.test(error.message)) throw error;
        return false;
      }
    }, 'MOSSBACK did not load at ' + url);
  }

  async function state() {
    checkErrors();
    return js(hook + '?.snapshot()');
  }

  const until = (description, predicate) => waitFor(async () => {
    const current = await state();
    return current && predicate(current) && current;
  }, description);

  async function key(name, type, autoRepeat = false) {
    const [code, windowsVirtualKeyCode] = KEYS[name];
    await cdp.send('Input.dispatchKeyEvent', { type, key: name, code, windowsVirtualKeyCode, autoRepeat });
  }

  async function press(name) {
    await key(name, 'keyDown');
    await key(name, 'keyUp');
  }

  async function click(x, y, { left, top, unit }) {
    const pointer = { x: left + x * unit, y: top + y * unit };
    const button = { ...pointer, button: 'left', clickCount: 1 };
    await cdp.send('Input.dispatchMouseEvent', { ...pointer, type: 'mouseMoved' });
    await cdp.send('Input.dispatchMouseEvent', { ...button, type: 'mousePressed', buttons: 1 });
    await cdp.send('Input.dispatchMouseEvent', { ...button, type: 'mouseReleased', buttons: 0 });
  }

  async function clickWorld({ x, y }) {
    const { viewport, camera } = await state();
    await click(viewport.width / 2 + (x - camera.x) * camera.zoom,
      viewport.height * CENTER_Y + (y - camera.y) * camera.zoom, viewport);
  }

  async function capture(name) {
    await js('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))');
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    checkErrors();
    await writeFile(join(tempDir, 'playtest-' + name + '.png'), Buffer.from(data, 'base64'));
    console.log(name);
  }

  await documentAt(origin + '/?seed=834', 'Boolean(document.querySelector("canvas"))');
  assert.equal(await js('typeof ' + hook), 'undefined');
  await documentAt(origin + '/?playtest=1&seed=834', 'Boolean(' + hook + ')');
  const title = await state();
  assert.equal(title.screen, 'title');
  assert.equal(title.audio, 'idle');
  await capture('01-title');

  await press('Enter');
  const start = await until('Enter did not begin the crossing', current => current.screen === 'playing');
  assert.equal(start.focused, true);
  assert.equal(start.clock.day, 1);
  assert.equal(start.hearth, null);
  assert.equal(start.forecast.weather, 'Clear');
  await until('Trusted input did not unlock WebAudio', current => current.audio === 'running');
  await press('m');
  assert.equal((await state()).muted, true);
  await press('m');
  assert.equal((await state()).muted, false);

  await key('ArrowDown', 'keyDown');
  try {
    await until('Movement did not respond to ArrowDown', current => current.player.y > start.player.y + 11);
  } finally {
    await key('ArrowDown', 'keyUp');
  }
  const walked = await state();
  assert.equal(walked.player.x, start.player.x);
  await capture('02-walked');
  await key('ArrowUp', 'keyDown');
  try {
    await until('ArrowUp did not return to the starter clearing', current => current.player.y < 14);
  } finally {
    await key('ArrowUp', 'keyUp');
  }
  const clearing = await until('Movement did not settle', current => Math.abs(current.player.vy) < 5);

  for (const [kind, item, count] of [['reedwood', 'wood', 4], ['shellstone', 'stone', 2], ['glowcap', 'food', 2]]) {
    const node = clearing.nodes.find(node =>
      node.kind === kind && Math.hypot(node.x - clearing.player.x, node.y - clearing.player.y) < 95);
    assert.ok(node, 'Starter ' + kind + ' must be in reach');
    for (let i = 0; i < count; i++) {
      await until('Swing cooldown did not expire', current => current.cooldown === 0);
      await clickWorld(node);
      await until('Click did not gather ' + item, current => current.inventory[item] > i);
    }
  }
  await capture('03-gathered');
  await press('c');
  const craft = await until('C did not open crafting', current => current.crafting);
  await capture('04-crafting');
  const recipe = craft.craftPanel.rows[0];
  await click(recipe.x + 110, recipe.y + 18, craft.viewport);
  await until('Recipe click did not select hearth', current => current.placement === 'hearth');
  await clickWorld((await state()).player);
  const invalid = await state();
  assert.equal(invalid.placement, 'hearth');
  assert.equal(invalid.inventory.wood, 4);

  await clickWorld({ x: -8, y: invalid.player.y + 62 });
  const built = await until('Click did not place a hearth', current => current.hearth);
  assert.equal(built.inventory.wood, 0);
  assert.equal(built.placement, null);
  await js(hook + '.grantMaterials({wood: 10, stone: 4, food: 1})');
  const beforeFeeding = (await state()).hearth.fuel;
  await press('f');
  const fed = await until('F did not feed the hearth', current => current.hearth.fuel > beforeFeeding + 5);
  assert.equal(fed.inventory.wood, 9);

  const beforeRaw = await state();
  await press('e');
  await until('E did not eat a raw glowcap', current => current.inventory.food === beforeRaw.inventory.food - 1);
  await js(hook + '.advanceSimulation(22)');
  const beforeRoasting = await state();
  await press('r');
  const roasted = await until('R did not roast a glowcap', current => current.inventory.food === beforeRoasting.inventory.food - 1);
  assert.ok(roasted.player.hunger > beforeRoasting.player.hunger);

  await press('c');
  await press('6');
  await until('Crafting shortcut 6 did not equip a spear', current => current.weapon === 'spear');
  await press('c');
  await press('2');
  await until('Crafting shortcut 2 did not select a wall', current => current.placement === 'wall');
  await clickWorld({ x: 112, y: built.hearth.y + 4 });
  await until('Click did not place a thorn wall', current => current.structures.some(item => item.kind === 'wall'));
  await capture('05-camp');

  const field = await state();
  await js(hook + '.advanceSimulation(' + (field.duskAt + 2 - field.elapsed) + ')');
  const dusk = await until('Dusk did not begin', current => current.clock.dusk);
  assert.equal(dusk.arrivals.length, 0);
  await capture('06-dusk');
  await js(hook + '.advanceSimulation(' + (DAY_SECONDS + dusk.forecast.arrivals[0].at + 0.5 - dusk.elapsed) + ')');
  const night = await until('Forecast wave did not spawn', current => current.clock.night && current.arrivals.length > 0);
  const expected = night.forecast.arrivals[0];
  assert.deepEqual(night.arrivals.map(({ kind, count, side }) => ({ kind, count, side })),
    [{ kind: expected.kind, count: expected.count, side: expected.side }]);
  await capture('07-night');

  await key('ArrowDown', 'keyDown');
  await press('Escape');
  const paused = await until('Escape did not pause', current => current.screen === 'paused');
  await capture('08-paused');
  const frozen = await state();
  assert.equal(frozen.elapsed, paused.elapsed);
  assert.deepEqual(frozen.player, paused.player);
  await press('Escape');
  await key('ArrowDown', 'keyDown', true);
  const resumed = await until('Escape did not resume', current => current.screen === 'playing');
  await until('Game did not tick after resuming', current => current.elapsed > resumed.elapsed + 0.15);
  await key('ArrowDown', 'keyUp');
  assert.ok(Math.abs((await state()).player.y - resumed.player.y) < 15);
  console.log('MOSSBACK Chrome playtest passed.');
}

try {
  await withGameBrowser(playtest);
} catch (error) {
  console.error('MOSSBACK playtest failed: ' + error.message);
  process.exitCode = 1;
}
