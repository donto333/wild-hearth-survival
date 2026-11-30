import { hash, TAU } from '../core/math.mjs';
import { CALVING_SHORE } from '../world/journey.mjs';
import { insideShell, SHELL_X, SHELL_Y } from '../world/shell.mjs';
import { line, oval, polygon } from './ink.js';

const LANDSCAPES = [
  ['#3c6e67', '#7f9265', '#31594b'], ['#436c80', '#7c9478', '#496d67'],
  ['#557b79', '#8e9e7c', '#496b5c'], ['#526f86', '#9eafbc', '#536d83'],
  ['#384e73', '#6c7381', '#454d61'],
];

export function drawUnderland(ctx, camera, w, h, clock, time) {
  const spread = Math.max(w, h) / camera.zoom;
  const left = camera.x - spread * 0.65;
  const top = camera.y - spread * 0.7;
  const right = camera.x + spread * 0.65;
  const bottom = camera.y + spread * 0.7;
  ctx.fillStyle = clock.region.land;
  ctx.fillRect(left, top, right - left, bottom - top);
  const scroll = time * 32;
  const cell = 210;
  const [water, bank, shade] = LANDSCAPES[clock.index];
  for (let row = Math.floor(top / cell); row <= Math.ceil(bottom / cell); row++) {
    for (let column = Math.floor((left + scroll) / cell); column <= Math.ceil((right + scroll) / cell); column++) {
      const x = column * cell + hash(column, row, 1) * cell - scroll;
      const y = row * cell + hash(column, row, 2) * cell;
      const size = 40 + hash(column, row, 3) * 160;
      if (insideShell(Math.abs(x) + size, Math.abs(y) + 105, 22)) continue;
      oval(ctx, x, y, size, size * 0.34, water, '#c9d7bd48', 2);
      for (let i = 0; i < 3; i++) {
        const py = y + 8 + 8 * i;
        line(ctx, [[x - size * 0.49, py], [x - size * 0.15, py + 2], [x + size * 0.3, py]],
          '#c1d9cf79', i ? 1 : 2);
      }
      const ridge = clock.index >= 3 || hash(row, column, 6) > 0.74;
      for (let i = 0; i < 9; i++) {
        const px = x + (i - 4) * size * 0.2;
        const py = y - 18 - hash(i, column, row) * 18;
        const rise = (ridge ? 16 : 8) + hash(i, row, column) * (ridge ? 52 : 26);
        const half = ridge ? 30 : 9;
        polygon(ctx, [[px - half, py + 6], [px + 4, py - rise], [px + half, py + 4]], bank);
        polygon(ctx, [[px + 4, py - rise], [px + half, py + 4], [px + 1, py + 6]], shade);
        if (!ridge) line(ctx, [[px + 1, py], [px, py + 10]], shade, 2);
      }
    }
  }
  if (clock.region === CALVING_SHORE) drawForeshore(ctx, right, top, bottom, time);
  const wash = ctx.createLinearGradient(left, top, left, bottom);
  wash.addColorStop(0, clock.region.sky + '45');
  wash.addColorStop(1, clock.region.sky + '00');
  ctx.fillStyle = wash;
  ctx.fillRect(left, top, right - left, bottom - top);
  oval(ctx, -63, 53, SHELL_X + 198, SHELL_Y + 79, '#10192328');
  oval(ctx, -20, 34, SHELL_X + 132, SHELL_Y + 46, '#141a2449');
}

function drawForeshore(ctx, right, top, bottom, time) {
  const edge = Array.from({ length: 26 }, (_, i) => {
    const y = top + (bottom - top) * i / 25;
    return [1090 + Math.sin(y * 0.01) * 85 + Math.cos(y * 0.022) * 19, y];
  });
  for (const [shift, fill] of [[-70, '#a3c3a5'], [-41, '#d6cb9d'], [0, '#dcb888'], [78, '#dec398']]) {
    polygon(ctx, [...edge.map(([x, y]) => [x + shift, y]), [right + 380, bottom], [right + 380, top]], fill);
  }
  for (let i = 0; i < 3; i++) {
    const drift = Math.sin(time * 1.3 + i) * 12;
    line(ctx, edge.map(([x, y]) => [x - 64 - i * 29 + drift, y]), '#e1e9c897', i === 0 ? 3 : 1);
  }
}

function flipper(ctx, x, y, rotate, step) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotate + Math.sin(step) * 0.13);
  ctx.scale(1, 0.94 + Math.cos(step) * 0.06);
  ctx.beginPath();
  ctx.moveTo(-105, -36);
  ctx.bezierCurveTo(-129, 46, -112, 107, -61, 164);
  ctx.bezierCurveTo(-32, 195, 27, 194, 44, 167);
  ctx.bezierCurveTo(67, 133, 56, 77, 116, 3);
  ctx.closePath();
  ctx.fillStyle = '#655849';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#333c35';
  ctx.stroke();
  oval(ctx, -45, 86, 59, 46, '#867857');
  for (let k = 0; k < 5; k++) {
    const xx = -58 + k * 19;
    const yy = 145 + Math.sin(k * 0.8) * 20;
    oval(ctx, xx, yy, 15, 14, '#a49471', '#4b493c', 2.3);
    oval(ctx, xx, yy + 12, 8, 12, '#c8b389', '#5e5644', 2);
  }
  for (let k = 0; k < 14; k++) {
    const xx = -85 + hash(k, 18) * 108;
    const yy = 10 + hash(k, 9) * 115;
    oval(ctx, xx, yy, 5 + hash(k, 21) * 13, 4 + hash(k, 25) * 5, '#b0a47757', '#534d3c78', 1);
  }
  ctx.restore();
}

function titanHead(ctx, time) {
  const bob = Math.sin(time * 1.8) * 9;
  ctx.save();
  ctx.translate(810, -99 + bob);
  ctx.rotate(0.09 + Math.sin(time) * 0.025);
  ctx.beginPath();
  ctx.moveTo(-164, -97);
  ctx.bezierCurveTo(-33, -127, 32, -99, 130, -87);
  ctx.bezierCurveTo(210, -124, 310, -92, 334, -31);
  ctx.bezierCurveTo(374, 18, 345, 73, 288, 83);
  ctx.bezierCurveTo(217, 103, 146, 53, 105, 62);
  ctx.bezierCurveTo(57, 87, -52, 120, -121, 103);
  ctx.closePath();
  ctx.fillStyle = '#77856b';
  ctx.strokeStyle = '#364a3f';
  ctx.lineWidth = 8;
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 42; i++) {
    const x = hash(i, 51) * 360 - 44;
    const y = hash(i, 29) * 128 - 63;
    const rx = 7 + hash(i, 73) * 19;
    oval(ctx, x, y, rx, rx * 0.57, i % 3 ? '#8d9b73' : '#67745b', '#53634f', 1.25);
  }
  for (const y of [-61, 43]) {
    oval(ctx, 190, y, 35, 17, '#465043', '#313d34', 3);
    oval(ctx, 197, y - 2, 23, 11, '#edc677', '#aa724b', 2);
    oval(ctx, 204, y - 2, 6, 10, '#272b29');
    oval(ctx, 197, y - 6, 3, 3, '#fff6d4');
    line(ctx, [[156, y - 8], [172, y - 17], [207, y - 18], [222, y - 9]], '#abb182', 6);
  }
  oval(ctx, 312, -24, 13, 7, '#303e39', '#a0a57b', 2);
  oval(ctx, 325, 11, 13, 7, '#303e39', '#a0a57b', 2);
  line(ctx, [[226, 57], [258, 60], [297, 59], [333, 40], [345, 17]], '#414a3e', 5);
  polygon(ctx, [[268, 65], [280, 82], [290, 63]], '#e5cb96', '#554f42', 2);
  ctx.restore();
}

export function drawTitan(ctx, time) {
  const step = time * 1.9;
  const legs = [
    [-515, -SHELL_Y + 39, 2.85], [380, -SHELL_Y + 26, -2.64],
    [-500, SHELL_Y - 55, 0.36], [768, 146, -1.32],
  ];
  polygon(ctx, [[-780, -148], [-977, -126], [-1025, -24], [-963, 17], [-754, -31]], '#627469', '#35483e', 6);
  for (const [i, [x, y, turn]] of legs.entries()) flipper(ctx, x, y, turn, step + i * Math.PI);
  titanHead(ctx, time);
}

export function footfall(time) {
  const step = ((time * 0.39) % 1) * TAU;
  return Math.exp(-step * 2.8) * Math.sin(step * 15) * 3.8;
}
