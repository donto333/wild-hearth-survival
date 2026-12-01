import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CYCLE, DAY_SECONDS, REGIONS } from '../game/src/world/journey.mjs';
import { distance } from '../game/src/core/math.mjs';
import { beltLayout } from '../game/src/hud/camp-status.js';
import { overlaps, withinFrame } from '../game/src/render/geometry.js';
import { toScreen } from '../game/src/render/scene.js';
import { blockingWall } from '../game/src/world/shell.mjs';
import { evaluate, navigate, tempDir, waitFor, withGameBrowser } from './game-browser.mjs';

const KEYS = {
  Enter: ['Enter', 13], Escape: ['Escape', 27], ArrowDown: ['ArrowDown', 40], ArrowUp: ['ArrowUp', 38],
  ArrowLeft: ['ArrowLeft', 37], ArrowRight: ['ArrowRight', 39],
  c: ['KeyC', 67], f: ['KeyF', 70], e: ['KeyE', 69], r: ['KeyR', 82], m: ['KeyM', 77],
  h: ['KeyH', 72], q: ['KeyQ', 81],
  2: ['Digit2', 50], 3: ['Digit3', 51], 4: ['Digit4', 52], 6: ['Digit6', 54], 7: ['Digit7', 55],
};

const DIRECTIONS = [['ArrowLeft', -1, 0], ['ArrowRight', 1, 0], ['ArrowUp', 0, -1], ['ArrowDown', 0, 1]];

function dodgeDirection({ player, hearth, creatures, structures }) {
  const charger = creatures.find(enemy => (enemy.mode === 'windup' || enemy.mode === 'charge') &&
    distance(player, enemy) < 365);
  if (!charger) return null;
  const nx = -Math.sin(charger.chargeAngle);
  const ny = Math.cos(charger.chargeAngle);
  const across = (player.x - charger.x) * nx + (player.y - charger.y) * ny;
  if (Math.abs(across) > charger.radius + 27) return null;
  const options = DIRECTIONS.map(([key, dx, dy]) => {
    const end = { x: player.x + dx * 71, y: player.y + dy * 71 };
    const blocked = [22, 44, 66].some(step =>
      blockingWall({ structures }, player.x + dx * step, player.y + dy * step, 12));
    const clearance = Math.abs(across + 71 * (dx * nx + dy * ny));
    const score = clearance - Math.max(0, distance(end, hearth) - 70) * 1.8;
    return { key, score, valid: !blocked && clearance > charger.radius + 20 };
  });
  return options.filter(option => option.valid).sort((a, b) => b.score - a.score)[0]?.key;
}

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

  async function move(name, seconds) {
    await key(name, 'keyDown');
    try {
      await advance(seconds);
    } finally {
      await key(name, 'keyUp');
    }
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
    const point = toScreen({ x, y }, camera, viewport.width, viewport.height);
    await click(point.x, point.y, viewport);
  }

  async function clickAction(id, { viewport }) {
    const { x, y, w, h } = beltLayout(viewport.width, viewport.height).find(entry => entry.id === id);
    await click(x + w / 2, y + h / 2, viewport);
  }

  const advance = seconds => js(hook + '.advanceSimulation(' + seconds + ')');
  const grant = items => js(hook + '.grantMaterials(' + JSON.stringify(items) + ')');

  async function resize(width, height) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    return waitFor(async () => {
      const current = await state();
      return Math.abs(current.viewport.width * current.viewport.unit - width) < 1 &&
        Math.abs(current.viewport.height * current.viewport.unit - height) < 1 && current;
    }, 'Canvas did not resize to ' + width + 'x' + height);
  }

  function checkHud({ hud, viewport }) {
    for (const [i, panel] of hud.entries()) {
      assert.ok(withinFrame(panel, viewport.width, viewport.height, 8));
      assert.ok(hud.slice(i + 1).every(other => !overlaps(panel, other, 4)), 'HUD panels overlap');
    }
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
  checkHud(await resize(1024, 640));
  checkHud(await resize(1920, 1080));
  await resize(1280, 800);
  const recipe = craft.craftPanel.rows[0];
  await click(recipe.x + 110, recipe.y + 18, craft.viewport);
  await until('Recipe click did not select hearth', current => current.placement === 'hearth');
  await clickWorld((await state()).player);
  const invalid = await state();
  assert.equal(invalid.placement, 'hearth');
  assert.equal(invalid.inventory.wood, 4);
  for (const { x, y, id } of invalid.hud) {
    if (!id) await click(x + 12, y + 8, invalid.viewport);
  }
  const blocked = await state();
  assert.equal(blocked.placement, 'hearth');
  assert.equal(blocked.cooldown, 0);

  await clickWorld({ x: -8, y: invalid.player.y + 62 });
  const built = await until('Click did not place a hearth', current => current.hearth);
  assert.equal(built.inventory.wood, 0);
  assert.equal(built.placement, null);
  await grant({ wood: 25, stone: 10, food: 1, resin: 5 });
  const beforeFeeding = (await state()).hearth.fuel;
  await press('f');
  const fed = await until('F did not feed the hearth', current => current.hearth.fuel > beforeFeeding + 5);
  assert.equal(fed.inventory.wood, 24);

  const beforeRaw = await state();
  await press('e');
  await until('E did not eat a raw glowcap', current => current.inventory.food === beforeRaw.inventory.food - 1);
  await advance(22);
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
  await clickWorld({ x: -56, y: built.hearth.y + 4 });
  await until('Click did not place a thorn wall', current => current.structures.some(item => item.kind === 'wall'));
  await press('c');
  await press('3');
  await clickWorld({ x: -104, y: built.hearth.y + 8 });
  await until('Click did not place snare spikes', current => current.structures.some(item => item.kind === 'snare'));
  await press('c');
  await press('4');
  await clickWorld({ x: built.hearth.x, y: built.hearth.y - 42 });
  await until('Click on the flame did not place a canopy', current => current.hearth.canopy);
  await press('c');
  await press('ArrowUp');
  await press('ArrowUp');
  await press('ArrowUp');
  await press('Enter');
  await until('Arrow keys and Enter did not select the lantern', current => current.placement === 'lantern');
  await clickWorld({ x: 112, y: built.hearth.y - 24 });
  await until('Click did not place a lure lantern', current => current.structures.some(item => item.kind === 'lantern'));
  assert.equal((await state()).stats.built, 5);
  await capture('05-camp');

  const field = await state();
  await advance(field.duskAt + 2 - field.elapsed);
  const dusk = await until('Dusk did not begin', current => current.clock.dusk);
  assert.equal(dusk.arrivals.length, 0);
  await capture('06-dusk');
  await advance(DAY_SECONDS + dusk.forecast.arrivals[0].at + 0.5 - dusk.elapsed);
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

  await key('ArrowDown', 'keyDown');
  await js('document.querySelector("canvas").blur()');
  const blurred = await until('Loss of focus did not pause', current => current.screen === 'paused');
  await press('Enter');
  await key('ArrowDown', 'keyDown', true);
  await until('Blur pause did not resume', current => current.elapsed > blurred.elapsed + 0.15);
  await key('ArrowDown', 'keyUp');
  assert.ok(distance((await state()).player, blurred.player) < 15, 'Movement remained held after blur');
  const stalled = await js(`new Promise(resolve => {
    const before = ${hook}.snapshot().elapsed;
    const start = performance.now();
    while (performance.now() - start < 360) {}
    requestAnimationFrame(() => resolve(${hook}.snapshot().elapsed - before));
  })`);
  assert.ok(stalled < 0.05, 'A stalled browser frame advanced the simulation');

  let combat = await state();
  for (let i = 0; i < 36 && combat.player.health === 100; i++) {
    await advance(0.5);
    combat = await state();
  }
  assert.ok(combat.player.health < 100, 'The first creature never landed a bite');
  await press('h');
  const treated = await state();
  assert.ok(treated.player.health > combat.player.health);
  assert.equal(treated.inventory.resin, combat.inventory.resin - 1);
  const target = treated.creatures.find(enemy => distance(treated.player, enemy) < 96);
  assert.ok(target, 'The first creature was outside spear reach');
  await clickWorld(target);
  const killed = await until('Spear did not kill the first creature', current => current.stats.kills === treated.stats.kills + 1);
  await press('q');
  const flared = await until('Q did not flare the hearth', current => current.flare > 0);
  assert.equal(flared.inventory.resin, killed.inventory.resin - 1);
  await press('c');
  await press('7');
  await until('Barbed spear did not equip', current => current.weapon === 'barbed');

  await grant({ wood: 120, food: 120, resin: 120 });
  for (let day = 1; day <= REGIONS.length; day++) {
    let current = await state();
    if (day > 1) {
      await press('r');
      await advance(DAY_SECONDS - current.clock.time - 4);
      current = await state();
    }
    if (day === REGIONS.length) {
      await press('c');
      checkHud(await resize(1024, 640));
      checkHud(await resize(1920, 1080));
      await resize(1280, 800);
      await press('Escape');
      for (const x of [-96, 96]) {
        await press('c');
        await press('3');
        await clickWorld({ x, y: -16 });
        await until('Final-night snare could not be placed', state => !state.placement);
      }
    }
    for (let step = 0; step < 210; step++) {
      current = await state();
      if (current.outcome !== 'playing' || current.clock.completed >= day) break;
      if (current.hearth.fuel < 80) await clickAction('interact', current);
      if (current.player.health < 76 && !current.player.healRest) await press('h');
      if ((current.player.hunger < 75 || current.player.health < 94) && !current.player.eatRest) await press('r');
      const flare = !current.flareRest && distance(current.player, current.hearth) <= 82 &&
        current.creatures.some(enemy => distance(current.hearth, enemy) < 365);
      if (flare) await press('q');
      const dodge = day === 5 && !flare && dodgeDirection(current);
      if (dodge) {
        await move(dodge, 0.34);
        continue;
      }
      if (day === 5 && distance(current.player, current.hearth) > 73) {
        const dx = current.hearth.x - current.player.x;
        const dy = current.hearth.y - current.player.y;
        await move(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'ArrowLeft' : 'ArrowRight')
          : (dy < 0 ? 'ArrowUp' : 'ArrowDown'), 0.20);
        continue;
      }
      const near = current.creatures.filter(enemy => distance(current.player, enemy) < 104);
      if (near.length && !current.cooldown) await clickWorld(near.find(enemy => enemy.kind === 'matriarch') ?? near[0]);
      const chargingThreat = day === 5 && current.creatures.some(enemy => ['ram', 'matriarch'].includes(enemy.kind));
      await advance(chargingThreat ? 0.48 : 1.62);
    }
    const end = await state();
    assert.ok(end.clock.completed >= day, 'Crossing stopped on day ' + day + ' at ' + end.clock.time +
      ' with ' + end.player.health + ' health and ' + end.hearth.fuel.toFixed(1) + ' fuel');
  }
  const victory = await until('Five survived nights did not open the victory screen', current => current.screen === 'victory');
  assert.equal(victory.clock.completed, REGIONS.length);
  assert.ok(victory.elapsed >= CYCLE * REGIONS.length);
  await capture('09-victory');

  await press('Enter');
  const fresh = await until('Enter did not restart after victory', current => current.screen === 'playing');
  assert.equal(fresh.hearth, null);
  assert.equal(fresh.weapon, 'knife');
  await advance(115);
  await advance(115);
  const dead = await until('An undefended expedition did not die', current => current.screen === 'dead');
  assert.equal(dead.player.health, 0);
  await capture('10-dead');
  await press('Enter');
  const retried = await until('Enter did not restart after death', current => current.screen === 'playing');
  assert.equal(retried.clock.day, 1);
  assert.equal(retried.player.health, 100);
  assert.deepEqual(retried.inventory, { wood: 0, stone: 0, food: 0, resin: 0 });
  console.log('MOSSBACK Chrome playtest passed through crafting, combat, victory, death and restart.');
}

try {
  await withGameBrowser(playtest);
} catch (error) {
  console.error('MOSSBACK playtest failed: ' + error.message);
  process.exitCode = 1;
}
