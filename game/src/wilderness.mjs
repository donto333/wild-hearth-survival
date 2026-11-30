import { hash, valueNoise } from './math.mjs';

export const TILE = 26;
export const PLAYER_RADIUS = 12;
export const GLOAM_RADIUS = 14;
export const WALL_HALF_WIDTH = 26;
export const WALL_HALF_DEPTH = 9;
const EDGE_X = 1100;
const EDGE_Y = 990;
const STARTER_RESOURCES = [['tree', 71, 25], ['rock', -62, 34], ['bush', 32, -58], ['bush', 146, 97]];
export const RESOURCE = {
  tree: { item: 'wood', hits: 3, radius: 17, name: 'Pine' },
  rock: { item: 'stone', hits: 3, radius: 21, name: 'Flint' },
  bush: { item: 'berries', hits: 2, radius: 13, name: 'Bramble' },
};

export function riverBank(world, y) {
  return -425 + 67 * Math.sin(y / 135 + world.seed % 13) + 44 * Math.sin(y / 320);
}

export function terrainAt(world, x, y) {
  const bank = riverBank(world, y);
  if (x < bank) return 'water';
  const detail = valueNoise(x / 165, y / 155, world.seed);
  const trail = 125 + 44 * Math.sin(x / 155);
  if (x < bank + 30 || Math.abs(y - trail) < 20 + detail * 20 || detail > 0.73) return 'dirt';
  return 'grass';
}

export function createResource(kind, x, y, variant = 0) {
  return { kind, x, y, variant, hits: RESOURCE[kind].hits, flash: 0 };
}

export function createWorld(seed) {
  const world = { seed, resources: [], structures: [] };
  for (let row = -15; row <= 15; row++) {
    for (let col = -17; col <= 17; col++) {
      const roll = hash(col, row, seed);
      if (roll < 0.31) continue;
      const x = col * 73 + hash(col, row, seed + 11) * 55;
      const y = row * 73 + hash(col, row, seed + 31) * 55;
      if (Math.hypot(x, y) < 117 || riverBank(world, y) + 30 > x ||
          Math.abs(x) > EDGE_X - 35 || Math.abs(y) > EDGE_Y - 35 ||
          STARTER_RESOURCES.some(([, sx, sy]) => Math.hypot(sx - x, sy - y) < 65)) continue;
      const kind = roll < 0.66 ? 'tree' : roll < 0.83 ? 'rock' : 'bush';
      world.resources.push(createResource(kind, x, y, hash(col, row, seed + 5)));
    }
  }
  for (const [kind, x, y] of STARTER_RESOURCES) {
    world.resources.push(createResource(kind, x, y, hash(x, y, seed)));
  }
  return world;
}

export function solidWallAt(wall, x, y, radius) {
  return wall.kind === 'wall' && Math.abs(x - wall.x) < WALL_HALF_WIDTH + radius &&
    Math.abs(y - wall.y) < WALL_HALF_DEPTH + radius;
}

export function clearFootprint(world, x, y, halfWidth, halfDepth) {
  if (Math.abs(x) + halfWidth > EDGE_X || Math.abs(y) + halfDepth > EDGE_Y) return false;
  for (let offset = -halfDepth; offset <= halfDepth; offset++) {
    if (x - halfWidth < riverBank(world, y + offset) + 0.5) return false;
  }
  return !world.resources.some(node => {
    if (!node.hits || node.kind === 'bush') return false;
    const dx = Math.max(0, Math.abs(node.x - x) - halfWidth);
    const dy = Math.max(0, Math.abs(node.y - y) - halfDepth);
    return dx * dx + dy * dy < RESOURCE[node.kind].radius ** 2;
  });
}

export function blockedAt(world, x, y, radius) {
  if (Math.abs(x) + radius > EDGE_X || Math.abs(y) + radius > EDGE_Y ||
      x - radius < Math.max(riverBank(world, y), riverBank(world, y - radius), riverBank(world, y + radius))) return true;
  if (world.structures.some(wall => solidWallAt(wall, x, y, radius))) return true;
  for (const node of world.resources) {
    if (!node.hits || node.kind === 'bush') continue;
    const reach = RESOURCE[node.kind].radius + radius;
    const dx = node.x - x;
    if (Math.abs(dx) >= reach) continue;
    const dy = node.y - y;
    if (dx * dx + dy * dy < reach * reach) return true;
  }
  return false;
}

export function clearSegment(x, y, dx, dy, blocked) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
  for (let i = 1; i <= steps; i++) {
    if (blocked(x + dx * i / steps, y + dy * i / steps)) return false;
  }
  return true;
}

export function moveOnLand(world, entity, dx, dy, radius) {
  const blocked = (x, y) => blockedAt(world, x, y, radius);
  if (dx && clearSegment(entity.x, entity.y, dx, 0, blocked)) entity.x += dx;
  if (dy && clearSegment(entity.x, entity.y, 0, dy, blocked)) entity.y += dy;
}
