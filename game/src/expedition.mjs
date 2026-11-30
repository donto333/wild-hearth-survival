import { clamp, distance, seededRandom } from './math.mjs';
import { blockedAt, clearFootprint, createWorld, GLOAM_RADIUS, moveOnLand, PLAYER_RADIUS, RESOURCE,
  solidWallAt, WALL_HALF_DEPTH, WALL_HALF_WIDTH } from './wilderness.mjs';
import { findLandRoute } from './land-route.mjs';
import { craftItem, createInventory, SLOTS } from './inventory.mjs';
import { createSurvivor, eatBerries, updateVitals } from './survival.mjs';
import { stepCreatures } from './night-creatures.mjs';
import { NIGHT_COUNT, readClock } from './day-cycle.mjs';

const wallExitChecks = new WeakMap();

export function createExpedition(seed) {
  return {
    seed, world: createWorld(seed), random: seededRandom(seed + 601), player: createSurvivor(),
    inventory: createInventory(), creatures: [], elapsed: 0, spawnIn: 1.5, selected: 0,
    cooldown: 0, outcome: 'playing', events: [],
  };
}

export function stepExpedition(game, seconds, input = {}) {
  if (game.outcome !== 'playing') return;
  const { player } = game;
  const length = Math.hypot(input.x || 0, input.y || 0);
  player.moving = false;
  if (length > 0) {
    const { x, y } = player;
    const speed = seconds * (player.hunger > 0 ? 168 : 133) / length;
    moveOnLand(game.world, player, input.x * speed, input.y * speed, PLAYER_RADIUS);
    const moved = Math.hypot(player.x - x, player.y - y);
    player.moving = moved > 0;
    player.stride += moved * 0.08;
  }
  if (input.aim && distance(input.aim, player) > 1) {
    player.facing = Math.atan2(input.aim.y - player.y, input.aim.x - player.x);
  } else if (player.moving) {
    player.facing = Math.atan2(input.y, input.x);
  }
  player.flash = Math.max(0, player.flash - seconds);
  player.swing = Math.max(0, player.swing - seconds);
  for (const node of game.world.resources) {
    if (node.flash) node.flash = Math.max(0, node.flash - seconds);
  }
  game.cooldown = Math.max(0, game.cooldown - seconds);
  game.elapsed += seconds;
  updateVitals(player, seconds);
  const clock = readClock(game.elapsed);
  stepCreatures(game, seconds, clock);
  if (player.health <= 0) game.outcome = 'dead';
  else if (clock.completed >= NIGHT_COUNT) game.outcome = 'victory';
}

export function findTarget(game, aim) {
  const spear = SLOTS[game.selected] === 'spear' && game.inventory.spear > 0;
  let closest = null;
  let nearest = Infinity;
  for (const entity of [...game.creatures, ...game.world.resources]) {
    if (entity.hits === 0) continue;
    const creature = entity.kind === 'gloam';
    const reach = spear && creature ? 99 : 79;
    const height = entity.kind === 'tree' ? 91 * (0.86 + entity.variant * 0.27) : 28;
    const aimHeight = clamp(aim.y, entity.y - height, entity.y);
    const cursorGap = distance(aim, { x: entity.x, y: aimHeight });
    const aimRadius = entity.kind === 'tree' ? 29 : 26;
    if (distance(game.player, entity) > reach || cursorGap > aimRadius || cursorGap >= nearest) continue;
    closest = entity;
    nearest = cursorGap;
  }
  return closest;
}

export function strike(game, aim) {
  if (game.cooldown > 0 || game.outcome !== 'playing') return false;
  game.cooldown = 0.31;
  game.player.swing = 0.22;
  const target = findTarget(game, aim);
  if (!target) return false;
  target.flash = 0.22;
  if (target.kind === 'gloam') {
    target.health -= SLOTS[game.selected] === 'spear' && game.inventory.spear ? 2 : 1;
    game.events.push({ kind: 'strike', x: target.x, y: target.y });
    if (target.health <= 0) game.creatures = game.creatures.filter(creature => creature !== target);
    return true;
  }
  const { item } = RESOURCE[target.kind];
  target.hits--;
  if (!target.hits) wallExitChecks.delete(game);
  const count = target.hits ? 1 : 2;
  game.inventory[item] += count;
  game.events.push({ kind: 'gather', item, count, x: target.x, y: target.y });
  return true;
}

export function craft(game, item) {
  if (!craftItem(game.inventory, item)) return false;
  game.selected = SLOTS.indexOf(item);
  game.events.push({ kind: 'craft', x: game.player.x, y: game.player.y });
  return true;
}

function wallLeavesExit(game, wall) {
  const { player, world } = game;
  const cached = wallExitChecks.get(game);
  if (cached?.x === wall.x && cached.y === wall.y && cached.px === player.x &&
      cached.py === player.y && cached.structures === world.structures.length) return cached.open;
  const blocked = (x, y) =>
    solidWallAt(wall, x, y, PLAYER_RADIUS) || blockedAt(world, x, y, PLAYER_RADIUS);
  const gap = (x, y) => Math.hypot(x - player.x, y - player.y);
  const open = Boolean(findLandRoute(player, blocked, (x, y) => gap(x, y) >= 185,
    (x, y) => -Math.floor(gap(x, y) / 13)));
  wallExitChecks.set(game, { x: wall.x, y: wall.y, px: player.x, py: player.y,
    structures: world.structures.length, open });
  return open;
}

export function placementAt(game, aim) {
  const kind = SLOTS[game.selected];
  if ((kind !== 'campfire' && kind !== 'wall') || !game.inventory[kind]) return null;
  const x = Math.round(aim.x / 13) * 13;
  const y = Math.round(aim.y / 13) * 13;
  const spot = { x, y, kind };
  const wall = kind === 'wall';
  const width = wall ? WALL_HALF_WIDTH : 26;
  const depth = wall ? WALL_HALF_DEPTH : 13;
  const fits = distance(game.player, spot) <= 151 &&
    clearFootprint(game.world, x, y, width, depth) &&
    !(wall ? solidWallAt(spot, game.player.x, game.player.y, PLAYER_RADIUS) ||
      game.creatures.some(actor => solidWallAt(spot, actor.x, actor.y, GLOAM_RADIUS)) :
      [game.player, ...game.creatures].some(actor => Math.abs(actor.x - x) < width + 12 &&
        Math.abs(actor.y - y) < depth + 12)) &&
    !game.world.structures.some(other => Math.abs(other.x - x) < width + WALL_HALF_WIDTH &&
      Math.abs(other.y - y) < depth + (other.kind === 'wall' ? WALL_HALF_DEPTH : 13));
  const valid = fits && (!wall || wallLeavesExit(game, spot));
  return { ...spot, valid };
}

export function place(game, aim) {
  const position = placementAt(game, aim);
  if (!position?.valid) return false;
  const { kind, x, y } = position;
  game.inventory[kind]--;
  game.world.structures.push({ kind, x, y });
  game.events.push({ kind: 'place', x, y });
  return true;
}

export function eat(game) {
  if (!eatBerries(game.player, game.inventory)) return false;
  game.events.push({ kind: 'eat', x: game.player.x, y: game.player.y });
  return true;
}
