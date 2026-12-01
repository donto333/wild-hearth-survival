import { box, line, oval } from '../render/ink.js';
import { REGIONS } from '../world/journey.mjs';
import { WOOD_FUEL } from '../survival/hearth.mjs';
import { POULTICE_HEAL } from '../survival/vitals.mjs';
import { RECIPE } from '../survival/recipes.mjs';
import { diamond, keycap, label, meter, panel, plaque, TONES } from './panels.js';
import { icon, weatherIcon } from './icons.js';

function vitality(ctx, kind, text, x, y, value, color) {
  icon(ctx, kind, x + 22, y + 10, 0.82);
  label(ctx, text, x + 38, y + 10, 17);
  label(ctx, value, x + 223, y + 10, 23, { align: 'right', weight: 700 });
  meter(ctx, x + 16, y + 21, 207, 14, value / 100, color);
}

export const CAMP_HEIGHT = 215;

export function drawCampStatus(ctx, game, x, y) {
  panel(ctx, x, y, 240, CAMP_HEIGHT);
  vitality(ctx, 'heart', 'HEALTH', x, y + 12, Math.ceil(game.player.health), '#e38677');
  vitality(ctx, 'food', 'HUNGER', x, y + 50, Math.floor(game.player.hunger), '#bcd486');
  const camp = game.world.hearth;
  if (camp) {
    const fuel = Math.ceil(camp.fuel);
    vitality(ctx, 'hearth', 'FUEL', x, y + 88, fuel, fuel < 28 ? '#e88f63' : '#f0be79');
  } else {
    icon(ctx, 'hearth', x + 22, y + 106, 0.82);
    label(ctx, 'No hearth yet', x + 38, y + 106, 17, { color: TONES.mild });
  }
  for (const [i, [item, name]] of Object.entries({ wood: 'WOOD', stone: 'STONE', food: 'CAPS', resin: 'RESIN' }).entries()) {
    const bx = x + 13 + i * 54;
    box(ctx, bx, y + 135, 50, 68, 6, '#222920', '#6e6048');
    icon(ctx, item, bx + 25, y + 151, 1.12);
    label(ctx, name, bx + 25, y + 172, 13, { align: 'center', color: TONES.gold });
    label(ctx, game.inventory[item], bx + 25, y + 190, 22, { align: 'center', weight: 750 });
  }
}

const SHORT_REGIONS = ['Fern', 'Siltwater', 'Reeds', 'Rime', 'Breaker', 'Shore'];

function timeLabel(seconds) {
  const whole = Math.ceil(seconds);
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
}

export function drawJourney(ctx, clock, x, y, w) {
  panel(ctx, x, y, w, 100);
  const phase = clock.night ? 'NIGHT' : clock.dusk ? 'DUSK' : 'DAY';
  const sky = clock.night ? '#222f40' : clock.dusk ? '#9c573e' : '#606039';
  oval(ctx, x + 44, y + 49, 32, 32, sky, TONES.gold, 2.5);
  ctx.save();
  ctx.translate(x + 44, y + 49);
  ctx.scale(1.85, 1.85);
  if (clock.night) {
    oval(ctx, -1, 0, 9, 9, '#fff0b9');
    oval(ctx, 3, -3, 7, 7, sky);
  } else weatherIcon(ctx, 'Clear', 0, clock.dusk ? 6 : 0);
  ctx.restore();
  label(ctx, phase + ' ' + clock.day + ' / 5', x + 86, y + 22, 22, { color: TONES.gold, weight: 800 });
  label(ctx, clock.region.name, x + w - 17, y + 22, 20, { align: 'right' });
  weatherIcon(ctx, clock.weather, x + 98, y + 49);
  label(ctx, timeLabel(clock.remaining), x + 117, y + 49, 20, { weight: 750 });
  const start = x + 112;
  const span = w - 151;
  const routeY = y + 70;
  line(ctx, [[start, routeY], [start + span, routeY]], '#766649', 4);
  line(ctx, [[start, routeY], [start + span * clock.progress, routeY]], '#d8b476', 3);
  for (let i = 0; i <= REGIONS.length; i++) {
    const px = start + span * i / REGIONS.length;
    diamond(ctx, px, routeY, i === REGIONS.length ? 6 : 4.5,
      i <= clock.completed ? '#efc888' : '#333b31', '#d5ab72');
    label(ctx, SHORT_REGIONS[i], px, y + 87, 15,
      { align: 'center', color: i === clock.index ? TONES.cream : TONES.mild });
  }
  const px = start + span * clock.progress;
  diamond(ctx, px, routeY, 8, '#f6d698', '#fff0bd');
}

const BELT_WIDTH = 1066;
const SPENDS = [
  ['interact', 'F', 'Feed fire +' + WOOD_FUEL + ' fuel · 1', 'hearth', 231],
  ['wall', 'C 2', 'Thorn wall · ' + RECIPE.wall.cost.wood, 'wall', 185],
  ['heal', 'H', 'Poultice · heal ' + POULTICE_HEAL + ' · 1', 'heart', 225],
  ['flare', 'Q', 'Flare · stun · 1', 'hearth', 175],
  ['barbed', 'C 7', 'Barbed spear · ' + RECIPE.barbed.cost.resin, 'barbed', 206],
];
const TOOLS = [
  ['eat', 'E', 'Eat', 'food', 82], ['roast', 'R', 'Roast', 'hearth', 102], ['craft', 'C', 'Craft', 'wall', 97],
];

export function beltLayout(w, h) {
  let x = (w - BELT_WIDTH) / 2 + 10;
  const row = (actions, y, size) => actions.map(([id, key, name, kind, width]) => {
    const entry = { id, key, name, kind, x, y, w: width, h: size };
    x += width + (id === 'wall' ? 12 : 6);
    return entry;
  });
  const spending = row(SPENDS, h - 97, 35);
  x = w - 437;
  return spending.concat(row(TOOLS, h - 48, 32));
}

export function beltPanel(w, h) {
  return { x: (w - BELT_WIDTH) / 2, y: h - 126, w: BELT_WIDTH, h: 70 };
}

export function drawBelt(ctx, ui, w, h, ready, hearth) {
  const belt = beltLayout(w, h);
  const { x, y, w: width, h: height } = beltPanel(w, h);
  panel(ctx, x, y, width, height, false);
  for (const [kind, caption, start] of [['wood', 'WOOD', x + 18], ['resin', 'RESIN', belt[2].x + 9]]) {
    icon(ctx, kind, start + 9, y + 15, 0.76);
    label(ctx, caption, start + 25, y + 15, 17, { color: TONES.gold, weight: 800 });
  }
  label(ctx, '+ ' + RECIPE.barbed.cost.wood + ' wood to upgrade', x + width - 12, y + 15, 17,
    { align: 'right', color: TONES.mild });
  for (const entry of belt) {
    const { id, key, name, kind, x, y, w, h } = entry;
    const active = id === 'craft' ? ui.crafting || Boolean(ui.placement) : ready(id);
    const keyWidth = key.length > 1 ? 38 : 24;
    plaque(ctx, x, y, w, h, active, !active);
    if (id === 'interact' && !hearth) {
      label(ctx, 'Build a hearth first', x + 12, y + h / 2, 17, { color: TONES.mild });
      continue;
    }
    keycap(ctx, key, x + 5, y + (h - 23) / 2, keyWidth, 17);
    icon(ctx, kind, x + keyWidth + 15, y + h / 2, 0.68);
    label(ctx, name, x + keyWidth + 26, y + h / 2, 17, { color: active ? TONES.cream : TONES.mild });
  }
}

