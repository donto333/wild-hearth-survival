import { hash, TAU } from '../core/math.mjs';
import { box, line, oval, polygon } from './ink.js';
import { rect, turned, union } from './geometry.js';
import { SPECIES } from '../creatures/bestiary.mjs';

function eye(ctx, x, y, r, color) {
  oval(ctx, x, y, r + 1.4, r + 0.8, color + '75');
  oval(ctx, x, y, r, r * 0.78, color);
  oval(ctx, x + r * 0.22, y - r * 0.19, r * 0.46, r * 0.38, '#fff9de');
}

function skitter(ctx, time, flash) {
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = -10 + i * 5;
      const pace = Math.sin(time * 18 + i * 2) * 3;
      line(ctx, [[x, side * 5], [x - 4 + pace, side * 12], [x + pace, side * 16]],
        '#ff9c78', 3.4);
    }
  }
  oval(ctx, -5, 0, 11, 9, '#c93d30', flash ? '#fff5d6' : '#ffc197', 2.2);
  oval(ctx, 8, 0, 6.5, 5.7, '#f2784c', '#ffe0a8', 1.6);
  line(ctx, [[-14, 0], [1, 0]], '#ffbe83', 1.8);
  for (const y of [-3, 3]) {
    eye(ctx, 10, y, 2, '#ffe061');
    line(ctx, [[11, y], [17, y * 2]], '#8b4b47', 1.8);
  }
}

function ram(ctx, time, flash) {
  const walk = Math.sin(time * 10) * 4;
  for (const side of [-1, 1]) {
    oval(ctx, -14 + side * walk, side * 15, 9, 7, '#374e64', '#283742', 2);
    oval(ctx, 12 - side * walk, side * 15, 10, 7, '#536d86', '#283742', 2);
  }
  oval(ctx, -4, 0, 24, 17, '#386aa2', flash ? '#fff5d6' : '#cfe8ff', 2.6);
  oval(ctx, -9, -2, 15, 11, '#86a8cc', '#304f78', 2);
  for (let i = 0; i < 4; i++) line(ctx, [[-20 + i * 6, -10], [-14 + i * 6, -2], [-19 + i * 6, 9]], '#4a627f', 1.6);
  oval(ctx, 16, 0, 12, 11, '#646aa0', '#314459', 2.4);
  for (const side of [-1, 1]) {
    polygon(ctx, [[15, side * 7], [22, side * 15], [35, side * 11], [43, side * 3], [25, side * 9]],
      '#f4e1b5', '#fff1cf', 1.7);
    eye(ctx, 22, side * 3, 2.1, '#ff9e76');
  }
}

function moth(ctx, time, flash) {
  const span = 0.53 + Math.abs(Math.sin(time * 13)) * 0.53;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side * span);
    ctx.beginPath();
    ctx.moveTo(4, 2);
    ctx.bezierCurveTo(9, 11, 19, 34, 3, 33);
    ctx.bezierCurveTo(-6, 34, -7, 23, -11, 20);
    ctx.bezierCurveTo(-29, 25, -23, 8, -9, 3);
    ctx.closePath();
    ctx.fillStyle = '#9754c8';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = flash ? '#fff5d6' : '#f8d6ff';
    ctx.stroke();
    line(ctx, [[5, 6], [8, 21], [3, 30], [-11, 19], [-10, 9]], '#f6d9fb', 1.7);
    oval(ctx, 1, 19, 5, 7, '#afa3cf', '#fff1fa', 1.2);
    ctx.restore();
  }
  oval(ctx, -4, 0, 14, 4, '#a791c8', '#655779', 1.6);
  oval(ctx, 8, 0, 5, 4.4, '#692f80', '#e9a8ff', 1.4);
  for (const y of [-2.4, 2.4]) eye(ctx, 10, y, 1.65, '#f8b4ff');
  line(ctx, [[9, -3], [14, -9], [19, -10]], '#ffe3fa', 1.5);
  line(ctx, [[9, 3], [14, 9], [19, 10]], '#ffe3fa', 1.5);
}

function matriarch(ctx, time, flash) {
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = -29 + i * 16;
      const stride = Math.sin(time * 8 + i * 3) * 7;
      line(ctx, [[x, side * 15], [x - 9 + stride, side * 35], [x - 2 + stride, side * 45]], '#493c44', 10);
      line(ctx, [[x, side * 15], [x - 9 + stride, side * 35], [x - 2 + stride, side * 45]], '#9e6b61', 5);
    }
  }
  oval(ctx, -9, 0, 39, 33, '#873754', flash ? '#fff5d6' : '#ffd0a2', 3);
  oval(ctx, 22, 0, 25, 23, '#b65b56', '#f5c69c', 2.8);
  for (let i = 0; i < 10; i++) {
    const angle = i / 10 * TAU;
    const r = 12 + hash(i, 23) * 13;
    const x = -14 + Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    const size = 6 + hash(i, 9) * 6;
    const points = Array.from({ length: 6 }, (_, k) => [x + Math.cos(k * TAU / 6) * size,
      y + Math.sin(k * TAU / 6) * size]);
    polygon(ctx, points, i % 2 ? '#d1b091' : '#e3c2a0', '#664d4d', 1.8);
    oval(ctx, x + 1, y, size * 0.44, size * 0.35, '#7d514e', '#f5c995', 1.2);
  }
  for (const side of [-1, 1]) {
    polygon(ctx, [[23, side * 10], [35, side * 24], [54, side * 18], [65, side * 5], [44, side * 12]],
      '#f2c68f', '#6a514c', 2.8);
    eye(ctx, 37, side * 7, 4.3, '#ffc353');
  }
}

const ART = { skitter, ram, moth, matriarch };

export function creatureIcon(ctx, kind, x, y, size = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ART[kind](ctx, 0.35, false);
  ctx.restore();
}

export function drawChargeLane(ctx, enemy, time) {
  if (enemy.mode !== 'windup' && enemy.mode !== 'charge') return;
  const length = enemy.kind === 'matriarch' ? 462 : 270;
  const width = enemy.laneWidth ?? enemy.radius + 15;
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  ctx.rotate(enemy.chargeAngle);
  const flash = 0.64 + Math.sin(time * 27) * 0.27;
  ctx.globalAlpha = flash;
  polygon(ctx, [[0, -width], [length, -width], [length + 27, 0], [length, width], [0, width]],
    '#e743426f', '#ff9b83', 2.5);
  for (let i = 44; i < length; i += 52) line(ctx, [[i - 8, -12], [i + 5, 0], [i - 8, 12]], '#ffc1a9', 2.5);
  ctx.restore();
}

export function drawBroodNest(ctx, nest, time) {
  const { x, y } = nest;
  oval(ctx, x, y, 36, 19, '#453c3fcc', '#977267', 2);
  for (let i = 0; i < nest.count; i++) {
    const angle = (i / nest.count) * TAU;
    const px = x + Math.cos(angle) * 22;
    const py = y + Math.sin(angle) * 13;
    const height = 10 + Math.sin(time * 4 + angle) * 2;
    oval(ctx, px, py - 8, 8, nest.hatched ? 5 : height, nest.hatched ? '#967e6a' : '#da9b74', '#6a494a', 2);
    if (!nest.hatched) oval(ctx, px - 2, py - 12, 3, 4, '#f1c388');
  }
}

const SIZES = { skitter: 1.5, ram: 1.22, moth: 1.24, matriarch: 1.16 };
const BODIES = {
  skitter: rect(-20, -18, 39, 36), ram: rect(-31, -23, 76, 46),
  moth: rect(-25, -37, 46, 74), matriarch: rect(-50, -52, 118, 104),
};

function creaturePose(enemy, time) {
  return {
    lift: enemy.kind === 'moth' ? -15 + Math.cos(time * 5 + enemy.phase * 10) * 4 : 0,
    scale: SIZES[enemy.kind],
  };
}

function healthBar(enemy) {
  if (!enemy.hp) return null;
  if (enemy.hp >= enemy.maxHp && enemy.kind !== 'matriarch') return null;
  const width = enemy.kind === 'matriarch' ? 133 : Math.max(32, enemy.radius * 1.6);
  return rect(-width / 2, enemy.kind === 'matriarch' ? -74 : -59, width, 8);
}

export function creatureBounds(enemy, time) {
  const { scale, lift } = creaturePose(enemy, time);
  const body = turned(BODIES[enemy.kind], enemy.facing);
  let result = union(rect(body.x * scale, body.y * scale + lift, body.w * scale, body.h * scale),
    rect(-enemy.radius * 1.2, 6 - enemy.radius * 0.5, enemy.radius * 2.4, enemy.radius));
  const bar = healthBar(enemy);
  if (bar) result = union(result, rect(bar.x - 1, bar.y - 1, bar.w + 2, bar.h + 2));
  if (enemy.stun || enemy.chill) {
    result = union(result, rect(-enemy.radius * 0.6 - 4, -enemy.radius - 18, enemy.radius * 1.2 + 8, 16));
  }
  return result;
}

export function drawCreature(ctx, enemy, time) {
  const { scale, lift } = creaturePose(enemy, time);
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  oval(ctx, 0, 6, enemy.radius * 1.2, enemy.radius * 0.5, '#101b27cc');
  ctx.save();
  ctx.translate(0, lift);
  ctx.rotate(enemy.facing);
  ctx.scale(scale, scale);
  ART[enemy.kind](ctx, enemy.stun ? enemy.phase : time + enemy.phase, enemy.flash > 0);
  ctx.restore();

  if (enemy.stun > 0 || enemy.chill > 0) {
    for (let i = 0; i < 3; i++) {
      const angle = time * 4 + i * TAU / 3;
      const x = Math.cos(angle) * enemy.radius * 0.6;
      const y = -enemy.radius - 10 + Math.sin(angle) * 4;
      line(ctx, [[x - 3, y], [x + 3, y]], '#ffe8a4', 2);
      line(ctx, [[x, y - 3], [x, y + 3]], '#ffe8a4', 2);
    }
  }
  const bar = healthBar(enemy);
  if (bar) {
    box(ctx, bar.x, bar.y, bar.w, bar.h, 2, '#352f3b', '#ffe0ac', 1);
    box(ctx, bar.x + 1, bar.y + 1, Math.max(1, (bar.w - 2) * enemy.hp / enemy.maxHp), bar.h - 2, 1,
      SPECIES[enemy.kind].color);
  }
  ctx.restore();
}
