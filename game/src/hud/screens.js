import { box, lettering, line, oval } from '../render/ink.js';
import { icon } from './icons.js';
import { keycap, label, panel, plaque, section, TONES, within } from './panels.js';
import { CONTENT_SUMMARY } from './field-hud.js';

const LESSONS = [
  { kind: 'wood', title: 'Gather before dusk', lines: ['WASD or arrows to move.', 'Click trees, outcrops and caps.', 'Rim groves carry more.'] },
  { kind: 'hearth', title: 'Keep the light alive', lines: ['C opens camp crafting.', 'F feeds, relights and repairs.', 'R roasts caps at a lit hearth.'] },
  { kind: 'snare', title: 'Read tonight’s forecast', lines: ['Use the warning arrows to build.', 'Aim and click to fight.', 'Q flares. H heals. Both use resin.'] },
];

function lessonCards(ctx, x, y, width) {
  const gap = 12;
  const cardWidth = (width - gap * 2) / 3;
  for (const [i, lesson] of LESSONS.entries()) {
    const at = x + i * (cardWidth + gap);
    panel(ctx, at, y, cardWidth, 126, false);
    oval(ctx, at + 26, y + 25, 15, 15, '#292d24', '#9c8058', 1.3);
    icon(ctx, lesson.kind, at + 26, y + 25, 0.95);
    label(ctx, lesson.title, at + 48, y + 24, 17, { weight: 750 });
    line(ctx, [[at + 14, y + 47], [at + cardWidth - 14, y + 47]], '#8b72545c');
    for (const [row, text] of lesson.lines.entries()) {
      label(ctx, text, at + 15, y + 64 + row * 21, 15, { color: TONES.mild });
    }
  }
}

function button(ctx, rect, name) {
  plaque(ctx, rect.x, rect.y, rect.w, rect.h, true);
  label(ctx, name, rect.x + 16, rect.y + rect.h / 2, 19, { weight: 800 });
  keycap(ctx, 'Enter', rect.x + rect.w - 70, rect.y + rect.h / 2 - 12, 54);
}

function titleButton(w, h) {
  return { x: 57, y: Math.min(371, h * 0.46), w: 274, h: 53 };
}

function title(ctx, w, h) {
  const gradient = ctx.createLinearGradient(0, 0, w * 0.73, 0);
  gradient.addColorStop(0, '#181d20f0');
  gradient.addColorStop(0.49, '#231f24bb');
  gradient.addColorStop(1, '#231f2400');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  const bottom = ctx.createLinearGradient(0, h - 250, 0, h);
  bottom.addColorStop(0, '#24272400');
  bottom.addColorStop(1, '#171b1aef');
  ctx.fillStyle = bottom;
  ctx.fillRect(0, h - 250, w, 250);
  const top = Math.min(h * 0.16, 140);
  section(ctx, 'A FIVE-NIGHT SURVIVAL GAME', 61, top);
  lettering(ctx, 'MOSSBACK', 53, top + 69, 105, { color: '#f1d29a', outline: true, family: 'Georgia, serif' });
  lettering(ctx, 'Nights on the walking isle', 61, top + 134, 32, { color: '#f3e5c6' });
  line(ctx, [[61, top + 162], [393, top + 162]], '#c4a36e9c', 1.4);
  label(ctx, 'Make camp on the shell of a wandering titan.', 61, top + 189, 18, { color: TONES.cream });
  label(ctx, 'Survive five nights to reach the Calving Shore.', 61, top + 215, 18, { color: TONES.cream });
  button(ctx, titleButton(w, h), 'Begin crossing');
  label(ctx, CONTENT_SUMMARY, 61, titleButton(w, h).y + 78, 17, { color: TONES.gold });
  lessonCards(ctx, 54, h - 161, Math.min(w - 108, 1020));
}

function modalBounds(screen, w, h) {
  const width = screen === 'paused' ? 925 : 594;
  const height = screen === 'paused' ? 305 : 330;
  return { x: (w - width) / 2, y: (h - height) / 2, w: width, h: height };
}

function modalButton(rect) {
  return { x: rect.x + 32, y: rect.y + rect.h - 73, w: 268, h: 47 };
}

function pause(ctx, rect) {
  const { x, y, w } = rect;
  lettering(ctx, 'Crossing paused', x + 31, y + 43, 38, { color: TONES.gold });
  lessonCards(ctx, x + 29, y + 83, w - 58);
  button(ctx, modalButton(rect), 'Resume');
  label(ctx, 'E eats raw  ·  M toggles sound  ·  Esc resumes', x + w - 31, y + rect.h - 50, 15,
    { align: 'right', color: TONES.mild });
}

function results(ctx, screen, game, rect) {
  const { x, y, w } = rect;
  const won = screen === 'victory';
  section(ctx, won ? 'JOURNEY COMPLETE' : 'YOUR CROSSING ENDED', x + 32, y + 29);
  lettering(ctx, won ? 'Calving Shore' : 'Lost on Mossback', x + 30, y + 72, 46, { color: TONES.gold });
  label(ctx, won ? 'The titan has reached the shore.' : 'Cause of death  /  ' + game.damageCause,
    x + 32, y + 121, 19, { color: won ? TONES.green : TONES.error });
  const rows = [
    ['Nights survived', game.clock.completed + ' / 5'],
    ['Creatures defeated', game.stats.kills],
    ['Structures built', game.stats.built],
    ['Supplies gathered', game.stats.gathered],
  ];
  for (const [i, [name, value]] of rows.entries()) {
    const xx = x + 32 + (i % 2) * 266;
    const yy = y + 164 + Math.floor(i / 2) * 41;
    box(ctx, xx, yy - 14, 247, 31, 5, '#242b25', '#746349', 1);
    label(ctx, name, xx + 10, yy + 1, 15, { color: TONES.mild });
    label(ctx, value, xx + 235, yy + 1, 21, { align: 'right', weight: 750 });
  }
  button(ctx, modalButton(rect), 'Begin a new crossing');
  if (won && game.stats.boss) label(ctx, 'Matriarch defeated', x + w - 33, y + rect.h - 49, 16,
    { align: 'right', color: TONES.gold });
}

export function drawScreen(ctx, screen, game, w, h) {
  if (screen === 'title') {
    title(ctx, w, h);
    return;
  }
  if (screen === 'playing') return;
  ctx.fillStyle = '#131617a5';
  ctx.fillRect(0, 0, w, h);
  const rect = modalBounds(screen, w, h);
  panel(ctx, rect.x, rect.y, rect.w, rect.h);
  if (screen === 'paused') pause(ctx, rect);
  else results(ctx, screen, game, rect);
}

export function screenButtonHit(screen, point, w, h) {
  const rect = screen === 'title' ? titleButton(w, h) : modalButton(modalBounds(screen, w, h));
  return within(point, rect);
}
