import { clamp, hash, seededRandom, TAU } from '../core/math.mjs';
import { SIDES } from './journey.mjs';

export const SHELL_X = 845;
export const SHELL_Y = 550;
const PLAYER_RADIUS = 12;

export const RESOURCE = {
  reedwood: { item: 'wood', name: 'Reedwood', reach: 30, height: 74 },
  shellstone: { item: 'stone', name: 'Shellstone', reach: 27, height: 30 },
  glowcap: { item: 'food', name: 'Glowcaps', reach: 25, height: 25 },
  amber: { item: 'resin', name: 'Amber seam', reach: 27, height: 33 },
};

export function reedwoodScale(node) {
  return 0.8 + hash(node.x, node.y, 11) * 0.47;
}

export function insideShell(x, y, margin = 0) {
  return (x / (SHELL_X - margin)) ** 2 + (y / (SHELL_Y - margin)) ** 2 <= 1;
}

function constrainToShell(actor, margin) {
  const length = Math.hypot(actor.x / (SHELL_X - margin), actor.y / (SHELL_Y - margin));
  if (length > 1) {
    actor.x /= length;
    actor.y /= length;
  }
}

export function rimPoint(side, offset = 0, scale = 1) {
  const angle = SIDES[side].angle + offset;
  return { x: SHELL_X * scale * Math.cos(angle), y: SHELL_Y * scale * Math.sin(angle) };
}

function resource(kind, x, y, stock, rich = false) {
  return { kind, x, y, stock, capacity: stock, rich, flash: 0 };
}

export function createShell(seed) {
  const random = seededRandom(seed);
  const nodes = [
    resource('reedwood', -57, 21, 4),
    resource('shellstone', 58, 14, 3),
    resource('glowcap', 10, -74, 3),
  ];
  for (let ring = 0; ring < 3; ring++) {
    const count = [18, 29, 35][ring];
    const scale = [0.31, 0.59, 0.88][ring];
    const kinds = ['reedwood', 'reedwood', 'shellstone', 'reedwood', 'glowcap', 'shellstone', 'glowcap'];
    for (let i = 0; i < count; i++) {
      const angle = (i + random() * 0.6) / count * TAU;
      const radius = scale + (random() - 0.5) * 0.12;
      const kind = ring > 0 && i % (ring === 2 ? 6 : 14) === 0 ? 'amber' : kinds[i % kinds.length];
      const rich = ring === 2;
      const stock = kind === 'amber' ? (rich ? 3 : 1) : (rich ? 6 : 3);
      nodes.push(resource(kind, Math.cos(angle) * SHELL_X * radius,
        Math.sin(angle) * SHELL_Y * radius, stock, rich));
    }
  }
  return { nodes, structures: [], hearth: null };
}

export function regrowNodes(world, day) {
  for (const node of world.nodes) {
    const increment = node.kind === 'amber' ? Number(day % 2 === 1) : (node.rich ? 3 : 2);
    node.stock = Math.min(node.stock + increment, node.capacity);
  }
}

export function wallGap(wall, x, y) {
  const dx = x - wall.x;
  const dy = y - wall.y;
  const along = clamp(dx * wall.tx + dy * wall.ty, -wall.half, wall.half);
  return Math.hypot(dx - along * wall.tx, dy - along * wall.ty);
}

export function blockingWall(world, x, y, margin) {
  return world.structures.find(item =>
    item.kind === 'wall' && item.hp > 0 && wallGap(item, x, y) < item.radius + margin);
}

export function moveCreature(world, creature, x, y) {
  const wall = creature.kind !== 'moth' && blockingWall(world, x, y, creature.radius);
  if (!wall) {
    creature.x = x;
    creature.y = y;
    constrainToShell(creature, creature.radius);
  }
  return wall;
}

export function movePlayer(world, player, dx, dy) {
  const x = player.x + dx;
  const y = player.y + dy;
  if (!blockingWall(world, x, player.y, PLAYER_RADIUS)) player.x = x;
  if (!blockingWall(world, player.x, y, PLAYER_RADIUS)) player.y = y;
  constrainToShell(player, PLAYER_RADIUS);
}

export function footprintNearNode(world, point) {
  return world.nodes.some(node => node.stock && wallGap(point, node.x, node.y) < point.radius + 12);
}
