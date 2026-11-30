import { aimedNode, focusedStructure, structurePrompt } from '../survival/actions.mjs';
import { placementAt } from '../survival/building.mjs';
import { nearLitHearth } from '../survival/hearth.mjs';
import { objectiveFor } from '../survival/objective.mjs';
import { RECIPE } from '../survival/recipes.mjs';
import { RESOURCE } from '../world/shell.mjs';
import { drawBelt, beltLayout, beltPanel, drawCampStatus, drawJourney } from './camp-status.js';
import { craftHit, craftingLayout, drawCrafting } from './crafting.js';
import { drawForecast, forecastLayout } from './forecast.js';
import { label, panel, plaque, TONES, within } from './panels.js';
import { line, oval } from '../render/ink.js';

function muteRect(w, h) {
  return { x: w - 134, y: h - 52, w: 118, h: 35 };
}

function objectiveRect(w, h) {
  return { x: (w - 790) / 2, y: h - 142, w: 790, h: 34 };
}

export function hudRects(game, ui, w, h) {
  const rects = [
    { x: 16, y: 16, w: 240, h: 208 }, { x: 268, y: 16, w: w - 670, h: 123 },
    forecastLayout(w, game.forecasts[game.clock.index]), objectiveRect(w, h),
    beltPanel(w, h), muteRect(w, h),
  ];
  if (ui.crafting) rects.push(craftingLayout(game, w));
  return rects;
}

export function hudHit(game, ui, w, h, point) {
  if (ui.crafting) {
    const hit = craftHit(game, w, point);
    if (hit) return hit;
  }
  const belt = beltLayout(w, h).find(rect => within(point, rect));
  if (belt) return { action: belt.id };
  if (within(point, muteRect(w, h))) return { action: 'mute' };
  if (hudRects(game, ui, w, h).some(rect => within(point, rect))) return {};
  return null;
}

function ready(game, action) {
  switch (action) {
    case 'interact': return Boolean(focusedStructure(game, null));
    case 'eat': return game.inventory.food > 0 && !game.player.eatRest;
    case 'roast': return game.inventory.food > 0 && nearLitHearth(game) && !game.player.eatRest;
    case 'heal': return game.inventory.resin > 0 && game.player.health < 100 && !game.player.healRest;
    case 'flare': return game.inventory.resin > 0 && nearLitHearth(game) && !game.flareRest;
    default: return false;
  }
}

export function drawFieldHud(ctx, game, ui, w, h) {
  drawCampStatus(ctx, game, 16, 16);
  drawJourney(ctx, game.clock, 268, 16, w - 670);
  drawForecast(ctx, game, w);
  const { x, y, w: width, h: height } = objectiveRect(w, h);
  panel(ctx, x, y, width, height, false);
  label(ctx, 'NEXT', x + 16, y + 16, 17, { color: TONES.gold });
  const message = ui.placement
    ? 'Place ' + RECIPE[ui.placement].name.toLowerCase() + ' with a click. Esc cancels.'
    : objectiveFor(game);
  label(ctx, message, x + 78, y + 16, 17);
  drawBelt(ctx, ui, w, h, action => ready(game, action));
  const mute = muteRect(w, h);
  plaque(ctx, mute.x, mute.y, mute.w, mute.h, false);
  label(ctx, ui.muted ? 'M  Sound off' : 'M  Sound on', mute.x + 8, mute.y + 17, 17);
  if (ui.crafting) drawCrafting(ctx, game, w);
}

export function worldPrompt(game, ui, aim) {
  if (!aim || ui.crafting || ui.capture) return null;
  const spot = ui.placement && placementAt(game, ui.placement, aim);
  const direct = !spot && focusedStructure(game, aim);
  const node = !spot && !direct && aimedNode(game, aim);
  const structure = direct || (!spot && !node && focusedStructure(game, null));
  const target = spot || structure || node;
  const text = spot ? (spot.valid ? 'Click to place' : 'Cannot place here')
    : structure ? structurePrompt(game, structure)
      : node ? 'Click  ' + RESOURCE[node.kind].name + '  /  ' + node.stock + ' left' : '';
  return { target, text, spot, color: spot && !spot.valid ? TONES.error : TONES.cream };
}

export function drawReticle(ctx, p, prompt, w, h) {
  if (!prompt || !p || p.x < 8 || p.y < 8 || p.x > w - 8 || p.y > h - 8) return;
  const color = prompt.spot ? (prompt.spot.valid ? '#ddffc6' : '#f8a689') : '#fce8ae';
  oval(ctx, p.x, p.y, 7, 7, null, color, 1.4);
  line(ctx, [[p.x - 11, p.y], [p.x - 5, p.y]], color, 1.5);
  line(ctx, [[p.x + 5, p.y], [p.x + 11, p.y]], color, 1.5);
  oval(ctx, p.x, p.y, 1.4, 1.4, color);
}
