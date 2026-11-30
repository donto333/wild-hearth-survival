import { hash, TAU } from '../core/math.mjs';
import { reedwoodScale } from '../world/shell.mjs';
import { rect, union } from './geometry.js';
import { line, oval, polygon } from './ink.js';

function reedwood(ctx, alive, rich, time, title, shape) {
  const sway = Math.sin(time * 1.8 + (rich ? 3 : 0) + shape * 6) * 2;
  oval(ctx, 3, 1, rich ? 35 : 29, 8, '#273f36a0');
  if (!alive) {
    polygon(ctx, [[-10, 1], [-8, -14], [8, -14], [12, 1], [2, 5]], '#765b43', '#3b4437');
    oval(ctx, 0, -13, 8, 4, '#c7a477', '#694e39', 1.5);
    return;
  }
  ctx.scale((rich ? 1.23 : 1) * (shape > 0.48 ? -1 : 1), rich ? 1.17 : 1);
  const foliage = title ? ['#afbb73', '#708852']
    : shape > 0.66 ? ['#b7b77a', '#748b52'] : shape > 0.33 ? ['#a7ba75', '#5a8258'] : ['#c7b875', '#868958'];
  for (let i = 0; i < 5; i++) {
    const tip = (i - 2) * 13 + sway;
    const height = 49 + hash(i, 11) * 32 - shape * hash(i, 29) * 16;
    line(ctx, [[(i - 2) * 3, 2], [tip * 0.54, -height * 0.6], [tip, -height]], '#384635', 8);
    line(ctx, [[(i - 2) * 3 - 1, 1], [tip * 0.54 - 1, -height * 0.6], [tip - 1, -height]], '#c2a773', 4);
    const leaf = i % 2 ? 1 : -1;
    for (let n = 0; n < 3; n++) {
      const yy = -height + n * 10 + 2;
      const xx = tip - (tip * n * 0.082);
      polygon(ctx, [[xx, yy + 5], [xx + leaf * (12 + n * 3), yy - 8], [xx + leaf * (24 + n * 2), yy - 7],
        [xx + leaf * 13, yy + 3]], foliage[n % 2], '#465b40', 1);
    }
  }
  line(ctx, [[-12, -10], [-5, -5], [8, -6], [13, -12]], '#c9935b', 4);
}

function shellstone(ctx, alive, rich) {
  oval(ctx, 0, 2, rich ? 34 : 27, 9, '#293b365e');
  if (rich) ctx.scale(1.22, 1.16);
  const top = alive ? -29 : -10;
  polygon(ctx, [[-26, 0], [-19, top * 0.65], [-4, top], [12, top + 4], [26, -8], [18, 3], [-5, 7]],
    alive ? '#8b9a93' : '#65716a', '#414e45', 2.6);
  polygon(ctx, [[-19, top * 0.65], [-5, top + 2], [11, top + 6], [16, -8], [-2, -9], [-11, -5]], '#cad3ba');
  line(ctx, [[-5, top + 5], [1, -14], [-3, -10], [4, 1], [2, 4]], '#536864', 2.6);
  line(ctx, [[4, -9], [13, -10], [21, -7]], '#f2d890a0', 2);
}

function glowcaps(ctx, alive, rich, time, title) {
  oval(ctx, 0, 2, rich ? 31 : 26, 9, '#313e35a2');
  if (alive) {
    const radius = title ? 44 : 37;
    const halo = ctx.createRadialGradient(0, -12, 1, 0, -12, radius);
    halo.addColorStop(0, title ? '#d5e77458' : '#d5e77430');
    halo.addColorStop(1, '#d5e77400');
    oval(ctx, 0, -12, radius, radius, halo);
  }
  const count = alive ? (rich ? 6 : 4) : 3;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * (rich ? 10 : 12);
    const y = alive ? -9 - hash(i, 4) * 19 : -4;
    line(ctx, [[x + 2, 3], [x, y]], alive ? '#eadfb0' : '#9a976e', alive ? 4 : 3);
    if (!alive) continue;
    oval(ctx, x, y, i % 2 ? 12 : 9, 6.5, i % 2 ? '#accb63' : '#69aa78', '#435a42', 1.5);
    oval(ctx, x + 2, y + 2, 8, 2, '#dae899');
    oval(ctx, x - 3, y - 2, 2.1 + Math.sin(time * 2 + i) * 0.7, 1.6, '#fbf1c1');
  }
}

function amber(ctx, alive, rich, time) {
  oval(ctx, 3, 2, rich ? 30 : 25, 8, '#293a35a0');
  polygon(ctx, [[-23, 0], [-17, -14], [-4, -19], [18, -14], [23, -1], [8, 7], [-12, 6]], '#6a7163', '#3f4c44', 2);
  line(ctx, [[-17, -1], [-9, -11], [-7, -1], [2, -6], [13, -9], [18, 1]], alive ? '#f1a454' : '#ca8a51', 3);
  if (!alive) return;
  const glow = ctx.createRadialGradient(0, -20, 2, 0, -20, 39);
  glow.addColorStop(0, '#ff9a3c8a');
  glow.addColorStop(1, '#ff802400');
  oval(ctx, 0, -20, 39, 39, glow);
  for (const [x, top, lean] of rich ? [[-15, -33, -8], [0, -48, 3], [14, -34, 8], [-11, -23, -5], [9, -21, 4]]
    : [[-8, -23, -5], [6, -31, 5]]) {
    const tip = x + lean;
    polygon(ctx, [[x - 7, 0], [tip - 7, top + 9], [tip, top], [tip + 7, top + 8], [x + 7, -2]],
      '#e36225', '#833b25', 2);
    polygon(ctx, [[x - 5, -2], [tip - 6, top + 9], [tip, top + 1], [tip + 2, top + 10], [x + 2, -3]], '#ffae39');
    line(ctx, [[tip - 5, top + 10], [tip, top + 2], [tip + 5, top + 8]], '#fff0a5', 1.9);
    oval(ctx, tip - 2, top + 11, 1.6, 1.6, Math.sin(time * 3 + x) > 0 ? '#fff8bf' : '#ffcc63');
  }
}

function resourceShake(node) {
  return node.flash ? Math.sin(node.flash * 96) * node.flash * 19 : 0;
}

export function resourceBounds(node, highlight, title) {
  let box;
  if (node.kind === 'reedwood') {
    const scale = title ? 1 : reedwoodScale(node);
    const rich = node.rich && node.stock;
    const width = node.stock ? (rich ? 69 : 55) : node.rich ? 39 : 34;
    const height = node.stock ? (rich ? 107 : 91) : 18;
    box = rect(-width * scale, -height * scale, width * 2 * scale, (height + 11) * scale);
  } else if (node.kind === 'shellstone') {
    box = node.rich ? rect(-35, -38, 70, 50) : rect(-28, -31, 56, 43);
  } else if (node.kind === 'glowcap') {
    box = title ? rect(-44, -56, 88, 88) : rect(-39, -49, 78, 61);
  } else {
    box = rect(-31, node.rich ? -50 : -35, 63, node.rich ? 61 : 46);
  }
  if (highlight) box = union(box, rect(-30, -12, 60, 24));
  if (node.flash) box = union(box, rect(-30, -45, 60, 60));
  box.x += resourceShake(node);
  return box;
}

const ART = { reedwood, shellstone, glowcap: glowcaps, amber };

export function drawResource(ctx, node, time, highlight, title = false) {
  ctx.save();
  ctx.translate(node.x + resourceShake(node), node.y);
  if (highlight) {
    ctx.setLineDash([4, 4]);
    oval(ctx, 0, 0, 29, 11, '#f5d78d25', '#ffecac', 2);
    ctx.setLineDash([]);
  }
  ctx.save();
  if (node.kind === 'reedwood' && !title) {
    const size = reedwoodScale(node);
    ctx.scale(size, size);
  }
  ART[node.kind](ctx, node.stock > 0, node.rich, time, title, title ? 0 : hash(node.x, node.y, 83));
  ctx.restore();
  if (node.rich && node.stock && node.kind !== 'reedwood') {
    const angle = time * 1.4 + node.x;
    oval(ctx, Math.cos(angle) * 19, -24 + Math.sin(angle) * 11, 2, 2, '#fff0bc');
  }
  if (node.flash && node.kind !== 'amber') {
    ctx.globalAlpha *= node.flash * 1.8;
    ctx.beginPath();
    ctx.arc(0, -15, 20 + (0.22 - node.flash) * 38, 0, TAU);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff5ce';
    ctx.stroke();
  }
  ctx.restore();
}
