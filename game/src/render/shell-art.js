import { hash, TAU } from '../core/math.mjs';
import { SHELL_X, SHELL_Y, insideShell } from '../world/shell.mjs';
import { line, oval, polygon } from './ink.js';

const PAD = 28;
const shells = new Map();

function shellPath(ctx, inset = 0) {
  ctx.beginPath();
  ctx.ellipse(0, 0, SHELL_X - inset, SHELL_Y - inset * 0.75, 0, 0, TAU);
}

function scutePoints(x, y, radius) {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (i + 0.5) * TAU / 6;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    const tx = Math.round(px);
    const ty = Math.round(py);
    return [px + (hash(tx, ty, 83) - 0.5) * 20, py + (hash(tx, ty, 19) - 0.5) * 19];
  });
}

function shellPlates(ctx, region, title) {
  const radius = 91;
  const grid = Math.sqrt(3) * radius;
  for (let row = -5; row <= 5; row++) {
    for (let column = -7; column <= 7; column++) {
      const x = column * grid + (row & 1) * grid / 2;
      const y = row * radius * 1.5;
      const points = scutePoints(x, y, radius);
      const seam = title ? '#283b32' : '#273d3459';
      polygon(ctx, points, region.ground, seam, title ? 5 : 3);
      if (!title) {
        const slope = ctx.createLinearGradient(x, y - radius, x + 14, y + radius);
        slope.addColorStop(0, '#f5dd9d60');
        slope.addColorStop(0.35, '#e5d1a00c');
        slope.addColorStop(0.72, '#142f3a10');
        slope.addColorStop(1, '#192c3d67');
        polygon(ctx, points, slope);
      }
      ctx.globalAlpha = 0.08 + hash(row, column, 19) * 0.21;
      polygon(ctx, points, hash(column, row, 17) < 0.42 ? '#192c34' : '#dfd59b');
      ctx.globalAlpha = 1;
      const inset = points.map(([px, py]) => [x + (px - x) * 0.88, y + (py - y) * 0.88]);
      if (title) polygon(ctx, inset, null, '#ded09738', 2);
      const rim = points.map(([px, py]) => [x + (px - x) * 0.96, y + (py - y) * 0.96]);
      line(ctx, rim.slice(title ? 2 : 3, 6), title ? '#dfd19a56' : '#dfd19a32', 2);
      if (hash(column, row, 67) < 0.7) {
        const spot = inset[Math.floor(hash(row, column, 29) * 6)];
        line(ctx, [spot, [x + (spot[0] - x) * 0.61 + 5, y + (spot[1] - y) * 0.65],
          [x + (spot[0] - x) * 0.44, y + (spot[1] - y) * 0.44]], '#32463888', 1.5);
      }
    }
  }
}

function mossGrowth(ctx, region, title) {
  for (let i = 0; i < 165; i++) {
    const x = (hash(i, 1, 41) - 0.5) * SHELL_X * 2;
    const y = (hash(i, 2, 41) - 0.5) * SHELL_Y * 2;
    if (!insideShell(x, y, 29) || Math.hypot(x, y) < 135 && i % 4) continue;
    const size = 8 + hash(i, 3, 41) * 35;
    ctx.globalAlpha = (title ? 0.14 : 0.22) + hash(i, 4, 41) * 0.26;
    for (let k = 0; k < 6; k++) {
      oval(ctx, x + (hash(i, k, 14) - 0.5) * size * 2, y + (hash(i, k, 13) - 0.5) * size,
        size * (0.22 + hash(i, k, 67) * 0.7), size * (0.2 + hash(i, k, 68) * 0.43), region.moss);
    }
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 2400; i++) {
    const x = (hash(i, 64, 41) - 0.5) * SHELL_X * 2;
    const y = (hash(i, 25, 13) - 0.5) * SHELL_Y * 2;
    if (!insideShell(x, y, 23)) continue;
    const width = 1 + hash(i, 4) * 3;
    ctx.fillStyle = i % 4 ? '#e9df9b39' : '#263f3159';
    ctx.fillRect(x, y, width, Math.max(1, width * 0.45));
  }
  for (let i = 0; i < 305; i++) {
    const x = (hash(i, 5, 71) - 0.5) * SHELL_X * 2;
    const y = (hash(i, 9, 96) - 0.5) * SHELL_Y * 2;
    if (!insideShell(x, y, 33) || Math.hypot(x, y) < 45) continue;
    const lean = hash(i, 7) * 16 - 8;
    const tuft = 4 + hash(i, 8) * 11;
    line(ctx, [[x - 6, y - tuft * 0.55], [x, y], [x + lean, y - tuft], [x, y], [x + 5, y - tuft * 0.65]],
      i % 3 ? '#243e327c' : '#e5dc90a0', 1.4);
    if (i % 11 === 0) oval(ctx, x + lean, y - tuft, 2.5, 2, '#e9c08f');
  }
}

function rimHabitat(ctx) {
  for (let i = 0; i < 34; i++) {
    const angle = (i + hash(i, 42) * 0.7) * TAU / 34;
    const radius = 0.76 + hash(i, 9) * 0.18;
    const x = Math.cos(angle) * SHELL_X * radius;
    const y = Math.sin(angle) * SHELL_Y * radius;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + 0.9);
    if (i % 6 === 0) {
      oval(ctx, 2, 2, 47, 22, '#293a35a8', '#d3c38e70', 2);
      oval(ctx, 0, 0, 42, 17, '#527d80');
      line(ctx, [[-29, 5], [-12, 8], [6, 8], [17, 6]], '#b6d7c37a', 2);
      line(ctx, [[-6, -6], [8, -8], [25, -6]], '#a8d4c6ad', 1.5);
    } else if (i % 4 === 0) {
      line(ctx, [[-17, 5], [1, 0], [13, -7]], '#d3bb8d', 5);
      for (const [bx, by] of [[-18, 2], [-16, 6], [12, -9], [15, -5]]) oval(ctx, bx, by, 4, 3, '#e0c89d');
    } else {
      for (let k = 0; k < 5; k++) {
        const bx = (hash(i, k, 2) - 0.5) * 47;
        const by = (hash(i, k, 8) - 0.5) * 24;
        polygon(ctx, [[bx - 6, by + 4], [bx - 3, by - 5], [bx + 3, by - 5], [bx + 7, by + 4]],
          '#ac9476', '#5b5d4a', 1);
        oval(ctx, bx, by - 4, 3.3, 1.8, '#574b42', '#cab397', 1);
      }
    }
    ctx.restore();
  }
}

function makeShell(region, title) {
  const tile = document.createElement('canvas');
  tile.width = (SHELL_X + PAD) * 2;
  tile.height = (SHELL_Y + PAD) * 2;
  const ctx = tile.getContext('2d');
  ctx.translate(tile.width / 2, tile.height / 2);
  oval(ctx, 0, 15, SHELL_X + 9, SHELL_Y + 10, '#293631', '#26312d', 9);
  oval(ctx, 0, 7, SHELL_X + 9, SHELL_Y + 4, '#604b40', '#302f2a', 6);
  oval(ctx, 0, 2, SHELL_X + 5, SHELL_Y + 1, '#917456', '#3b4334', 5);
  oval(ctx, 0, -1, SHELL_X, SHELL_Y - 3, '#bea875', '#e4cb92', 2);
  ctx.save();
  shellPath(ctx, 15);
  ctx.clip();
  shellPlates(ctx, region, title);
  mossGrowth(ctx, region, title);
  if (!title) rimHabitat(ctx);
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#4d4938';
  shellPath(ctx, 15);
  ctx.stroke();
  for (let i = 0; i < 115; i++) {
    const angle = i / 115 * TAU;
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    line(ctx, [[x * (SHELL_X - 5), y * (SHELL_Y - 4)],
      [x * (SHELL_X - 13), y * (SHELL_Y - 10)]], i % 3 ? '#735d48' : '#f0d39a', i % 3 ? 1.5 : 2.5);
  }
  return tile;
}

export function drawShell(ctx, region, title) {
  const key = title ? 'title' : region;
  if (!shells.has(key)) shells.set(key, makeShell(region, title));
  const tile = shells.get(key);
  ctx.drawImage(tile, -tile.width / 2, -tile.height / 2);
}
