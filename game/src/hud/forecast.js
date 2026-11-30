import { SIDES } from '../world/journey.mjs';
import { creatureIcon } from '../render/creature-art.js';
import { SPECIES } from '../creatures/bestiary.mjs';
import { line } from '../render/ink.js';
import { label, panel, TONES } from './panels.js';
import { weatherIcon } from './icons.js';

export function forecastLayout(w, forecast) {
  return { x: w - 390, y: 16, w: 374, h: 44 + 42 * forecast.groups.length };
}

function arrivalsLabel(forecast, group) {
  return group.sides.map(side => {
    const count = forecast.arrivals.filter(wave => wave.side === side && wave.kind === group.kind && wave.brood === group.brood)
      .reduce((sum, wave) => sum + wave.count, 0);
    return SIDES[side].name + ' ' + count;
  }).join('  ·  ');
}

export function drawForecast(ctx, game, w) {
  const forecast = game.forecasts[game.clock.index];
  const rect = forecastLayout(w, forecast);
  const { x, y, h } = rect;
  const right = x + rect.w - 16;
  panel(ctx, x, y, rect.w, h);
  label(ctx, 'TONIGHT', x + 17, y + 19, 17, { color: TONES.gold });
  weatherIcon(ctx, forecast.weather, right - 74, y + 18);
  label(ctx, forecast.weather, right, y + 17, 20, { align: 'right', weight: 750 });
  for (const [i, group] of forecast.groups.entries()) {
    const pos = y + 45 + i * 42;
    const info = SPECIES[group.kind];
    const name = group.brood ? 'Skitterlings · brood' : group.count === 1 ? info.name : info.plural;
    line(ctx, [[x + 12, pos - 7], [right + 3, pos - 7]], '#a88c5f63');
    creatureIcon(ctx, group.kind, x + 28, pos + 12, { skitter: 0.71, ram: 0.38, matriarch: 0.27, moth: 0.53 }[group.kind]);
    label(ctx, name, x + 52, pos + 3, 17, { color: info.color, weight: 750 });
    label(ctx, info.counter, x + 52, pos + 23, 17, { color: TONES.mild });
    label(ctx, arrivalsLabel(forecast, group), right, pos + 3, group.sides.length > 1 ? 17 : 22, { align: 'right' });
  }
}
