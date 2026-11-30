import { distance, TAU } from './math.mjs';
import { blockedAt, clearSegment, GLOAM_RADIUS, moveOnLand } from './wilderness.mjs';
import { findLandRoute } from './land-route.mjs';

export function createCreature(x, y, variant = 0) {
  return { kind: 'gloam', x, y, variant, health: 3, facing: 0, stride: variant * TAU,
    flash: 0, bite: 0, turn: variant < 0.5 ? 1 : -1, detour: null, retryIn: 0 };
}

export function spawnCreature(game) {
  for (let attempt = 0; attempt < 16; attempt++) {
    const angle = game.random() * TAU;
    const range = 425 + game.random() * 195;
    const x = game.player.x + Math.cos(angle) * range;
    const y = game.player.y + Math.sin(angle) * range;
    if (blockedAt(game.world, x, y, GLOAM_RADIUS + 2) ||
        game.creatures.some(creature => distance(creature, { x, y }) < 45)) continue;
    game.creatures.push(createCreature(x, y, game.random()));
    return true;
  }
  return false;
}

function moveCreature(world, creature, player, angle, step, night) {
  const { x, y } = creature;
  const blocked = (px, py) => blockedAt(world, px, py, GLOAM_RADIUS);
  const sight = (px, py) => blockedAt(world, px, py, 0);
  let detour = creature.detour;
  if (detour && (detour.night !== night || distance(detour.target, player) > 46)) {
    detour = creature.detour = null;
    creature.retryIn = 0;
  }
  const dx = Math.cos(angle) * step;
  const dy = Math.sin(angle) * step;
  if (!detour && !clearSegment(x, y, dx, dy, blocked) && creature.retryIn <= 0) {
    creature.retryIn = 0.7;
    const target = night ? player : { x: x + Math.cos(angle) * 90, y: y + Math.sin(angle) * 90 };
    const gap = (px, py) => Math.hypot(target.x - px, target.y - py);
    const route = findLandRoute(creature, blocked, (px, py) => night ?
      gap(px, py) < 32 && clearSegment(px, py, player.x - px, player.y - py, sight) :
      Math.hypot(px - x, py - y) >= 78 && distance({ x: px, y: py }, player) > distance(creature, player),
    (px, py) => Math.floor(gap(px, py) / 13));
    if (route?.length) detour = creature.detour = { route, target: { x: player.x, y: player.y }, night };
  }
  if (detour) {
    const next = detour.route[0];
    const gap = distance(next, creature);
    const fraction = Math.min(1, step / gap);
    moveOnLand(world, creature, (next.x - x) * fraction, (next.y - y) * fraction, GLOAM_RADIUS);
    if (distance(next, creature) < 0.01) detour.route.shift();
    if (!detour.route.length || distance(creature, { x, y }) < 0.001) creature.detour = null;
  } else {
    moveOnLand(world, creature, dx, dy, GLOAM_RADIUS);
  }
  const moved = Math.hypot(creature.x - x, creature.y - y);
  creature.stride += moved * 0.15;
  if (moved > 0) creature.facing = Math.atan2(creature.y - y, creature.x - x);
}

export function stepCreatures(game, seconds, clock) {
  const { player, world } = game;
  if (clock.night) {
    game.spawnIn -= seconds;
    if (game.spawnIn <= 0 && game.creatures.length < 2 + clock.day) {
      game.spawnIn = spawnCreature(game) ? 10 - clock.day : 2;
    }
  } else {
    game.spawnIn = 1.5;
  }

  for (const creature of game.creatures) {
    creature.flash = Math.max(0, creature.flash - seconds);
    creature.bite = Math.max(0, creature.bite - seconds);
    creature.retryIn = Math.max(0, creature.retryIn - seconds);
    const gap = distance(creature, player);
    let angle = Math.atan2(player.y - creature.y, player.x - creature.x);
    let pace = clock.night ? 76 + clock.day * 7 : 108;
    if (!clock.night) angle += Math.PI;
    for (const fire of world.structures) {
      if (fire.kind !== 'campfire' || !clock.night) continue;
      const warmth = distance(fire, creature);
      if (warmth < 145) {
        angle += creature.turn * (145 - warmth) / 67;
        pace *= 0.58;
        break;
      }
    }
    if (clock.night && gap < 34 && clearSegment(creature.x, creature.y,
      player.x - creature.x, player.y - creature.y, (x, y) => blockedAt(world, x, y, 0))) {
      if (creature.bite === 0) {
        player.health = Math.max(0, player.health - 13);
        player.flash = 0.26;
        creature.bite = 1.1;
        game.events.push({ kind: 'hurt', x: player.x, y: player.y });
      }
      if (gap < 33) {
        creature.detour = null;
        creature.facing = Math.atan2(player.y - creature.y, player.x - creature.x);
        continue;
      }
    }
    if (seconds > 0) moveCreature(world, creature, player, angle, seconds * pace, clock.night);
  }
  if (!clock.night) {
    game.creatures = clock.phase < 0.14 ? game.creatures.filter(creature => distance(creature, player) < 750) : [];
  }
}
