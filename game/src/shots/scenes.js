import { createGame } from '../core/expedition.mjs';
import { angleBetween } from '../core/math.mjs';
import { makeCreature } from '../creatures/bestiary.mjs';
import { createFeedback, readEvents, stepFeedback } from '../render/feedback.js';
import { FOLLOW_ZOOM } from '../render/scene.js';
import { craftWeapon, placeStructure } from '../survival/building.mjs';
import { flareHearth, swing } from '../survival/actions.mjs';
import { feedHearth } from '../survival/hearth.mjs';
import { readClock, CYCLE, DAY_SECONDS, forecastFor } from '../world/journey.mjs';

export const SHOT_WIDTH = 1280;
export const SHOT_HEIGHT = 800;

const CAPTURES = new Map([
  ['1-cover', cover], ['2-gather', gather], ['gather', gather],
  ['3-craft', craft], ['craft', craft], ['4-matriarch', matriarch],
]);

export function createUi(screen = 'playing') {
  return { screen, crafting: false, placement: null, pointer: null, muted: false };
}

function showCamp(game) {
  stock(game, { wood: 15, stone: 12, food: 4, resin: 3 });
  const placements = [
    ['hearth', 0, 56], ['canopy', 0, 56], ['snare', 88, -20],
    ['wall', 87, 57], ['lantern', -100, 72],
  ];
  for (const [kind, x, y] of placements) placeStructure(game, kind, { x, y });
  game.weapon = 'spear';
}

export function composeShot(name, seed) {
  const game = createGame(seed);
  const ui = createUi();
  const feedback = createFeedback();
  const camera = { x: 0, y: 0, zoom: FOLLOW_ZOOM };
  const setup = { game, ui, camera, feedback, time: 12.7, aim: null };
  if (!name || name === 'title') {
    ui.screen = 'title';
    Object.assign(camera, { x: 235, y: 6, zoom: 0.64 });
    return setup;
  }
  const capture = CAPTURES.get(name);
  if (capture) return capture(game, ui, feedback);
  showCamp(game);
  const phaseByName = { dusk: [0, 93], rain: [1, 62], fog: [2, 60], frost: [3, 119],
    storm: [4, 127], boss: [4, 129], night: [2, 122], paused: [2, 122],
    dead: [4, 127], victory: [5, 0] };
  const [day, phase] = phaseByName[name] ?? phaseByName.night;
  setClock(game, day, phase);
  if (game.clock.night) {
    game.arrivalIndex = game.forecasts[day].arrivals.filter(wave => wave.at <= phase - DAY_SECONDS).length;
    game.creatures = [makeCreature('moth', { x: -91, y: 33 }, 0.4),
      makeCreature('skitter', { x: 41, y: -43 }, 0.3), makeCreature('ram', { x: 159, y: 26 }, 0.3)];
    if (day === 4) {
      const boss = makeCreature('matriarch', { x: 225, y: -27 }, 0.4);
      boss.mode = 'windup';
      boss.chargeAngle = boss.facing = 3.02;
      boss.hp -= 105;
      game.creatures.push(boss);
      setup.time = 11.28;
    }
    if (name === 'paused') ui.screen = 'paused';
  }
  if (name === 'dead' || name === 'victory') {
    ui.screen = game.outcome = name;
    game.damageCause = 'Matriarch charge';
    if (name === 'dead') game.player.health = 0;
    else Object.assign(camera, { x: 250, y: 0, zoom: 0.64 });
  }
  return setup;
}

function setClock(game, index, phase) {
  game.elapsed = index * CYCLE + phase;
  game.clock = readClock(game.elapsed);
}

function scenery(game, placements) {
  const nodes = game.world.nodes;
  game.world.nodes = placements.map(([kind, x, y, rich = false]) => ({
    ...nodes.find(node => node.kind === kind && node.rich === rich), x, y,
  }));
}

function build(game, kind, x, y) {
  if (!placeStructure(game, kind, { x, y })) throw new Error('Invalid shot placement for ' + kind);
}

function positionPlayer(game, x, y) {
  Object.assign(game.player, { x, y });
}

function stock(game, inventory = { wood: 32, stone: 14, food: 6, resin: 4 }) {
  Object.assign(game.inventory, inventory);
  Object.assign(game.player, { health: 88, hunger: 76 });
}

function enemy(game, kind, x, y, target, phase, tag) {
  const creature = makeCreature(kind, { x, y }, phase);
  creature.facing = angleBetween(creature, target);
  if (tag) creature.tag = tag;
  game.creatures.push(creature);
  return creature;
}

function shot(game, ui, feedback, x, y, zoom, time, aim = null) {
  ui.capture = true;
  return { game, ui, feedback, camera: { x, y, zoom }, time, aim };
}

function cover(game, ui, feedback) {
  scenery(game, [
    ['reedwood', 352, 109], ['shellstone', 444, 108],
  ]);
  setClock(game, 1, 122);
  stock(game);
  positionPlayer(game, 630, 47);
  build(game, 'hearth', 696, 40);
  build(game, 'canopy', 696, 40);
  game.world.hearth.fuel = 48;
  positionPlayer(game, 608, 45);
  build(game, 'wall', 560, -32);
  build(game, 'wall', 504, 72);
  positionPlayer(game, 535, -64);
  build(game, 'snare', 448, -136);
  positionPlayer(game, 706, 76);
  build(game, 'lantern', 792, 104);
  craftWeapon(game, 'spear');
  game.events.length = 0;
  feedHearth(game);
  positionPlayer(game, 580, 95);
  const hearth = game.world.hearth;
  enemy(game, 'skitter', 431, -25, hearth, 0.14, 'Skitterling - walls');
  const target = enemy(game, 'skitter', 682, 94, game.player, 0.79);
  const ram = enemy(game, 'ram', 784, -136, { x: 448, y: -136 }, 0.3, 'Ramhorn - snare then spear');
  Object.assign(ram, { mode: 'windup', chargeAngle: ram.facing, laneWidth: 27 });
  enemy(game, 'moth', 803, -3, { x: 792, y: 104 }, 0.42, 'Wispmoth - lantern + spear').tagBelow = true;
  game.forecasts[1] = forecastFor('Rain', [
    { kind: 'skitter', side: 3, count: 3, at: 3 }, { kind: 'ram', side: 0, count: 1, at: 17 },
    { kind: 'moth', side: 1, count: 1, at: 20 }, { kind: 'skitter', side: 3, count: 3, at: 31 },
  ]);
  game.arrivalIndex = 3;
  swing(game, target);
  game.player.swing = 0.12;
  readEvents(game, feedback);
  feedback.labels[0].x -= 35;
  feedback.labels[0].lift += 4;
  feedback.labels[1].x += 176;
  stepFeedback(feedback, 0.055);
  ui.cover = true;
  ui.headline = ['BURN IT OR BUILD IT', '5 nights on a walking titan - reach the Calving Shore', 23];
  return shot(game, ui, feedback, 735, -69, 1.42, 12.7);
}

function gather(game, ui, feedback) {
  const seam = game.world.nodes.find(node => node.kind === 'amber' && node.rich);
  scenery(game, [
    ['reedwood', 464, 6, true], ['reedwood', 544, 140], ['reedwood', 690, -29],
    ['glowcap', 580, -81], ['glowcap', 420, 156], ['shellstone', 805, 124], ['shellstone', 502, -106],
  ]);
  game.world.nodes.push(seam);
  positionPlayer(game, seam.x - 90, seam.y + 6);
  swing(game, seam);
  game.cooldown = 0;
  swing(game, seam);
  game.player.swing = 0.11;
  readEvents(game, feedback);
  stepFeedback(feedback, 0.12);
  return shot(game, ui, feedback, 675, -15, 1.36, 10.4, seam);
}

function craft(game, ui, feedback) {
  scenery(game, [
    ['reedwood', -281, 42, true], ['reedwood', -143, -7], ['reedwood', 91, -37],
    ['shellstone', -202, 132], ['glowcap', 190, 30], ['shellstone', 191, 152],
  ]);
  stock(game);
  setClock(game, 1, 86);
  Object.assign(game.player, { x: -56, y: 74, facing: -0.7 });
  build(game, 'hearth', 64, 112);
  build(game, 'wall', -120, 146);
  game.inventory.resin = 1;
  ui.crafting = true;
  ui.recipeIndex = 3;
  return shot(game, ui, feedback, 100, 0, 1.25, 12.7);
}

function matriarch(game, ui, feedback) {
  scenery(game, [
    ['reedwood', -238, 55], ['reedwood', -102, -26], ['reedwood', 317, 55, true],
    ['shellstone', -189, 139], ['glowcap', 310, 142],
  ]);
  setClock(game, 4, 128);
  stock(game);
  Object.assign(game.player, { x: -72, y: 54, facing: -1.8, health: 64 });
  build(game, 'hearth', 8, 64);
  build(game, 'canopy', 8, 64);
  game.weapon = 'barbed';
  const boss = enemy(game, 'matriarch', 169, 8, game.player, 0.4);
  boss.hp -= 152;
  enemy(game, 'skitter', 145, 152, game.player, 0.25);
  game.events.length = 0;
  flareHearth(game);
  readEvents(game, feedback);
  stepFeedback(feedback, 0.11);
  Object.assign(feedback.labels[1], { x: 33, lift: 107 });
  Object.assign(feedback.labels[2], { x: 61, lift: 1 });
  game.flare -= 0.64;
  ui.headline = ['NIGHT 5:', 'THE BARNACLE MATRIARCH'];
  game.arrivalIndex = 6;
  return shot(game, ui, feedback, 25, 0, 1.27, 11.27);
}
