import { distance, hash } from './math.mjs';
import { DAY_SECONDS } from './day-cycle.mjs';
import { createResource } from './wilderness.mjs';
import { createExpedition, strike } from './expedition.mjs';
import { createCreature } from './night-creatures.mjs';
import { createFeedback, readEvents, stepFeedback } from './feedback.js';

function arrangeClearing(game, points) {
  game.world.resources = game.world.resources.filter(node =>
    Math.abs(node.x) > 340 || Math.abs(node.y) > 218);
  for (const [kind, x, y] of points) {
    game.world.resources.push(createResource(kind, x, y, hash(x, y, game.seed)));
  }
}

export function composeScreenshot(name, seed) {
  const game = createExpedition(seed);
  const camera = { x: 0, y: 1 };
  const feedback = createFeedback();
  const ui = { screen: 'playing', crafting: false, muted: false, pointer: { active: false } };
  const points = [
    ['tree', -285, -107], ['tree', -224, -48], ['tree', -264, 72], ['tree', -300, 161],
    ['rock', -191, 126], ['bush', -125, 72], ['rock', 80, -145], ['tree', 229, -149],
    ['tree', 318, -74], ['bush', 293, 22], ['rock', 172, 138], ['tree', 278, 178],
    ['bush', 87, 153], ['tree', 9, -161],
  ];
  if (name === '1-cover' || name === 'title') {
    arrangeClearing(game, points);
    game.elapsed = DAY_SECONDS * 1.638;
    Object.assign(game.player, { x: 34, y: 46, facing: -0.38, health: 91, hunger: 74 });
    Object.assign(game.inventory, { wood: 13, stone: 8, berries: 5, campfire: 1, wall: 3, spear: 1 });
    game.selected = 5;
    game.world.structures.push(
      { kind: 'campfire', x: -47, y: 52 },
      ...[-142, -83, -24].map(x => ({ kind: 'wall', x, y: -36 })),
    );
    game.creatures = [createCreature(165, -63, 0.3), createCreature(237, 71, 0.6)];
    for (const creature of game.creatures) creature.facing = Math.PI;
    if (name === 'title') {
      ui.screen = 'title';
      camera.x = -210;
      camera.y = -6;
      game.creatures[0].x -= 12;
    }
  } else if (name === '2-gather') {
    arrangeClearing(game, [...points, ['tree', 29, 12], ['rock', -88, -28], ['bush', 116, 58]]);
    game.elapsed = DAY_SECONDS * 0.29;
    Object.assign(game.player, { x: -32, y: 45, facing: -0.48, health: 100, hunger: 79 });
    Object.assign(game.inventory, { wood: 3, stone: 2, berries: 3 });
    const tree = game.world.resources.find(node => distance(node, { x: 29, y: 12 }) === 0);
    strike(game, tree);
    readEvents(game, feedback);
    stepFeedback(feedback, 0.09);
    Object.assign(feedback.labels[0], { x: 119, y: -67 });
  } else if (name === '3-craft') {
    arrangeClearing(game, [...points.filter(([, x]) => x < 90), ['rock', -118, -28], ['bush', 28, 89]]);
    game.elapsed = DAY_SECONDS * 0.465;
    Object.assign(game.player, { x: -48, y: 39, facing: 0.15, health: 94, hunger: 66 });
    Object.assign(game.inventory, { wood: 10, stone: 6, berries: 3, campfire: 1, wall: 1 });
    game.selected = 3;
    game.world.structures.push({ kind: 'campfire', x: 15, y: -18 });
    ui.crafting = true;
  } else {
    throw new Error(`Unknown screenshot scene: ${name}`);
  }
  return { game, ui, camera, feedback };
}
