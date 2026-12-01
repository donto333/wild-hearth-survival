import { clamp, distance } from '../core/math.mjs';
import { emit } from '../core/events.mjs';

export const MAX_FUEL = 100;
export const WOOD_FUEL = 31;
export const HEARTH_REACH = 82;
export const FLARE_RADIUS = 390;

export function flarePower(game) {
  return clamp(game.flare / 0.55, 0, 1);
}

export function lightRadius(game) {
  const hearth = game.world.hearth;
  if (!hearth?.fuel) return 0;
  return 71 + Math.sqrt(hearth.fuel / MAX_FUEL) * 163 + flarePower(game) * 140;
}

export function nearLitHearth(game, actor = game.player, reach = HEARTH_REACH) {
  const hearth = game.world.hearth;
  return Boolean(hearth?.fuel && distance(hearth, actor) <= reach);
}

export function updateHearth(game, dt, clock) {
  const hearth = game.world.hearth;
  game.flare = Math.max(0, game.flare - dt);
  game.flareRest = Math.max(0, game.flareRest - dt);
  if (!hearth?.fuel) return;
  const rain = clock.weather === 'Rain' || clock.weather === 'Storm';
  const gusts = clock.weather === 'Storm' ? 0.35 + Math.sin(clock.time * 2) * 0.31 : 0;
  const rate = (clock.night ? 1.12 : 0.31) + gusts + (rain && !hearth.canopy ? (clock.weather === 'Storm' ? 3.1 : 2.25) : 0);
  hearth.fuel = Math.max(0, hearth.fuel - rate * dt);
  if (!hearth.fuel) emit(game, 'out', hearth, 'HEARTH OUT', '#ffc186');
}

export function feedHearth(game) {
  const hearth = game.world.hearth;
  if (!hearth || distance(hearth, game.player) > HEARTH_REACH || !game.inventory.wood || hearth.fuel > 91) return false;
  const relight = !hearth.fuel;
  game.inventory.wood--;
  game.stats.fed++;
  const gain = Math.min(WOOD_FUEL, MAX_FUEL - hearth.fuel);
  hearth.fuel += gain;
  emit(game, 'feed', hearth, (relight ? 'Relit  /  ' : '') + '+' + Math.round(gain) + ' fuel');
  return true;
}
