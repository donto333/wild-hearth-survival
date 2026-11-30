import { box, lettering, line, oval, palette, polygon } from './ink.js';
import { fieldPanel, label } from './hud.js';
import { drawFlame } from './structure-art.js';
import { readClock } from './day-cycle.mjs';

const controls = [
  ['WASD / ARROWS', 'Move through the forest'],
  ['MOUSE / CLICK', 'Aim and gather or fight in reach'],
  ['1–6 / E', 'Select a slot / eat berries'],
  ['C / CLICK', 'Craft gear / place selected structures'],
  ['ESC / M', 'Pause / toggle sound'],
];

function drawButton(ctx, x, y, text, width = 296) {
  box(ctx, x, y, width, 48, 4, '#e5bb73', '#614e35', 2);
  box(ctx, x + 4, y + 4, width - 8, 40, 2, null, '#aa824e');
  lettering(ctx, text, x + width / 2, y + 24, 19, { color: '#2d3327', align: 'center' });
}

function titleLayout(w, h) {
  const height = 538;
  return { x: Math.max(24, (w - 1080) / 2), y: (h - height) / 2, height };
}

function drawTitle(ctx, w, h) {
  const { x, y, height } = titleLayout(w, h);
  fieldPanel(ctx, x, y, 502, height);
  oval(ctx, x + 251, y + 66, 27, 27, '#403e2b', '#ad925f');
  ctx.save();
  ctx.translate(x + 251, y + 79);
  ctx.scale(0.82, 0.82);
  drawFlame(ctx, 0, 0, 1);
  ctx.restore();
  lettering(ctx, 'Wild Hearth', x + 251, y + 126, 61, { align: 'center', color: palette.cream });
  label(ctx, 'SURVIVE THREE NIGHTS IN THE WILDERNESS', x + 251, y + 173, 12, palette.gold, 'center');
  line(ctx, [[x + 29, y + 199], [x + 473, y + 199]], '#8d7953');
  polygon(ctx, [[x + 246, y + 199], [x + 251, y + 194], [x + 256, y + 199], [x + 251, y + 204]], '#d9b472');
  lettering(ctx, 'How to play', x + 34, y + 227, 22);
  controls.forEach(([keys, detail], index) => {
    label(ctx, keys, x + 35, y + 260 + index * 31, 13, palette.gold);
    label(ctx, detail, x + 184, y + 260 + index * 31, 14, palette.paper);
  });
  drawButton(ctx, x + 103, y + 430, 'Begin expedition');
  label(ctx, 'ENTER TO START', x + 251, y + 502, 11, palette.dim, 'center');
}

function modalLayout(w, h) {
  return { x: (w - 426) / 2, y: (h - 263) / 2 };
}

export function drawScreen(ctx, screen, game, w, h) {
  if (screen === 'playing') return;
  ctx.fillStyle = screen === 'title' ? '#151b1b21' : '#141a19a9';
  ctx.fillRect(0, 0, w, h);
  if (screen === 'title') {
    drawTitle(ctx, w, h);
    return;
  }
  const { x, y } = modalLayout(w, h);
  const survived = readClock(game.elapsed).completed;
  const content = {
    paused: ['Expedition paused', 'Your camp is waiting.', 'Resume expedition', 'ESC OR ENTER'],
    dead: ['Lost in the wild', `Days survived  ·  ${survived} / 3`, 'Try again', 'R OR ENTER'],
    victory: ['The third dawn', 'Days survived  ·  3 / 3', 'Start a new expedition', 'R OR ENTER'],
  }[screen];
  fieldPanel(ctx, x, y, 426, 263);
  lettering(ctx, content[0], x + 213, y + 59, 41, { align: 'center' });
  label(ctx, content[1], x + 213, y + 108, 17, palette.gold, 'center');
  drawButton(ctx, x + 65, y + 150, content[2]);
  label(ctx, content[3], x + 213, y + 221, 12, palette.dim, 'center');
}

export function screenButtonHit(screen, point, w, h) {
  const title = screen === 'title';
  const { x, y } = title ? titleLayout(w, h) : modalLayout(w, h);
  const left = x + (title ? 103 : 65);
  const top = y + (title ? 430 : 150);
  return point.x >= left && point.x <= left + 296 && point.y >= top && point.y <= top + 48;
}
