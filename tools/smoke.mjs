import assert from 'node:assert/strict';
import { craft, createExpedition, eat, place, stepExpedition, strike } from '../game/src/expedition.mjs';
import { DAY_SECONDS, NIGHT_COUNT, NIGHT_START, readClock } from '../game/src/day-cycle.mjs';
import { SLOTS } from '../game/src/inventory.mjs';
import { createCreature } from '../game/src/night-creatures.mjs';
import { blockedAt, createWorld, moveOnLand, PLAYER_RADIUS, riverBank } from '../game/src/wilderness.mjs';
import { distance } from '../game/src/math.mjs';

function advance(game, seconds, input) {
  const steps = Math.ceil(seconds * 30);
  for (let i = 0; i < steps; i++) stepExpedition(game, seconds / steps, input);
}

assert.deepEqual(createWorld(834), createWorld(834));
assert.notDeepEqual(createWorld(834), createWorld(837));
assert.ok(DAY_SECONDS >= 150 && DAY_SECONDS <= 180);
for (let seed = -17; seed <= 17; seed++) {
  const start = createExpedition(seed);
  assert.equal(blockedAt(start.world, start.player.x, start.player.y, PLAYER_RADIUS), false);
  for (const kind of ['tree', 'rock']) {
    const starter = start.world.resources.find(node => node.kind === kind && distance(node, start.player) < 79);
    for (let hit = 0; hit < (kind === 'tree' ? 3 : 2); hit++) {
      assert.equal(strike(start, { x: starter.x, y: starter.y - 14 }), true);
      advance(start, 0.32);
    }
  }
  assert.equal(craft(start, 'campfire'), true);
  assert.equal(readClock(start.elapsed).night, false);
}

const game = createExpedition(834);
const initialHunger = game.player.hunger;
assert.equal(craft(game, 'campfire'), false, 'Gather materials before making a fire');
for (const kind of ['tree', 'rock', 'bush']) {
  const target = game.world.resources.find(node => node.kind === kind && distance(node, game.player) < 79);
  while (target.hits) {
    assert.equal(strike(game, target), true);
    assert.equal(strike(game, target), false, 'Attacks have a cooldown');
    advance(game, 0.32);
  }
}
assert.deepEqual(SLOTS.slice(0, 3).map(item => game.inventory[item]), [4, 4, 3]);
assert.ok(game.player.hunger < initialHunger);
assert.equal(eat(game), true);
assert.equal(game.player.hunger, 100);
assert.equal(game.inventory.berries, 2);
assert.ok(game.events.some(event => event.kind === 'gather' && event.item === 'wood'));

assert.equal(craft(game, 'campfire'), true);
assert.equal(game.inventory.wood, 0);
assert.equal(game.inventory.stone, 2);
assert.equal(place(game, game.player), false, 'Cannot place on top of the player');
assert.equal(place(game, { x: -650, y: 0 }), false);
assert.equal(place(game, { x: -13, y: 78 }), true);
assert.equal(game.world.structures[0].kind, 'campfire');
assert.equal(game.inventory.campfire, 0);
game.inventory.wood = 6;
game.inventory.stone = 3;
assert.equal(craft(game, 'wall'), true);
assert.equal(place(game, { x: -13, y: -52 }), true);
assert.equal(blockedAt(game.world, -13, -52, 14), true);
const wallCreature = createCreature(-13, -80);
moveOnLand(game.world, wallCreature, 0, 15, 14);
assert.equal(wallCreature.y, -80);
assert.equal(craft(game, 'spear'), true);

const walker = createExpedition(834);
const tree = walker.world.resources.find(node => node.kind === 'tree' && distance(node, walker.player) < 79);
moveOnLand(walker.world, walker.player, tree.x + 60, 0, PLAYER_RADIUS);
assert.equal(walker.player.x, 0, 'A large step cannot tunnel through a tree');
const shore = { x: riverBank(walker.world, 0) + 20, y: 0 };
moveOnLand(walker.world, shore, -80, 0, PLAYER_RADIUS);
assert.equal(blockedAt(walker.world, shore.x, shore.y, PLAYER_RADIUS), false);
moveOnLand(walker.world, shore, 40, 0, PLAYER_RADIUS);
assert.ok(shore.x > riverBank(walker.world, 0) + 20, 'Can walk away from the river');

const enclosure = createExpedition(834);
enclosure.world.resources.length = 0;
enclosure.selected = SLOTS.indexOf('wall');
enclosure.inventory.wall = 1;
for (const [x, y] of [[-52, -26], [0, -26], [52, -26], [-52, 0], [52, 0], [-52, 26], [52, 26]]) {
  enclosure.world.structures.push({ kind: 'wall', x, y });
}
assert.equal(place(enclosure, { x: 0, y: 26 }), false, 'Wall cannot seal the player inside');
assert.equal(enclosure.inventory.wall, 1);

advance(game, DAY_SECONDS * NIGHT_START - game.elapsed - 0.1);
assert.equal(game.creatures.length, 0);
advance(game, 2);
assert.equal(readClock(game.elapsed).night, true);
assert.ok(game.creatures.length > 0, 'Gloams spawn at night');
const creature = createCreature(57, 0);
game.creatures = [creature];
assert.equal(strike(game, creature), true);
assert.equal(creature.health, 1);
advance(game, 0.32);
assert.equal(strike(game, creature), true);
assert.equal(game.creatures.length, 0);

const bitten = createExpedition(22);
bitten.elapsed = DAY_SECONDS * 0.75;
bitten.creatures.push(createCreature(30, 0));
advance(bitten, 0.1);
assert.ok(bitten.player.health < 100);

const detour = createExpedition(63);
detour.world.resources.length = 0;
detour.world.structures.push({ kind: 'wall', x: 0, y: 0 });
detour.player.y = 70;
detour.elapsed = DAY_SECONDS * 0.75;
detour.spawnIn = 10;
const pursuer = createCreature(0, -70);
detour.creatures.push(pursuer);
advance(detour, 4);
assert.ok(pursuer.y > 30 && detour.player.health < 100, 'Gloam routes around a wall to reach the player');

const starving = createExpedition(7);
starving.player.hunger = 0.04;
starving.player.health = 12;
advance(starving, 0.5);
assert.equal(starving.player.hunger, 0);
assert.ok(starving.player.health < 12);
advance(starving, 2);
assert.equal(starving.outcome, 'dead');

const victor = createExpedition(17);
victor.inventory.berries = 10;
const expeditionEnd = DAY_SECONDS * NIGHT_COUNT;
while (victor.elapsed < expeditionEnd - 0.15) {
  if (victor.player.hunger < 77) eat(victor);
  // Keep the campsite clear while exercising the full clock and hunger cycle.
  victor.creatures.length = 0;
  stepExpedition(victor, 0.1);
  assert.equal(victor.outcome, 'playing');
}
advance(victor, 0.2);
assert.equal(victor.outcome, 'victory');
assert.equal(readClock(victor.elapsed).completed, 3);
console.log('Smoke passed: seeded terrain, starter supplies, gathering, food, crafting, collision, wall placement and detours, spawning, combat, starvation, death, and victory.');
