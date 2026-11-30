import { readClock, NIGHT_START } from './day-cycle.mjs';
import { canCraft, ITEMS, RECIPES, SLOTS } from './inventory.mjs';
import { box, lettering, line, oval, palette, polygon } from './ink.js';
import { drawItem } from './item-icons.js';
import { TAU } from './math.mjs';

const sans = 'Trebuchet MS, sans-serif';
const panel = '#232b22f5';
const edge = '#9a8558';
const faint = '#6c6346';

export function label(ctx, value, x, y, size, color = palette.dim, align = 'left') {
  lettering(ctx, value, x, y, size, { family: sans, color, align });
}

export function fieldPanel(ctx, x, y, w, h) {
  box(ctx, x + 3, y + 6, w, h, 8, '#171f1b65');
  box(ctx, x, y, w, h, 7, panel, '#252a20', 4);
  box(ctx, x + 3, y + 3, w - 6, h - 6, 5, null, edge);
  for (const [dx, dy] of [[8, 8], [w - 8, 8], [8, h - 8], [w - 8, h - 8]]) {
    oval(ctx, x + dx, y + dy, 1.55, 1.55, '#b99c65');
  }
}

function drawVitals(ctx, player) {
  fieldPanel(ctx, 28, 27, 245, 133);
  lettering(ctx, 'Wild Hearth', 46, 49, 25);
  line(ctx, [[46, 64], [254, 64]], faint);
  const rows = [
    ['HEALTH', player.health, 83, '#bb6456', '#e79476'],
    ['HUNGER', player.hunger, 118, '#b19150', '#e2ba6c'],
  ];
  for (const [name, amount, y, color, light] of rows) {
    label(ctx, name, 46, y - 2, 12);
    label(ctx, String(Math.ceil(amount)), 254, y - 2, 13, palette.cream, 'right');
    box(ctx, 46, y + 7, 208, 12, 4, '#141d18', '#786b4b');
    if (amount === 0) continue;
    box(ctx, 48, y + 9, 204 * amount / 100, 8, 2.5, color);
    line(ctx, [[49, y + 10], [49 + 201 * amount / 100, y + 10]], light);
  }
}

function drawDial(ctx, elapsed, w) {
  const clock = readClock(elapsed);
  const x = w - 85;
  const y = 82;
  fieldPanel(ctx, w - 143, 27, 115, 152);
  oval(ctx, x, y, 40, 40, '#374031', edge, 1.5);
  const start = -Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, 34, start + TAU * NIGHT_START, start + TAU);
  ctx.closePath();
  ctx.fillStyle = '#4b5664';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, 34, start, start + TAU * NIGHT_START);
  ctx.closePath();
  ctx.fillStyle = '#a17d48';
  ctx.fill();
  for (let tick = 0; tick < 12; tick++) {
    const a = start + tick * TAU / 12;
    line(ctx, [[x + Math.cos(a) * 29, y + Math.sin(a) * 29],
      [x + Math.cos(a) * 33, y + Math.sin(a) * 33]], '#e1c282', tick % 3 ? 1 : 2);
  }
  const angle = start + clock.phase * TAU;
  line(ctx, [[x, y], [x + Math.cos(angle) * 30, y + Math.sin(angle) * 30]], palette.cream, 2.5);
  oval(ctx, x, y, 4, 4, palette.gold, '#594637', 1.5);
  lettering(ctx, `Day ${clock.day} / 3`, x, 135, 17, { align: 'center' });
  label(ctx, clock.period.toUpperCase(), x, 155, 11, palette.gold, 'center');
}

export function hotbarPosition(w, h) {
  return { x: (w - 444) / 2, y: h - 100 };
}

function drawHotbar(ctx, game, ui, w, h) {
  const { x, y } = hotbarPosition(w, h);
  const selected = SLOTS[game.selected];
  const hints = {
    campfire: 'Click ground to place', wall: 'Click ground to place',
    spear: 'Click within reach to attack', berries: 'E or click to eat',
  };
  if (game.inventory[selected] && hints[selected]) {
    const hint = hints[selected];
    box(ctx, w / 2 - 111, y - 36, 222, 25, 4, '#252e25e8', faint);
    label(ctx, hint, w / 2, y - 23, 13, palette.cream, 'center');
  }
  fieldPanel(ctx, x, y, 444, 72);
  for (const [index, item] of SLOTS.entries()) {
    const sx = x + 8 + index * 72;
    const active = index === game.selected;
    box(ctx, sx, y + 8, 68, 56, 4, active ? '#645639' : '#32392b', active ? '#f0c573' : faint, active ? 2 : 1);
    label(ctx, String(index + 1), sx + 7, y + 19, 12, active ? palette.cream : palette.dim);
    ctx.save();
    ctx.globalAlpha = game.inventory[item] ? 1 : 0.4;
    drawItem(ctx, item, sx + 33, y + 35, 1.13);
    ctx.restore();
    label(ctx, String(game.inventory[item]), sx + 61, y + 52, 14, palette.cream, 'right');
  }
  label(ctx, 'C  CRAFT', 30, h - 39, 15, palette.cream);
  label(ctx, ui.muted ? 'M  SOUND OFF' : 'M  SOUND ON', w - 29, h - 39, 13, palette.cream, 'right');
}

export function craftPosition(w, h) {
  return { x: w - 374, y: Math.min(195, Math.max(188, (h - 367) / 2)) };
}

function drawCrafting(ctx, game, w, h) {
  const { x, y } = craftPosition(w, h);
  fieldPanel(ctx, x, y, 346, 343);
  lettering(ctx, 'Crafting', x + 19, y + 30, 30);
  label(ctx, 'C  CLOSE', x + 324, y + 30, 12, palette.gold, 'right');
  line(ctx, [[x + 19, y + 52], [x + 327, y + 52]], edge);
  for (const [index, recipe] of RECIPES.entries()) {
    const ry = y + 64 + index * 87;
    const ready = canCraft(game.inventory, recipe);
    box(ctx, x + 13, ry, 320, 79, 4, ready ? '#414332' : '#2d3529', ready ? '#a88d56' : faint);
    box(ctx, x + 22, ry + 13, 49, 49, 4, '#262e25', faint);
    drawItem(ctx, recipe.item, x + 46, ry + 38, 1.13);
    lettering(ctx, ITEMS[recipe.item], x + 81, ry + 18, 20);
    label(ctx, recipe.detail, x + 81, ry + 38, 12);
    const cost = Object.entries(recipe.cost).map(([item, amount]) => `${amount} ${ITEMS[item].toLowerCase()}`).join('  ·  ');
    label(ctx, cost, x + 81, ry + 61, 13, ready ? palette.gold : palette.dim);
    label(ctx, ready ? 'MAKE' : 'SHORT', x + 320, ry + 61, 11, ready ? palette.cream : palette.dim, 'right');
  }
}

export function drawHud(ctx, game, ui, w, h) {
  drawVitals(ctx, game.player);
  drawDial(ctx, game.elapsed, w);
  drawHotbar(ctx, game, ui, w, h);
  if (ui.crafting) drawCrafting(ctx, game, w, h);
}

export function hudAction(point, ui, w, h, game) {
  const inside = (x, y, width, height) => point.x >= x && point.x < x + width &&
    point.y >= y && point.y < y + height;
  if (ui.crafting) {
    const { x, y } = craftPosition(w, h);
    if (inside(x - 2, y - 2, 353, 352)) {
      if (inside(x + 258, y + 13, 72, 31)) return { toggleCraft: true };
      for (const [index, recipe] of RECIPES.entries()) {
        if (inside(x + 13, y + 64 + index * 87, 320, 79)) return { recipe: recipe.item };
      }
      return {};
    }
  }
  const { x, y } = hotbarPosition(w, h);
  if (inside(x - 2, y - 2, 451, 81)) {
    for (const [slot] of SLOTS.entries()) {
      if (inside(x + 8 + slot * 72, y + 8, 68, 56)) return { slot };
    }
    return {};
  }
  if (inside(22, h - 55, 104, 32)) return { toggleCraft: true };
  if (inside(w - 148, h - 55, 127, 32)) return { toggleMute: true };
  const selected = SLOTS[game.selected];
  if (game.inventory[selected] && game.selected >= 2 && inside(w / 2 - 111, y - 36, 222, 25)) return {};
  if (inside(26, 25, 252, 142) || inside(w - 145, 25, 122, 161)) return {};
  return null;
}

export function drawAim(ctx, aim, target, placement, elapsed) {
  if (placement) {
    const color = placement.valid ? '#fff0b2' : '#f1a38b';
    oval(ctx, placement.x, placement.y, placement.kind === 'wall' ? 31 : 23, 11, '#2b322972', color, 2);
    const x = placement.x;
    const y = placement.y - 15 - Math.sin(elapsed * 6) * 3;
    polygon(ctx, [[x, y - 8], [x + 5, y - 3], [x, y + 2], [x - 5, y - 3]], color);
  } else if (target) {
    oval(ctx, target.x, target.y + 1, 25, 11, null, palette.gold, 2);
  } else {
    oval(ctx, aim.x, aim.y, 3, 3, null, '#fff5c6ac', 1.5);
  }
}
