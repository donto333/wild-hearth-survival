import { box, line, oval, polygon } from '../render/ink.js';

function wood(ctx) {
  line(ctx, [[-7, 7], [7, -7]], '#93624e', 8);
  line(ctx, [[-7, 5], [6, -8]], '#dfb181', 4);
  oval(ctx, -7, 7, 4.5, 3.8, '#e9c496', '#795747', 1.2);
  oval(ctx, -7, 7, 2, 1.6, '#ad7858');
}

function stone(ctx) {
  polygon(ctx, [[-11, 5], [-8, -4], [-1, -9], [8, -7], [11, 3], [6, 8], [-5, 9]], '#a8bdc0', '#5f7471', 1.6);
  line(ctx, [[-7, -4], [-1, -7], [3, -5], [1, 0], [6, 6]], '#e4e2cc', 1.8);
}

function food(ctx) {
  line(ctx, [[0, 2], [0, 9]], '#e0dca8', 4);
  oval(ctx, 0, -2, 10, 5.9, '#a8c76f', '#596d49', 1.3);
  oval(ctx, -3, -3.4, 2, 1.6, '#f3e9ae');
  oval(ctx, 4, -2.3, 1.5, 1.5, '#f3e9ae');
}

function resin(ctx) {
  polygon(ctx, [[-9, 4], [-8, -4], [1, -11], [8, -5], [10, 4], [2, 10]], '#d48651', '#805646', 1.6);
  polygon(ctx, [[-6, -3], [0, -9], [6, -5], [2, 3]], '#fdd082');
  line(ctx, [[-3, 2], [1, 6], [6, 4]], '#ffe4a2', 1.5);
}

function hearth(ctx) {
  polygon(ctx, [[-9, 6], [-10, 0], [-2, -5], [1, -12], [3, -3], [9, 1], [8, 7], [3, 10], [-4, 10]],
    '#f4a162', '#904d43', 1.5);
  polygon(ctx, [[-4, 7], [-3, 2], [2, -3], [3, 3], [6, 6], [3, 9]], '#ffe1a0');
}

function blade(ctx, barbed = false) {
  line(ctx, [[-10, 9], [6, -6]], '#daad83', 3.5);
  polygon(ctx, [[2, -5], [10, -10], [7, -1], [5, 0]], barbed ? '#ffc886' : '#e4e5c6', '#88785f', 1.3);
  if (barbed) polygon(ctx, [[2, -3], [5, 4], [6, -3], [10, -4], [9, -8]], '#f3bd79', '#746251', 1.1);
}

function wall(ctx) {
  line(ctx, [[-10, 4], [10, 4]], '#a2755c', 4);
  for (const x of [-7, 0, 7]) polygon(ctx, [[x - 2.5, 8], [x - 2, -5], [x + 1, -9], [x + 3, -5], [x + 2.5, 8]],
    '#d1a778', '#80614d', 1.2);
}

function snare(ctx) {
  oval(ctx, 0, 4, 11, 5, '#8c765b', '#dbbd80', 1.6);
  for (const x of [-7, 0, 7]) polygon(ctx, [[x - 2.5, 5], [x + 1, -7], [x + 3, 5]], '#f1c98b', '#876d55', 1);
}

function lantern(ctx) {
  line(ctx, [[0, -7], [0, -11]], '#e3cc9a', 2);
  box(ctx, -6, -6, 12, 15, 3, '#ba92ca', '#e3cc9a', 1.6);
  line(ctx, [[0, -3], [0, 6]], '#ffdcf6', 2.6);
}

function canopy(ctx) {
  line(ctx, [[-8, 9], [-8, -3], [8, -3], [8, 9]], '#c3a17a', 2.5);
  polygon(ctx, [[-11, -2], [-7, -8], [6, -8], [11, -2]], '#9eaf77', '#d3bd84', 1.5);
}

function heart(ctx) {
  polygon(ctx, [[0, 9], [-10, 0], [-9, -6], [-4, -8], [0, -4], [4, -8],
    [10, -5], [10, 0]], '#e58974', '#a35953', 1.4);
}

const ART = { wood, stone, food, resin, hearth, knife: blade, spear: blade,
  barbed: ctx => blade(ctx, true), wall, snare, lantern, canopy, heart };

export function icon(ctx, kind, x, y, size = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ART[kind]?.(ctx);
  ctx.restore();
}

export function weatherIcon(ctx, kind, x, y) {
  if (kind === 'Clear') {
    oval(ctx, x, y, 6, 6, '#f3cf86');
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      line(ctx, [[x + 8 * Math.cos(angle), y + 8 * Math.sin(angle)], [x + 11 * Math.cos(angle), y + 11 * Math.sin(angle)]],
        '#edc880', 1.6);
    }
    return;
  }
  if (kind === 'Frost') {
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI / 3;
      line(ctx, [[x - 10 * Math.cos(a), y - 10 * Math.sin(a)], [x + 10 * Math.cos(a), y + 10 * Math.sin(a)]],
        '#cbe8eb', 2);
    }
    return;
  }
  oval(ctx, x, y - 3, 11, 6, '#bed1ce');
  oval(ctx, x - 2, y - 7, 6, 5, '#bed1ce');
  if (kind === 'Fog') {
    for (const dy of [4, 8]) line(ctx, [[x - 11, y + dy], [x + 9, y + dy]], '#d8debf', 1.5);
  } else {
    for (const dx of [-6, 0, 6]) line(ctx, [[x + dx, y + 3], [x + dx - 3, y + 9]], '#b4dfe6', 1.5);
    if (kind === 'Storm') polygon(ctx, [[x + 1, y - 3], [x - 4, y + 5], [x + 1, y + 4],
      [x - 1, y + 11], [x + 7, y + 2], [x + 2, y + 3]], '#f6ce80');
  }
}
