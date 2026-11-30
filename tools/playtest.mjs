import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DAY_SECONDS, NIGHT_COUNT, NIGHT_START } from '../game/src/day-cycle.mjs';
import { evaluate, navigate, tempDir, waitFor, withGameBrowser } from './game-browser.mjs';

const keys = {
  Enter: ['Enter', 13], Escape: ['Escape', 27], ArrowDown: ['ArrowDown', 40],
  c: ['KeyC', 67], r: ['KeyR', 82],
};

async function playtest(cdp, origin, pageErrors) {
  const checkErrors = () => assert.equal(pageErrors.length, 0, pageErrors[0]);
  const js = expression => evaluate(cdp, expression);
  const hook = 'window.__wildHearthPlaytest';
  const state = async () => {
    checkErrors();
    return js(`${hook}?.snapshot()`);
  };
  const until = (description, test) => waitFor(async () => {
    const current = await state();
    return current && test(current) && current;
  }, description);

  async function key(key, type, autoRepeat = false) {
    const [code, windowsVirtualKeyCode] = keys[key];
    await cdp.send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode, autoRepeat });
  }

  async function press(name) {
    await key(name, 'keyDown');
    await key(name, 'keyUp');
  }

  async function click(x, y, { left, top, unit }) {
    const point = { x: left + x * unit, y: top + y * unit };
    const button = { ...point, button: 'left', clickCount: 1 };
    await cdp.send('Input.dispatchMouseEvent', { ...button, type: 'mousePressed', buttons: 1 });
    await cdp.send('Input.dispatchMouseEvent', { ...button, type: 'mouseReleased', buttons: 0 });
  }

  async function clickWorld({ x, y }) {
    const { viewport, camera } = await state();
    await click(viewport.width / 2 + (x - camera.x) * viewport.zoom,
      viewport.height * 0.48 + (y - camera.y) * viewport.zoom, viewport);
  }

  async function capture(name) {
    await js('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))');
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    checkErrors();
    await writeFile(join(tempDir, `playtest-${name}.png`), Buffer.from(data, 'base64'));
    console.log(name);
  }

  const url = `${origin}/?playtest=1&seed=834`;
  await navigate(cdp, url);
  await waitFor(async () => {
    checkErrors();
    try {
      return await js(`location.href === ${JSON.stringify(url)} && Boolean(${hook})`);
    } catch (error) {
      if (!/execution context|cannot find context/i.test(error.message)) throw error;
      return false;
    }
  }, 'The normal title did not load');
  const title = await state();
  assert.equal(title.screen, 'title');
  assert.equal(title.audio, 'idle');
  await capture('01-title');

  await press('Enter');
  const started = await until('Enter did not start the expedition', current => current.screen === 'playing');
  assert.equal(started.focused, true);
  assert.equal(started.clock.day, 1);
  assert.equal(started.clock.night, false);
  assert.deepEqual(started.structures, []);
  await until('Audio did not start after a trusted key press', current => current.audio === 'running');
  await capture('02-started');

  await key('ArrowDown', 'keyDown');
  try {
    await until('Holding ArrowDown did not move the player', current => current.player.y >= started.player.y + 12);
  } finally {
    await key('ArrowDown', 'keyUp');
  }
  const walked = await state();
  assert.equal(walked.player.x, started.player.x);
  assert.ok(walked.player.y > started.player.y);
  await capture('03-walked');

  for (const [kind, item, amount] of [['tree', 'wood', 4], ['rock', 'stone', 2]]) {
    const target = walked.nearby.find(node => node.kind === kind && Math.hypot(node.x, node.y) < 79);
    assert.ok(target, `Missing starter ${kind}`);
    for (let count = 0; count < amount;) {
      await until('Attack cooldown did not expire', current => current.cooldown === 0);
      await clickWorld({ x: target.x, y: target.y - 14 });
      const gathered = await until(`Click did not gather ${item}`, current => current.inventory[item] > count);
      count = gathered.inventory[item];
      if (kind === 'tree' && count === 1) await capture('04-gathered');
    }
  }
  assert.deepEqual(await js(`[ ${hook}.snapshot().inventory.wood, ${hook}.snapshot().inventory.stone ]`), [4, 2]);
  await until('Attack cooldown did not expire before testing crafting', current => current.cooldown === 0);

  async function openCrafting() {
    await press('c');
    const { viewport, craftPanel, hotbar } = await until('C did not open crafting', current => current.crafting);
    return { viewport, hotbar, ...craftPanel };
  }

  const crafting = await openCrafting();
  await capture('05-crafting');
  await click(crafting.x + 180, crafting.y + 147, crafting.viewport);
  const gapClick = await state();
  assert.equal(gapClick.crafting, true, 'Clicking between recipe rows must leave crafting open');
  assert.equal(gapClick.cooldown, 0, 'Clicking the panel must not swing at the world');
  assert.equal(gapClick.inventory.wood, 4);
  assert.equal(gapClick.inventory.campfire, 0);

  await click(crafting.x + 185, crafting.y + 100, crafting.viewport);
  const fire = await until('Recipe click did not craft a campfire', current => current.inventory.campfire === 1);
  assert.equal(fire.inventory.wood, 0);
  assert.equal(fire.inventory.stone, 0);
  assert.equal(fire.selected, 'campfire');
  assert.equal(fire.crafting, false);
  await capture('06-crafted-campfire');
  await clickWorld({ x: 0, y: 104 });
  const firePlaced = await until('World click did not place the campfire', current => current.structures.length === 1);
  assert.equal(firePlaced.structures[0].kind, 'campfire');
  assert.equal(firePlaced.inventory.campfire, 0);
  await capture('07-placed-campfire');

  await js(`${hook}.grantMaterials({ wood: 3 })`);
  const wallMenu = await openCrafting();
  await click(wallMenu.x + 185, wallMenu.y + 187, wallMenu.viewport);
  const wall = await until('Recipe click did not craft a wall', current => current.inventory.wall === 1);
  assert.equal(wall.selected, 'wall');
  assert.equal(wall.inventory.wood, 0);
  await capture('08-crafted-wall');
  await clickWorld({ x: 0, y: -52 });
  const wallPlaced = await until('World click did not place the wall', current => current.structures.length === 2);
  assert.equal(wallPlaced.structures[1].kind, 'wall');
  assert.equal(wallPlaced.inventory.wall, 0);
  await capture('09-placed-wall');

  await js(`${hook}.advanceClockTo(${DAY_SECONDS * NIGHT_START - 0.1})`);
  const night = await until('Night did not begin or spawn a Gloam',
    current => current.clock.night && current.creatures.length > 0);
  assert.equal(night.clock.day, 1);
  await capture('10-night');

  // Leave a movement key held across Escape and send a repeat after resuming.
  await key('ArrowDown', 'keyDown');
  await press('Escape');
  const paused = await until('Escape did not pause', current => current.screen === 'paused');
  await capture('11-paused');
  const frozen = await state();
  assert.equal(frozen.elapsed, paused.elapsed);
  assert.deepEqual(frozen.player, paused.player);
  await press('Escape');
  await key('ArrowDown', 'keyDown', true);
  const resumed = await until('Escape did not resume the clock', current =>
    current.screen === 'playing' && current.elapsed > frozen.elapsed + 0.2);
  await key('ArrowDown', 'keyUp');
  assert.equal(resumed.player.y, frozen.player.y, 'A repeated held key resumed movement');
  await capture('12-resumed');

  for (let attempt = 0; attempt < 13 && (await state()).screen === 'playing'; attempt++) {
    await js(`${hook}.advanceSimulation(24)`);
  }
  const dead = await state();
  assert.equal(dead.screen, 'dead');
  assert.equal(dead.outcome, 'dead');
  assert.equal(dead.player.health, 0);
  await capture('13-dead');

  await press('r');
  const restarted = await until('R did not restart', current => current.screen === 'playing');
  assert.equal(restarted.outcome, 'playing');
  assert.equal(restarted.player.health, 100);
  assert.ok(restarted.elapsed < 2);
  assert.deepEqual(Object.values(restarted.inventory), [0, 0, 0, 0, 0, 0]);
  assert.deepEqual(restarted.structures, []);
  await capture('14-restarted');

  for (const [width, height] of [[800, 480], [640, 900], [1800, 560]]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    const compact = await until('Canvas did not resize', current =>
      Math.abs(current.viewport.width * current.viewport.unit + 2 * current.viewport.left - width) < 1 &&
      Math.abs(current.viewport.height * current.viewport.unit + 2 * current.viewport.top - height) < 1);
    assert.ok(compact.viewport.left >= 0 && compact.viewport.top >= 0);
    const menu = await openCrafting();
    assert.ok(menu.x >= 0 && menu.x + 346 <= menu.viewport.width);
    assert.ok(menu.y >= 179 && menu.y + 343 < menu.hotbar.y - 36, 'Crafting must fit between the clock and hotbar');
    await press('c');
    await until('C did not close crafting', current => !current.crafting);
  }
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

  await js(`${hook}.advanceClockTo(${DAY_SECONDS * (NIGHT_COUNT - 0.01)})`);
  const finalNight = await until('Did not reach the final night', current => current.clock.night && current.clock.day === NIGHT_COUNT);
  assert.equal(finalNight.clock.completed, NIGHT_COUNT - 1);
  assert.equal(finalNight.outcome, 'playing');
  const victory = await until('The third dawn did not trigger victory', current => current.screen === 'victory');
  assert.equal(victory.outcome, 'victory');
  assert.equal(victory.clock.completed, NIGHT_COUNT);
  assert.ok(victory.player.health > 0);
  await capture('15-victory');
}

try {
  await withGameBrowser(playtest);
  console.log('Playtest passed. PNGs are in tools/.tmp/.');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
