import { box, line } from '../render/ink.js';
import { REGIONS } from '../world/journey.mjs';
import { ITEMS } from '../survival/recipes.mjs';
import { diamond, keycap, label, meter, panel, TONES } from './panels.js';
import { icon, weatherIcon } from './icons.js';

function vitality(ctx, kind, text, x, y, value, color) {
  icon(ctx, kind, x + 22, y + 10, 0.82);
  label(ctx, text, x + 38, y + 10, 17);
  label(ctx, value, x + 223, y + 10, 23, { align: 'right', weight: 700 });
  meter(ctx, x + 16, y + 23, 207, 9, value / 100, color);
}

export function drawCampStatus(ctx, game, x, y) {
  panel(ctx, x, y, 240, 208);
  vitality(ctx, 'heart', 'Health', x, y + 12, Math.ceil(game.player.health), '#d67d6c');
  vitality(ctx, 'food', 'Hunger', x, y + 46, Math.floor(game.player.hunger), '#b8ca7e');
  const camp = game.world.hearth;
  const fuel = Math.ceil(camp?.fuel ?? 0);
  if (fuel) vitality(ctx, 'hearth', 'Fuel', x, y + 80, fuel, fuel < 28 ? '#e88f63' : '#f0be79');
  else {
    icon(ctx, 'hearth', x + 22, y + 94, 0.82);
    label(ctx, camp ? 'Hearth out' : 'No hearth yet', x + 38, y + 94, 17, { color: TONES.mild });
  }
  label(ctx, 'INVENTORY', x + 16, y + 128, 17, { color: TONES.gold });
  for (const [i, item] of Object.keys(ITEMS).entries()) {
    const bx = x + 13 + i * 54;
    box(ctx, bx, y + 143, 50, 54, 6, '#222920', '#6e6048');
    icon(ctx, item, bx + 25, y + 158, 1.12);
    label(ctx, game.inventory[item], bx + 25, y + 183, 22, { align: 'center', weight: 750 });
  }
}

const SHORT_REGIONS = ['Fern', 'Siltwater', 'Reeds', 'Rime', 'Breaker', 'Shore'];

function timeLabel(seconds) {
  const whole = Math.ceil(seconds);
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
}

export function drawJourney(ctx, clock, x, y, w) {
  panel(ctx, x, y, w, 123);
  label(ctx, 'MOSSBACK', x + 17, y + 18, 20, { family: 'Georgia, serif', color: TONES.gold });
  label(ctx, clock.region.name, x + 17, y + 43, 22, { weight: 750 });
  const phase = clock.night ? 'Night' : clock.dusk ? 'Dusk' : 'Day';
  label(ctx, phase + ' ' + clock.day + '  /  5', x + w - 18, y + 18, 17, { align: 'right', color: TONES.mild });
  weatherIcon(ctx, clock.weather, x + w - 80, y + 44);
  label(ctx, timeLabel(clock.remaining), x + w - 17, y + 44, 22, { align: 'right', weight: 750 });
  const start = x + 37;
  const span = w - 79;
  const routeY = y + 77;
  line(ctx, [[start, routeY], [start + span, routeY]], '#766649', 4);
  line(ctx, [[start, routeY], [start + span * clock.progress, routeY]], '#d8b476', 3);
  for (let i = 0; i <= REGIONS.length; i++) {
    const px = start + span * i / REGIONS.length;
    diamond(ctx, px, routeY, i === REGIONS.length ? 6 : 4.5,
      i <= clock.completed ? '#efc888' : '#333b31', '#d5ab72');
    label(ctx, SHORT_REGIONS[i], px, y + 103, 17,
      { align: 'center', color: i === clock.index ? TONES.cream : TONES.mild });
  }
  const px = start + span * clock.progress;
  diamond(ctx, px, routeY, 8, '#f6d698', '#fff0bd');
}

const ACTIONS = [
  { id: 'interact', key: 'F', name: 'Interact', kind: 'hearth' },
  { id: 'eat', key: 'E', name: 'Eat raw', kind: 'food' },
  { id: 'roast', key: 'R', name: 'Roast', kind: 'hearth' },
  { id: 'heal', key: 'H', name: 'Poultice', kind: 'heart' },
  { id: 'flare', key: 'Q', name: 'Flare', kind: 'resin' },
  { id: 'craft', key: 'C', name: 'Craft', kind: 'wall' },
];

export function beltLayout(w, h) {
  const width = 125;
  const gap = 6;
  const x = (w - ACTIONS.length * (width + gap) + gap) / 2;
  return ACTIONS.map((action, i) => ({ ...action, x: x + i * (width + gap), y: h - 65, w: width, h: 40 }));
}

export function beltPanel(w, h) {
  return { x: beltLayout(w, h)[0].x - 9, y: h - 101, w: 798, h: 84 };
}

export function drawBelt(ctx, ui, w, h, ready) {
  const belt = beltLayout(w, h);
  const { x, y, w: width, h: height } = beltPanel(w, h);
  panel(ctx, x, y, width, height, false);
  label(ctx, 'RESIN   Poultice / Flare / Barbed spear', x + width / 2, y + 16, 17,
    { align: 'center', color: TONES.gold });
  for (const entry of belt) {
    const active = entry.id === 'craft' ? ui.crafting || Boolean(ui.placement) : ready(entry.id);
    box(ctx, entry.x, entry.y, entry.w, entry.h, 6, active ? '#4d4433' : '#32372e', active ? '#aa8758' : '#655b46');
    keycap(ctx, entry.key, entry.x + 7, entry.y + 8, 24, 17);
    icon(ctx, entry.kind, entry.x + 43, entry.y + 20, 0.67);
    label(ctx, entry.name, entry.x + 54, entry.y + 20, 17, { color: active ? TONES.cream : TONES.mild });
  }
}

