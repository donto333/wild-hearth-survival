import { recipeAvailable } from '../survival/building.mjs';
import { costLabel, RECIPES } from '../survival/recipes.mjs';
import { forecastLayout } from './forecast.js';
import { icon } from './icons.js';
import { keycap, label, panel, plaque, TONES, within } from './panels.js';

export function craftingLayout(game, w) {
  const top = forecastLayout(w, game.forecasts[game.clock.index]);
  const x = w - 452;
  const y = top.y + top.h + 10;
  const stride = 55;
  const rows = RECIPES.map((recipe, i) => ({ recipe, x: x + 10, y: y + 36 + i * stride, w: 416, h: stride - 4 }));
  return { x, y, w: 436, h: 39 + RECIPES.length * stride, rows };
}

export function drawCrafting(ctx, game, w) {
  const { x, y, w: width, h, rows } = craftingLayout(game, w);
  panel(ctx, x, y, width, h);
  label(ctx, 'CRAFTING', x + 16, y + 19, 20, { color: TONES.gold });
  keycap(ctx, 'Esc', x + width - 51, y + 8, 35);
  for (const [i, row] of rows.entries()) {
    const { recipe } = row;
    const ready = recipeAvailable(game, recipe.id);
    plaque(ctx, row.x, row.y, row.w, row.h, false, !ready);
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
}

export function craftHit(game, w, point) {
  const layout = craftingLayout(game, w);
  if (!within(point, layout)) return null;
  const row = layout.rows.find(item => within(point, item));
  return { recipe: row?.recipe.id };
}
