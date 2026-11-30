import { createGame } from '../core/expedition.mjs';
import { makeCreature } from '../creatures/bestiary.mjs';
import { createFeedback, readEvents, stepFeedback } from '../render/feedback.js';
import { FOLLOW_ZOOM } from '../render/scene.js';
import { placeStructure } from '../survival/building.mjs';
import { flareHearth, swing } from '../survival/actions.mjs';
import { readClock, CYCLE, DAY_SECONDS, forecastFor } from '../world/journey.mjs';

export const SHOT_WIDTH = 1280;
export const SHOT_HEIGHT = 800;

export function createUi(screen = 'playing') {
  return { screen, crafting: false, placement: null, pointer: null, muted: false };
}

function showCamp(game) {
  const { inventory, player } = game;
  Object.assign(inventory, { wood: 15, stone: 12, food: 4, resin: 3 });
  placeStructure(game, 'hearth', { x: 0, y: 56 });
  placeStructure(game, 'canopy', { x: 0, y: 56 });
  placeStructure(game, 'snare', { x: 88, y: -20 });
  placeStructure(game, 'wall', { x: 87, y: 57 });
  placeStructure(game, 'lantern', { x: -100, y: 72 });
  game.weapon = 'spear';
  player.health = 88;
  player.hunger = 76;
}

export function composeShot(name, seed) {
  const game = createGame(seed);
  const ui = createUi();
  const feedback = createFeedback();
  const camera = { x: 0, y: 0, zoom: FOLLOW_ZOOM };
  let time = 12.7;
  const aim = null;
  if (!name || name === 'title') {
    ui.screen = 'title';
    Object.assign(camera, { x: 235, y: 6, zoom: 0.64 });
    return { game, ui, camera, feedback, time, aim };
  }
  if (name === '1-cover') return cover(game, ui, feedback);
  if (name === '2-gather' || name === 'gather') return gather(game, ui, feedback);
  if (name === '3-craft' || name === 'craft') return craft(game, ui, feedback);
  if (name === '4-matriarch') return matriarch(game, ui, feedback);
  showCamp(game);
  const phaseByName = { dusk: [0, 93], rain: [1, 62], fog: [2, 60], frost: [3, 119],
    storm: [4, 127], boss: [4, 129], night: [2, 122], paused: [2, 122],
    dead: [4, 127], victory: [5, 0] };
  const [day, phase] = phaseByName[name] ?? phaseByName.night;
  setClock(game, day, phase);
  if (game.clock.night && day < 5) {
    game.arrivalIndex = game.forecasts[day].arrivals.filter(wave => wave.at <= phase - DAY_SECONDS).length;
    game.creatures = [makeCreature('moth', { x: -91, y: 33 }, 0.4),
      makeCreature('skitter', { x: 41, y: -43 }, 0.3), makeCreature('ram', { x: 159, y: 26 }, 0.3)];
    if (day === 4) {
      const boss = makeCreature('matriarch', { x: 225, y: -27 }, 0.4);
      boss.mode = 'windup';
      boss.chargeAngle = boss.facing = 3.02;
      boss.hp -= 105;
      game.creatures.push(boss);
      time = 11.28;
    }
    if (name === 'paused') ui.screen = 'paused';
  }
  if (name === 'dead' || name === 'victory') {
    ui.screen = game.outcome = name;
    game.damageCause = 'Matriarch charge';
    if (name === 'dead') game.player.health = 0;
    else Object.assign(camera, { x: 250, y: 0, zoom: 0.64 });
  }
  return { game, ui, camera, feedback, time, aim };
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

function stock(game) {
  Object.assign(game.inventory, { wood: 26, stone: 14, food: 6, resin: 4 });
  Object.assign(game.player, { health: 88, hunger: 76 });
}

function enemy(game, kind, x, y, target, phase, tag) {
  const creature = makeCreature(kind, { x, y }, phase);
  creature.facing = Math.atan2(target.y - y, target.x - x);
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
    ['reedwood', 229, -15], ['glowcap', 226, 62], ['shellstone', 281, 150],
    ['glowcap', 535, -168],
    ['shellstone', 808, 148],
  ]);
  setClock(game, 1, 122);
  stock(game);
  Object.assign(game.player, { x: 594, y: 47 });
  build(game, 'hearth', 640, 32);
  build(game, 'canopy', 640, 32);
  build(game, 'wall', 504, -48);
  build(game, 'wall', 488, 64);
  build(game, 'wall', 640, 160);
  Object.assign(game.player, { x: 635, y: 0 });
  build(game, 'snare', 600, -104);
  Object.assign(game.player, { x: 655, y: 42 });
  build(game, 'lantern', 744, 104);
  game.weapon = 'spear';
  Object.assign(game.player, { x: 622, y: 110, facing: -2.85 });
  const hearth = game.world.hearth;
  enemy(game, 'skitter', 350, -78, hearth, 0.14, 'Skitterling - walls');
  enemy(game, 'skitter', 407, 23, hearth, 0.51);
  enemy(game, 'skitter', 378, 122, hearth, 0.79);
  const ram = enemy(game, 'ram', 705, -176, { x: 600, y: -104 }, 0.3, 'Ramhorn - snare then spear');
  Object.assign(ram, { mode: 'windup', chargeAngle: ram.facing });
  enemy(game, 'moth', 756, 5, { x: 744, y: 104 }, 0.42, 'Wispmoth - lantern + spear');
  game.forecasts[1] = forecastFor('Rain', [
    { kind: 'skitter', side: 3, count: 3, at: 3 }, { kind: 'ram', side: 0, count: 1, at: 17 },
    { kind: 'moth', side: 1, count: 1, at: 20 },
  ]);
  return shot(game, ui, feedback, 635, -45, 1.17, 12.7);
}

function gather(game, ui, feedback) {
  const seam = game.world.nodes.find(node => node.kind === 'amber' && node.rich);
  scenery(game, [
    ['reedwood', 464, 6, true], ['reedwood', 544, 140], ['reedwood', 690, -79],
    ['glowcap', 580, -98], ['glowcap', 420, 156], ['shellstone', 805, 124], ['shellstone', 502, -117],
  ]);
  game.world.nodes.push(seam);
  Object.assign(game.player, { x: seam.x - 86, y: seam.y + 6 });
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
    ['reedwood', -281, 42, true], ['reedwood', -129, -82], ['reedwood', 91, -90],
    ['shellstone', -169, 116], ['glowcap', 190, 30], ['glowcap', -79, -9], ['shellstone', 191, 152],
  ]);
  stock(game);
  Object.assign(game.player, { x: -56, y: 74, facing: -0.7 });
  build(game, 'hearth', 64, 112);
  game.inventory.resin = 1;
  ui.crafting = true;
  return shot(game, ui, feedback, 100, 0, 1.25, 12.7);
}

function matriarch(game, ui, feedback) {
  scenery(game, [
    ['reedwood', -238, 55], ['reedwood', -135, -90], ['reedwood', 317, 55, true],
    ['shellstone', -189, 139], ['glowcap', 310, 142],
  ]);
  setClock(game, 4, 128);
  stock(game);
  Object.assign(game.player, { x: -72, y: 54, facing: -1.45, health: 64 });
  build(game, 'hearth', 8, 64);
  build(game, 'canopy', 8, 64);
  game.weapon = 'barbed';
  const boss = enemy(game, 'matriarch', 169, 8, game.player, 0.4);
  boss.hp -= 152;
  enemy(game, 'skitter', 30, -111, game.player, 0.62);
  enemy(game, 'skitter', 145, 152, game.player, 0.25);
  flareHearth(game);
  const flare = game.events.find(event => event.kind === 'flare');
  game.events = [flare];
  readEvents(game, feedback);
  feedback.labels.length = 0;
  game.flare = 1.6;
  stepFeedback(feedback, 0.22);
  return shot(game, ui, feedback, 25, 0, 1.27, 11.27);
}
