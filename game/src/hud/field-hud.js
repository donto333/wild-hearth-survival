import { aimedNode, focusedStructure, structurePrompt } from '../survival/actions.mjs';
import { placementAt, recipeAvailable } from '../survival/building.mjs';
import { nearLitHearth } from '../survival/hearth.mjs';
import { objectiveFor } from '../survival/objective.mjs';
import { RECIPE, RECIPES } from '../survival/recipes.mjs';
import { RESOURCE } from '../world/shell.mjs';
import { DAY_SECONDS, REGIONS } from '../world/journey.mjs';
import { CAMP_HEIGHT, drawBelt, beltLayout, beltPanel, drawCampStatus, drawJourney } from './camp-status.js';
import { craftHit, craftingLayout, drawCrafting } from './crafting.js';
import { drawForecast, forecastLayout } from './forecast.js';
import { label, panel, plaque, TONES, within } from './panels.js';
import { lettering, line, oval } from '../render/ink.js';
import { SPECIES } from '../creatures/bestiary.mjs';

const weatherCount = new Set(REGIONS.flatMap(({ day, night }) => [day, night])).size;
export const CONTENT_SUMMARY = `${Object.keys(SPECIES).length - 1} creature kinds + 1 boss · ${RECIPES.length} builds/crafts · ${weatherCount} weathers · ${REGIONS.length} regions`;

function muteRect(w, h) {
  return { x: w - 134, y: h - 49, w: 118, h: 33 };
}

function objectiveRect(w, h) {
  return { x: 16, y: h - 49, w: w - 461, h: 34 };
}

const GATHER = ['DAY: GATHER FAR,', 'BE HOME BY DUSK'];
const BUILD = ['BUILD THE ANSWER', 'TO TONIGHT'];
const BOSS = ['NIGHT 5:', 'THE BARNACLE MATRIARCH'];

function phaseBanner({ clock }, ui) {
  if (ui.headline) return ui.headline;
  if (clock.completed === REGIONS.length) return null;
  if (clock.night && clock.day === REGIONS.length && clock.time - DAY_SECONDS <= 7) return BOSS;
  if (clock.dusk && clock.remaining > 11) return BUILD;
  if (clock.dusk || clock.night && clock.time - DAY_SECONDS <= 6) {
    return ['NIGHT ' + clock.day + ' OF ' + REGIONS.length, 'SURVIVE TO THE CALVING SHORE', 23];
  }
  return clock.time < 5 ? GATHER : null;
}

function drawBanner(ctx, banner, w, cover) {
  const width = w - 670;
  const [title, detail, size = 36] = banner;
  const center = 268 + width / 2;
  panel(ctx, 268, 16, width, 86);
  const rows = cover ? [[title, 36, 39], [detail, 64, size], [CONTENT_SUMMARY, 87, 17]]
    : [[title, 40, 39], [detail, 77, size]];
  for (const [text, y, fontSize] of rows) {
    ctx.save();
    ctx.translate(center, y);
    ctx.font = `700 ${fontSize}px Georgia, serif`;
    ctx.scale(Math.min(1, (width - 34) / ctx.measureText(text).width), 1);
    lettering(ctx, text, 0, 2, fontSize, { color: '#161812', align: 'center' });
    lettering(ctx, text, 0, 0, fontSize, { color: '#ffdc99', align: 'center' });
    ctx.restore();
  }
}

export function hudRects(game, ui, w, h) {
  const banner = phaseBanner(game, ui);
  const rects = [
    { x: 16, y: 16, w: 240, h: CAMP_HEIGHT }, { x: 268, y: banner ? 112 : 16, w: w - 670, h: 100 },
    forecastLayout(w, game.forecasts[game.clock.index]), objectiveRect(w, h),
    beltPanel(w, h), muteRect(w, h), ...beltLayout(w, h).slice(5),
  ];
  if (banner) rects.push({ x: 268, y: 16, w: w - 670, h: 86 });
  if (ui.crafting) rects.push(craftingLayout(game, w, h));
  return rects;
}

export function hudHit(game, ui, w, h, point) {
  if (ui.crafting) {
    const hit = craftHit(game, w, h, point);
    if (hit) return hit;
  }
  const belt = beltLayout(w, h).find(rect => within(point, rect));
  if (belt?.id === 'interact' && !game.world.hearth) return {};
  if (belt) return RECIPE[belt.id] ? { recipe: belt.id } : { action: belt.id };
  if (within(point, muteRect(w, h))) return { action: 'mute' };
  if (hudRects(game, ui, w, h).some(rect => within(point, rect))) return {};
  return null;
}

function ready(game, action) {
  switch (action) {
    case 'interact': return game.inventory.wood > 0 && Boolean(focusedStructure(game, null)?.fuel <= 91);
    case 'eat': return game.inventory.food > 0 && !game.player.eatRest;
    case 'roast': return game.inventory.food > 0 && nearLitHearth(game) && !game.player.eatRest;
    case 'heal': return game.inventory.resin > 0 && game.player.health < 100 && !game.player.healRest;
    case 'flare': return game.inventory.resin > 0 && nearLitHearth(game) && !game.flareRest;
    default: return recipeAvailable(game, action);
  }
}

export function drawFieldHud(ctx, game, ui, w, h) {
  drawCampStatus(ctx, game, 16, 16);
  const banner = phaseBanner(game, ui);
  if (banner) drawBanner(ctx, banner, w, ui.cover);
  drawJourney(ctx, game.clock, 268, banner ? 112 : 16, w - 670);
  drawForecast(ctx, game, w);
  const { x, y, w: width, h: height } = objectiveRect(w, h);
  panel(ctx, x, y, width, height, false);
  label(ctx, 'NEXT', x + 16, y + 16, 17, { color: TONES.gold });
  const message = ui.placement
    ? 'Place ' + RECIPE[ui.placement].name.toLowerCase() + ' with a click. Esc cancels.'
    : objectiveFor(game);
  label(ctx, message, x + 78, y + 16, 17);
  drawBelt(ctx, ui, w, h, action => ready(game, action), game.world.hearth);
  const mute = muteRect(w, h);
  plaque(ctx, mute.x, mute.y, mute.w, mute.h, false);
  label(ctx, ui.muted ? 'M  Sound off' : 'M  Sound on', mute.x + 8, mute.y + 17, 17);
  if (ui.crafting) drawCrafting(ctx, game, ui, w, h);
}

export function worldPrompt(game, ui, aim) {
  if (!aim || ui.crafting || ui.capture) return null;
  const spot = ui.placement && placementAt(game, ui.placement, aim);
  const direct = !spot && focusedStructure(game, aim);
  const node = !spot && !direct && aimedNode(game, aim);
  const structure = direct;
  const target = spot || structure || node;
  const text = spot ? (spot.valid ? 'Click to place' : spot.reason)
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
