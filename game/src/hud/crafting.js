import { recipeAvailable } from '../survival/building.mjs';
import { costLabel, RECIPES } from '../survival/recipes.mjs';
import { forecastLayout } from './forecast.js';
import { icon } from './icons.js';
import { keycap, label, panel, plaque, TONES, within } from './panels.js';

const COUNTERS = {
  skitter: ['wall', 'snare'], ram: ['snare', 'spear'],
  moth: ['lantern', 'spear'], matriarch: ['snare', 'barbed'],
};

export function craftingLayout(game, w, h) {
  const top = forecastLayout(w, game.forecasts[game.clock.index]);
  const y = Math.max(222, top.y + top.h + 10);
  const stride = 55;
  const fullHeight = 39 + RECIPES.length * stride;
  const scale = Math.min(1, (h - 136 - y) / fullHeight);
  const x = w - 16 - 436 * scale;
  const rows = RECIPES.map((recipe, i) => ({
    recipe, x: x + 10 * scale, y: y + (36 + i * stride) * scale, w: 416 * scale, h: (stride - 4) * scale,
  }));
  return { x, y, w: 436 * scale, h: fullHeight * scale, scale, rows };
}

export function drawCrafting(ctx, game, ui, w, h) {
  const layout = craftingLayout(game, w, h);
  const { x, y, scale } = layout;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  panel(ctx, 0, 0, 436, layout.h / scale);
  label(ctx, 'CRAFTING', 16, 19, 20, { color: TONES.gold });
  keycap(ctx, 'Esc', 385, 8, 35);
  const forecast = game.forecasts[game.clock.index];
  const counters = new Set(forecast.groups.flatMap(group => COUNTERS[group.kind]));
  if (forecast.weather === 'Rain' || forecast.weather === 'Storm') counters.add('canopy');
  if (forecast.weather === 'Frost') counters.add('hearth');
  for (const [i, entry] of layout.rows.entries()) {
    const { recipe } = entry;
    const row = { x: 10, y: (entry.y - y) / scale, w: 416, h: 51 };
    const ready = recipeAvailable(game, recipe.id);
    const active = i === (ui.recipeIndex ?? 0);
    plaque(ctx, row.x, row.y, row.w, row.h, active, !ready);
    if (counters.has(recipe.id)) {
      plaque(ctx, 232, row.y + 4, 83, 19, true);
      label(ctx, 'TONIGHT', 273.5, row.y + 13, 16, { align: 'center', color: TONES.gold, weight: 800 });
    }
    icon(ctx, recipe.id, row.x + 48, row.y + 19, 1.28);
    label(ctx, recipe.name, row.x + 70, row.y + 12, 18, { weight: 750 });
    const { hearth } = game.world;
    const built = recipe.id === 'hearth' && hearth || recipe.id === 'canopy' && hearth?.canopy;
    const equipped = recipe.id === 'spear' && game.weapon !== 'knife' || recipe.id === 'barbed' && game.weapon === 'barbed';
    const status = built ? 'Built' : equipped ? 'Equipped' : ready ? 'Affordable' : 'Unavailable';
    label(ctx, status, row.x + row.w - 10, row.y + 12, 17,
      { align: 'right', color: ready ? TONES.green : built || equipped ? TONES.gold : TONES.error });
    label(ctx, costLabel(recipe.cost), row.x + 70, row.y + 28, 16, { color: TONES.gold });
    label(ctx, recipe.detail, row.x + 11, row.y + row.h - 8, 16, { color: TONES.mild });
    keycap(ctx, String(i + 1), row.x + 6, row.y + 5);
  }
  ctx.restore();
}

export function craftHit(game, w, h, point) {
  const layout = craftingLayout(game, w, h);
  if (!within(point, layout)) return null;
  if (within(point, { x: layout.x + 385 * layout.scale, y: layout.y + 8 * layout.scale,
    w: 35 * layout.scale, h: 26 * layout.scale })) return { action: 'craft' };
  const row = layout.rows.find(item => within(point, item));
  return { recipe: row?.recipe.id };
}
