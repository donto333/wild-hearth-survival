import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createGame, stepGame } from '../game/src/core/expedition.mjs';
import { distance } from '../game/src/core/math.mjs';
import { makeCreature, SPECIES } from '../game/src/creatures/bestiary.mjs';
import { separateCreatures, updateCreatures } from '../game/src/creatures/night-behavior.mjs';
import { overlaps, withinFrame } from '../game/src/render/geometry.js';
import { createFeedback, readEvents } from '../game/src/render/feedback.js';
import { FOLLOW_ZOOM, renderScene, sceneLayout, toScreen } from '../game/src/render/scene.js';
import { composeShot, createUi, SHOT_WIDTH, SHOT_HEIGHT } from '../game/src/shots/scenes.js';
import { signaledWaves } from '../game/src/render/warnings.js';
import { flareHearth, performAction, swing } from '../game/src/survival/actions.mjs';
import { craftWeapon, placeStructure, placementAt } from '../game/src/survival/building.mjs';
import { lightRadius } from '../game/src/survival/hearth.mjs';
import { objectiveFor } from '../game/src/survival/objective.mjs';
import { boltBounds, drawLighting } from '../game/src/weather/atmosphere.js';
import { DAY_SECONDS, NIGHT_SECONDS, CYCLE, readClock, REGIONS } from '../game/src/world/journey.mjs';
import { createShell, insideShell, regrowNodes, rimPoint, SHELL_X } from '../game/src/world/shell.mjs';
import { runBot } from './balance.mjs';

function stock(game) {
  Object.assign(game.inventory, { wood: 100, stone: 100, food: 100, resin: 100 });
  return game;
}

function emptyGame(withHearth = false) {
  const game = stock(createGame(834));
  game.world.nodes = [];
  if (withHearth) assert.ok(placeStructure(game, 'hearth', { x: 0, y: 56 }));
  return game;
}

function setClock(game, elapsed) {
  game.elapsed = elapsed;
  game.clock = readClock(elapsed);
}

function add(game, kind, x, y) {
  const enemy = makeCreature(kind, { x, y }, 0.55);
  game.creatures.push(enemy);
  return enemy;
}

function close(actual, expected, within = 0.025) {
  assert.ok(Math.abs(actual - expected) <= within, actual + ' differs from ' + expected);
}

assert.equal(DAY_SECONDS, 100);
assert.equal(NIGHT_SECONDS, 70);
assert.equal(REGIONS.length, 5);
assert.deepEqual(REGIONS.map(region => region.night), ['Clear', 'Rain', 'Fog', 'Frost', 'Storm']);
assert.deepEqual(createShell(834), createShell(834));
assert.notDeepEqual(createShell(834), createShell(835));
assert.ok(createShell(834).nodes.every(node => insideShell(node.x, node.y)));
const game = createGame(834);
assert.match(objectiveFor(game), /wood/i);
assert.equal(placementAt(game, 'hearth', { x: 0, y: 56 }).valid, false);
for (const [kind, amount] of [['reedwood', 4], ['shellstone', 2], ['glowcap', 3]]) {
  const node = game.world.nodes.find(item => item.kind === kind);
  for (let i = 0; i < amount; i++) {
    assert.ok(swing(game, node));
    assert.ok(node.flash > 0);
    assert.equal(swing(game, node), false);
    stepGame(game, 0.36);
  }
}
assert.deepEqual(game.inventory, { wood: 4, stone: 2, food: 3, resin: 0 });
assert.equal(game.world.nodes[0].stock, 0);
assert.equal(swing(game, game.world.nodes[0]), false);
const rich = game.world.nodes.find(node => node.rich && node.kind === 'reedwood');
assert.ok(rich.capacity > game.world.nodes[0].capacity && distance(rich, game.player) > 430);
const amber = game.world.nodes.find(node => node.rich && node.kind === 'amber');
assert.ok(distance(amber, game.player) > 470 && amber.capacity < rich.capacity);
regrowNodes(game.world, 2);
assert.equal(game.world.nodes[0].stock, 2);
regrowNodes(game.world, 3);
assert.equal(game.world.nodes[0].stock, 4);
assert.match(objectiveFor(game), /hearth/i);
assert.equal(placeStructure(game, 'hearth', game.player), false);
assert.equal(placeStructure(game, 'hearth', { x: SHELL_X, y: 0 }), false);
assert.ok(placeStructure(game, 'hearth', { x: 0, y: 56 }));
assert.equal(game.inventory.wood, 0);
assert.equal(game.inventory.stone, 0);
assert.equal(placeStructure(stock(game), 'hearth', { x: 56, y: -56 }), false);
const hearth = game.world.hearth;
const oldRadius = lightRadius(game);
assert.ok(performAction(game, 'interact', hearth));
assert.equal(game.inventory.wood, 99);
assert.ok(lightRadius(game) > oldRadius);
hearth.fuel = 0;
assert.equal(lightRadius(game), 0);
assert.ok(performAction(game, 'interact', hearth));
assert.equal(hearth.fuel, 31);

const repairCamp = emptyGame(true);
assert.ok(placeStructure(repairCamp, 'wall', { x: 40, y: 56 }));
const closeWall = repairCamp.world.structures[0];
closeWall.hp -= 20;
assert.ok(performAction(repairCamp, 'interact', { x: 30, y: 35 }));
assert.equal(closeWall.hp, closeWall.maxHp);
assert.equal(repairCamp.world.hearth.fuel, 78);

const mover = emptyGame();
stepGame(mover, 0.033, { x: 1, y: 1 });
assert.ok(mover.player.x > 0 && mover.player.x < 4 && mover.player.x === mover.player.y);
stepGame(mover, 0.2, { x: 1, y: 1 });
assert.ok(Math.hypot(mover.player.vx, mover.player.vy) > 200);
stepGame(mover, 7, { x: 1, y: 0 });
assert.ok(insideShell(mover.player.x, mover.player.y, 11) && mover.player.x > SHELL_X - 50);
const scavenger = createGame(9);
const seam = scavenger.world.nodes.find(node => node.kind === 'amber');
Object.assign(scavenger.player, { x: seam.x - 55, y: seam.y });
assert.ok(swing(scavenger, seam));
assert.equal(scavenger.inventory.resin, 1);

const food = emptyGame(true);
Object.assign(food.player, { hunger: 30, health: 50 });
assert.ok(performAction(food, 'eat'));
assert.equal(food.player.hunger, 43);
assert.equal(food.player.health, 50);
stepGame(food, 4);
const emptyBelly = food.player.hunger;
assert.ok(performAction(food, 'roast'));
close(food.player.hunger - emptyBelly, 39);
assert.equal(food.player.health, 60);
assert.equal(food.inventory.food, 98);
food.world.hearth.fuel = 0;
stepGame(food, 4);
assert.equal(performAction(food, 'roast'), false);
assert.ok(performAction(food, 'heal'));
assert.equal(food.inventory.resin, 99);
assert.equal(food.player.health, 98);

const weapons = emptyGame();
assert.equal(craftWeapon(weapons, 'barbed'), false);
assert.ok(craftWeapon(weapons, 'spear'));
assert.equal(weapons.inventory.wood, 97);
const dummy = add(weapons, 'ram', 95, 0);
assert.ok(swing(weapons, dummy));
const spearDamage = dummy.maxHp - dummy.hp;
assert.ok(spearDamage > 0 && dummy.kx > 0 && dummy.flash > 0 && weapons.hitStop > 0);
assert.ok(craftWeapon(weapons, 'barbed'));
assert.equal(weapons.inventory.resin, 98);
const barbedTarget = add(weapons, 'matriarch', -105, 0);
weapons.cooldown = 0;
assert.ok(swing(weapons, barbedTarget));
assert.ok(barbedTarget.maxHp - barbedTarget.hp > spearDamage);

const light = emptyGame(true);
const dark = emptyGame(true);
dark.world.hearth.fuel = 0;
const litSkitter = add(light, 'skitter', 130, 0);
const darkSkitter = add(dark, 'skitter', 130, 0);
updateCreatures(light, 0.25);
updateCreatures(dark, 0.25);
assert.ok(litSkitter.x > darkSkitter.x + 20);
assert.ok(litSkitter.inLight && litSkitter.chill > 0);
for (let i = 0; i < 120; i++) {
  updateCreatures(light, 1 / 30);
  updateCreatures(dark, 1 / 30);
}
assert.ok(light.player.health > dark.player.health + 12);

function burn(region, canopy) {
  const camp = emptyGame(true);
  if (canopy) {
    assert.equal(placeStructure(camp, 'canopy', { x: 120, y: 0 }), false);
    assert.ok(placeStructure(camp, 'canopy', camp.world.hearth));
    assert.equal(camp.inventory.wood, 90);
  }
  setClock(camp, CYCLE * region + DAY_SECONDS + 3);
  camp.arrivalIndex = camp.forecasts[region].arrivals.length;
  const before = camp.world.hearth.fuel;
  stepGame(camp, 7);
  return before - camp.world.hearth.fuel;
}
close(burn(0, false), burn(1, true));
assert.ok(burn(1, false) > burn(1, true) * 2.9);
assert.ok(burn(4, false) > burn(1, false));
assert.ok(burn(4, true) < burn(4, false) * 0.4);

const fog = emptyGame(true);
setClock(fog, CYCLE * 2 + 60);
assert.ok(placeStructure(fog, 'lantern', { x: 80, y: -16 }));
const sightHoles = [];
function context() {
  return {
    canvas: {},
    save() {}, restore() {}, clearRect() {}, fillRect() {}, beginPath() {}, fill() {}, drawImage() {},
    createRadialGradient() { return { addColorStop() {} }; },
    ellipse(x, y, radius) {
      if (this.globalCompositeOperation === 'destination-out') sightHoles.push([x, y, radius]);
    },
  };
}
drawLighting(context(), context(), fog, { zoom: 1 }, point => point, 1280, 800, 14);
assert.deepEqual(sightHoles, [[0, 0, 186], [0, 56, lightRadius(fog)], [80, -16, 110]]);

for (const [hunger, atCamp, hurt] of [[35, false, true], [78, false, false], [35, true, false]]) {
  const frost = emptyGame(true);
  frost.player.x = atCamp ? 0 : 425;
  frost.player.hunger = hunger;
  setClock(frost, CYCLE * 3 + DAY_SECONDS + 3);
  frost.arrivalIndex = frost.forecasts[3].arrivals.length;
  stepGame(frost, 4);
  assert.equal(frost.player.health < 100, hurt);
  if (hurt) assert.equal(frost.damageCause, 'Frost exposure');
}

const defended = emptyGame(true);
assert.ok(placeStructure(defended, 'wall', { x: 0, y: -64 }));
const wall = defended.world.structures[0];
defended.world.hearth.fuel = 0;
const tick = add(defended, 'skitter', 0, -88);
updateCreatures(defended, 0.04);
assert.ok(tick.y < -86, 'A tick cannot pass through a wall');
assert.ok(wall.hp < wall.maxHp);
assert.ok(performAction(defended, 'interact', wall));
assert.equal(wall.hp, wall.maxHp);
assert.equal(defended.inventory.wood, 92);
defended.creatures.length = 0;
const ram = add(defended, 'ram', 0, -115);
ram.mode = 'windup';
ram.timer = 0.1;
ram.chargeAngle = Math.PI / 2;
assert.equal(ram.mode, 'windup');
for (let i = 0; i < 12; i++) updateCreatures(defended, 1 / 30);
assert.equal(wall.hp, 0, 'A charging ram breaks the wall');
assert.equal(ram.mode, 'recover');

const traps = emptyGame();
assert.ok(placeStructure(traps, 'snare', { x: 72, y: 0 }));
const snare = traps.world.structures[0];
const trapped = add(traps, 'skitter', snare.x, snare.y);
updateCreatures(traps, 0.03);
assert.equal(trapped.hp, 0);
assert.equal(snare.hp, 2);
const stopped = add(traps, 'ram', snare.x, snare.y);
stopped.mode = 'charge';
updateCreatures(traps, 0.03);
assert.ok(stopped.stun > 2 && stopped.mode === 'recover');
assert.equal(snare.hp, 1);
assert.ok(craftWeapon(traps, 'spear'));
const beforeSpear = stopped.hp;
assert.ok(swing(traps, stopped));
assert.equal(beforeSpear - stopped.hp, spearDamage + 12);
assert.ok(performAction(traps, 'interact', snare));
assert.equal(snare.hp, 2);
assert.equal(traps.inventory.stone, 95);

function mothRun(lure) {
  const camp = emptyGame(true);
  assert.ok(placeStructure(camp, 'wall', { x: 0, y: -64 }));
  if (lure) assert.ok(placeStructure(camp, 'lantern', { x: 80, y: -16 }));
  const moth = add(camp, 'moth', 0, -138);
  const initialFuel = camp.world.hearth.fuel;
  for (let i = 0; i < 89; i++) {
    camp.elapsed += 1 / 30;
    updateCreatures(camp, 1 / 30);
  }
  if (lure) {
    assert.ok(moth.x > 35);
    assert.equal(camp.world.hearth.fuel, initialFuel);
  } else {
    assert.ok(moth.y > -40, 'A moth flies over the wall');
    assert.ok(camp.world.hearth.fuel < initialFuel);
  }
}
mothRun(false);
mothRun(true);

const burst = emptyGame(true);
const near = Object.keys(SPECIES).map((kind, i) => add(burst, kind, 55 + 38 * i, -30));
const distant = add(burst, 'skitter', -600, 4);
const radius = lightRadius(burst);
assert.ok(flareHearth(burst));
assert.equal(burst.inventory.resin, 99);
assert.ok(lightRadius(burst) > radius + 100);
assert.ok(near.every(enemy => enemy.stun > 0 && enemy.hp < enemy.maxHp));
assert.equal(near.find(enemy => enemy.kind === 'moth').hp, 0);
assert.equal(distant.stun, 0);
assert.equal(flareHearth(burst), false);
const flyingTarget = add(weapons, 'moth', 65, 0);
weapons.cooldown = 0;
assert.ok(swing(weapons, flyingTarget));
assert.equal(flyingTarget.hp, 0);
const ordinarySpear = emptyGame();
assert.ok(craftWeapon(ordinarySpear, 'spear'));
const flyingMoth = add(ordinarySpear, 'moth', 89, 0);
assert.ok(swing(ordinarySpear, flyingMoth));
assert.ok(flyingMoth.hp > 0 && flyingMoth.hp < flyingMoth.maxHp);
ordinarySpear.cooldown = 0;
assert.ok(swing(ordinarySpear, flyingMoth));
assert.equal(flyingMoth.hp, 0);

const separations = emptyGame();
const first = add(separations, 'skitter', 200, 0);
const second = add(separations, 'skitter', 200, 0);
for (let i = 0; i < 8; i++) separateCreatures(separations, 0.1);
assert.ok(distance(first, second) > 20);

function verifyForecast(game) {
  for (const [index, forecast] of game.forecasts.entries()) {
    const night = game.arrivals.filter(entry => entry.day === index + 1);
    assert.equal(forecast.weather, REGIONS[index].night);
    assert.deepEqual(night.map(({ kind, at, count, side, brood }) => ({ kind, at, count, side, brood })),
      forecast.arrivals);
    for (const entry of night) {
      assert.equal(entry.members.length, entry.count);
      assert.ok(entry.members.every(enemy => enemy.kind === entry.kind && enemy.entrySide === entry.side &&
        distance(enemy, rimPoint(entry.side, 0, 0.89)) < 171 && insideShell(enemy.x, enemy.y)));
      assert.equal(forecast.groups.some(group => group.kind === entry.kind && group.sides.includes(entry.side) &&
        group.brood === entry.brood && group.count >= entry.count), true);
    }
    assert.equal(forecast.groups.reduce((sum, group) => sum + group.count, 0),
      night.reduce((sum, wave) => sum + wave.members.length, 0));
  }
}
const warnings = emptyGame();
assert.deepEqual(signaledWaves(warnings), []);
for (let i = 0; i < 5; i++) {
  setClock(warnings, i * CYCLE + DAY_SECONDS - 1);
  assert.ok(warnings.clock.dusk);
  assert.deepEqual(signaledWaves(warnings), warnings.forecasts[i].arrivals);
}
const victor = runBot(831);
assert.equal(victor.outcome, 'victory');
assert.equal(victor.clock.completed, 5);
assert.equal(victor.clock.progress, 1);
assert.equal(victor.clock.region.name, 'Calving Shore');
assert.ok(victor.arrivals.some(entry => entry.kind === 'matriarch'));
assert.ok(victor.arrivals.filter(entry => entry.brood).length >= 2);
verifyForecast(victor);

const idle = runBot(831, { idle: true });
assert.equal(idle.outcome, 'dead');
assert.ok(idle.clock.completed < 2);
assert.ok(idle.damageCause);

const shots = JSON.parse(readFileSync(new URL('./shots.json', import.meta.url), 'utf8'));
const requiredLabels = {
  '1-cover': ['Skitterling - walls', 'Ramhorn - snare then spear', 'Wispmoth - lantern + spear', '+31 fuel', '−37'],
  '2-gather': ['+2 RESIN'],
  '3-craft': [],
  '4-matriarch': ['Barnacle Matriarch', 'FLARE  /  −1 resin', '−29', '−29'],
};
assert.deepEqual(shots.map(shot => shot.name), Object.keys(requiredLabels));
const w = SHOT_WIDTH;
const h = SHOT_HEIGHT;
// Canvas is unavailable in Node. Use padded text metrics for spacing and the renderer's own sprite bounds.
function testCanvas() {
  const noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  return new Proxy({
    canvas: { width: w, height: h },
    globalAlpha: 1,
    getTransform: () => ({ a: 1 }),
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    measureText(text) {
      const size = parseFloat(this.font.split(' ')[1]);
      return { width: String(text).length * size * 0.59 };
    },
  }, { get: (target, key) => target[key] ?? noop });
}

for (const { name, seed } of shots) {
  const { game, ui, camera, feedback, time, aim } = composeShot(name, seed);
  const ctx = testCanvas();
  const { actors, hud, labels, prompt, edges, chart } = sceneLayout(ctx, game, ui, camera, feedback, w, h, time, aim);
  assert.ok(chart, name + ': missing shell chart');
  hud.push(chart);
  assert.equal(ui.screen, 'playing', name);
  assert.equal(prompt, null, name);
  assert.deepEqual(labels.map(label => label.text).sort(), [...requiredLabels[name]].sort(), name);
  assert.ok(actors.some(actor => actor.type === 'player'), name);
  for (const [i, panel] of hud.entries()) {
    assert.ok(hud.slice(i + 1).every(other => !overlaps(panel, other, 6)), name + ': HUD panels overlap');
  }
  if (name === '1-cover') {
    assert.ok(game.player.swing && game.stats.kills === 1 && feedback.particles.some(particle => particle.spark));
    assert.ok(edges.some(edge => edge.rows.some(row => row.kind === 'skitter')));
  }
  if (name === '2-gather') assert.ok(game.world.nodes.some(node => node.kind === 'amber' && node.stock > 0));
  if (name === '3-craft') assert.ok(ui.crafting && game.world.structures.some(item => item.kind === 'wall'));
  if (name === '4-matriarch') {
    assert.ok(game.flare > 0 && game.creatures.some(enemy => enemy.kind === 'matriarch' && enemy.stun > 0));
    const bolt = boltBounds(game, time, w, h);
    assert.ok(bolt);
    assert.ok([...hud, ...labels.map(label => label.bounds)].every(box => !overlaps(bolt, box, 6)));
  }
  const boxes = [...actors.map(({ actor, type, bounds }) => ({
    name: (actor.kind ?? type) + ' at ' + Math.round(actor.x) + ', ' + Math.round(actor.y), bounds,
  })), ...labels.map(({ text, bounds }) => ({ name: text, bounds })),
    ...edges.map(({ side, bounds }) => ({ name: 'rim warning ' + side, bounds }))];
  if (name === '1-cover') {
    const ram = game.creatures.find(enemy => enemy.kind === 'ram');
    const laneStart = toScreen(ram, camera, w, h);
    const halfWidth = (ram.laneWidth + 1.25) * camera.zoom;
    const lane = { x: laneStart.x - 298 * camera.zoom, y: laneStart.y - halfWidth,
      w: 299 * camera.zoom, h: 2 * halfWidth };
    const obstructions = boxes.filter(box => !box.name.startsWith('ram at')).map(box => box.bounds);
    obstructions.push(chart);
    assert.ok(obstructions.every(box => !overlaps(lane, box, 4)), 'Cover charge lane is obstructed');
    const face = { x: 860, y: 219, w: 384, h: 284 };
    assert.ok([...hud, ...boxes.map(box => box.bounds)].every(box => !overlaps(face, box, 6)),
      'Cover titan face is obstructed');
  }
  for (const [i, { name: object, bounds }] of boxes.entries()) {
    assert.ok(withinFrame(bounds, w, h, 6), name + ': ' + object + ' is clipped');
    assert.ok(hud.every(box => !overlaps(box, bounds, 6)), name + ': ' + object + ' is under the HUD');
    for (const other of boxes.slice(i + 1)) {
      assert.ok(!overlaps(bounds, other.bounds, 6), name + ': ' + object + ' overlaps ' + other.name);
    }
  }
  globalThis.document = { createElement: () => ({ getContext: testCanvas }) };
  try {
    const hudText = [];
    ctx.fillText = text => hudText.push(text);
    renderScene(ctx, testCanvas(), game, ui, camera, feedback, w, h, time, aim);
    assert.ok(hudText.includes('SHELL CHART'), name);
    if (name === '2-gather') {
      assert.ok(hudText.includes('No hearth yet') && hudText.includes('Build a hearth first'));
      assert.ok(!hudText.includes('FUEL') && hudText.every(text => !String(text).startsWith('Feed fire')));
    }
  } finally {
    delete globalThis.document;
  }
}

// Several events at the same world point share space with an active hearth prompt.
const crowded = emptyGame(true);
setClock(crowded, 104);
const feedback = createFeedback();
crowded.events.push(...['Thorn wall -3 wood', '+Fuel', '+Health'].map(text =>
  ({ ...crowded.world.hearth, kind: 'build', text })));
readEvents(crowded, feedback);
const ui = createUi();
const camera = { x: 0, y: 0, zoom: FOLLOW_ZOOM };
const aim = crowded.world.hearth;
const { labels: crowdedLabels } = sceneLayout(testCanvas(), crowded, ui, camera, feedback, w, h, 0, aim);
assert.ok(crowdedLabels.some(label => label.text === 'F  Feed hearth'));
assert.ok(crowdedLabels.some(label => label.text === 'Thorn wall -3 wood'));
for (const [i, a] of crowdedLabels.entries()) {
  assert.ok(crowdedLabels.slice(i + 1).every(b => !overlaps(a.bounds, b.bounds)), a.text);
}
globalThis.document = { createElement: () => ({ getContext: testCanvas }) };
try {
  const ctx = testCanvas();
  const hudText = [];
  ctx.fillText = text => hudText.push(text);
  renderScene(ctx, testCanvas(), crowded, ui, camera, feedback, w, h, 0, aim);
  assert.ok(hudText.includes('NIGHT 1 OF 5') && hudText.includes('SURVIVE TO THE CALVING SHORE'));
} finally {
  delete globalThis.document;
}

function treeBytes(path) {
  return readdirSync(path, { withFileTypes: true }).reduce((sum, entry) => {
    const child = join(path, entry.name);
    return sum + (entry.isDirectory() ? treeBytes(child) : statSync(child).size);
  }, 0);
}
const bytes = treeBytes(fileURLToPath(new URL('../game/', import.meta.url)));
assert.ok(bytes < 158 * 1024, 'Game exceeds source budget');
console.log('Smoke passed. Five-night victory, weather, recipes, creature counters, forecast, movement, four shot layouts, and source budget (' +
  bytes.toLocaleString('en-US') + ' bytes).');
