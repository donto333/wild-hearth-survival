import { hash, TAU } from '../core/math.mjs';
import { rect, turned, union } from './geometry.js';
import { box, line, oval, polygon } from './ink.js';

export function drawFire(ctx, time, power = 1) {
  for (const [i, tone] of ['#c74e43', '#ef8147', '#f9b35d', '#fff3aa'].entries()) {
    const size = (1 - i * 0.173) * (0.58 + power * 0.42);
    const wave = Math.sin(time * (5 + i * 2) + i * 1.7);
    ctx.beginPath();
    ctx.moveTo(-16 * size, -6);
    ctx.bezierCurveTo(-30 * size, -27 * size, wave * 11 - 3, -31 * size, wave * 7 - 3, -56 * size);
    ctx.bezierCurveTo(wave * 9 + 16, -39 * size, 5 * size, -21 * size, 18 * size, -29 * size);
    ctx.bezierCurveTo(28 * size, -18 * size, 20 * size, -5, 10 * size, -4);
    ctx.closePath();
    ctx.fillStyle = tone;
    ctx.fill();
  }
  for (let i = 0; i < 10; i++) {
    const life = (time * 0.83 + hash(i, 5)) % 1;
    const x = (hash(i, 8) - 0.5) * 34 * life + Math.sin(life * 4 + i) * 9;
    const y = -12 - life * (69 + hash(i, 9) * 25) * power;
    oval(ctx, x, y, (1 - life) * 2 + 0.6, (1 - life) * 2 + 0.6, i % 2 ? '#ff9e5c' : '#ffde8a');
  }
}

function hearth(ctx, item, time) {
  oval(ctx, 0, 4, 31, 17, '#293a33ad');
  oval(ctx, 0, 0, 28, 16, '#493d37', '#333431', 2);
  for (let i = 0; i < 11; i++) {
    const angle = i / 11 * TAU;
    const x = 25 * Math.cos(angle);
    const y = 13 * Math.sin(angle);
    oval(ctx, x, y, 7, 5, '#9a9b80', '#484b42', 1.5);
    oval(ctx, x - 1, y - 2, 4, 2, '#c9c1a0');
  }
  line(ctx, [[-14, -1], [12, -8]], '#684638', 7);
  line(ctx, [[-12, -8], [13, 0]], '#9f6647', 6);
  if (item.fuel > 0) drawFire(ctx, time, item.fuel / 100);
  else oval(ctx, 0, -6, 9, 3, '#46342f');
}

function canopy(ctx) {
  oval(ctx, 9, -3, 38, 20, '#313d3455');
  for (const x of [-33, 33]) {
    line(ctx, [[x, 9], [x, -62]], '#443b38', 6);
    line(ctx, [[x - 1, 8], [x - 1, -60]], '#b39b6c', 2.3);
  }
  polygon(ctx, [[-42, -55], [-29, -81], [24, -86], [43, -59], [32, -48], [-34, -44]],
    '#566946', '#3a4939', 3);
  polygon(ctx, [[-29, -81], [24, -86], [37, -65], [-39, -58]], '#839256', '#687748', 2);
  for (let i = 0; i < 14; i++) {
    const x = -31 + i * 4.25;
    line(ctx, [[x + 2, -80 - i * 0.24], [x * 1.25, -52 - i * 0.37], [x * 1.1, -44 - i * 0.42]],
      i % 2 ? '#b1b477' : '#627544', 2.4);
  }
  line(ctx, [[-38, -59], [38, -66]], '#d5b578', 2.5);
}

function wallAngle(item) {
  return Math.atan2(item.ty * Math.sign(item.tx || 1), Math.abs(item.tx));
}

function wall(ctx, item) {
  ctx.save();
  ctx.rotate(wallAngle(item));
  oval(ctx, 0, 0, item.half + 9, 9, '#273b327d');
  line(ctx, [[-37, -8], [36, -8]], '#634638', 14);
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 8.6;
    const height = 16 + hash(i, 21) * 12;
    polygon(ctx, [[x - 5, -1], [x - 4, -height + 6], [x + 2, -height], [x + 5, -height + 5], [x + 5, 3]],
      item.flash ? '#efbd83' : i % 2 ? '#b87c46' : '#d7a36c', '#f5cb8d', 1.2);
  }
  line(ctx, [[-39, -9], [-26, -13], [-13, -8], [0, -12], [15, -8], [29, -13], [38, -10]], '#e4c280', 2.5);
  ctx.restore();
}

function snare(ctx, item) {
  oval(ctx, 0, 0, 27, 18, '#41423d', '#ffdc90', 2.1);
  for (let i = 0; i < 9; i++) {
    const angle = i / 9 * TAU;
    const x = Math.cos(angle) * 20;
    const y = Math.sin(angle) * 12;
    polygon(ctx, [[x - 5, y + 6], [x + 1, y - (i % 2 ? 13 : 10)], [x + 6, y + 3]],
      item.flash ? '#fff0b2' : '#efac5d', '#ffe5ae', 1.25);
  }
  for (let i = 0; i < (item.hp ?? 3); i++) oval(ctx, (i - 1) * 8, 0, 2.7, 2.7, '#fff2ad');
}

function lantern(ctx, item, time) {
  oval(ctx, 0, 2, 16, 7, '#2838339c');
  line(ctx, [[-8, 1], [-6, -34], [5, -48], [15, -47]], '#614c45', 5);
  line(ctx, [[-8, -2], [-7, -31], [4, -46], [15, -46]], '#b99c71', 2.5);
  line(ctx, [[11, -46], [11, -37]], '#edc383', 2.3);
  box(ctx, 2, -38, 18, 27, 4, '#723c94', '#f6caff', 2.6);
  const glow = item.hp ? 0.95 + Math.sin(time * 4) * 0.05 : 0.22;
  ctx.globalAlpha *= glow;
  box(ctx, 5, -34, 11, 19, 3, '#f1b8ff');
  line(ctx, [[9, -17], [11, -29]], '#fff2ff', 2.6);
}

const ART = { hearth, canopy, wall, snare, lantern };

export function structureBounds(item) {
  switch (item.kind) {
    case 'hearth': return item.canopy ? rect(-45, -110, 94, 132) : rect(-33, item.fuel ? -110 : -18, 66, item.fuel ? 132 : 40);
    case 'snare': return rect(-28, -26, 56, 45);
    case 'lantern': return rect(-21, -51, 44, 68);
    case 'wall': return union(turned(rect(-46, -29, 92, 38), wallAngle(item)), rect(-21, 9, 42, 7));
    default: return rect(-44, -88, 93, 106);
  }
}

export function drawStructure(ctx, item, time, ghost = false) {
  ctx.save();
  ctx.translate(item.x, item.y);
  if (ghost) {
    ctx.globalAlpha = 0.68;
    oval(ctx, 0, 0, (item.radius || 30) + 10, 16, item.valid ? '#9ff2a855' : '#ff826e66',
      item.valid ? '#dcffc4' : '#ffa994', 2);
  }
  if (item.kind === 'hearth' && item.canopy) canopy(ctx);
  ART[item.kind](ctx, item, time);
  if (!ghost && item.maxHp) {
    const fraction = item.hp / item.maxHp;
    box(ctx, -20, 10, 40, 5, 2, '#2c322e', '#41362e');
    box(ctx, -19, 11, Math.max(1, 38 * fraction), 3, 1, fraction > 0.35 ? '#e4c789' : '#f79a7a');
  }
  ctx.restore();
}
