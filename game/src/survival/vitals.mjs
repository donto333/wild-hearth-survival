import { clamp } from '../core/math.mjs';
import { emit } from '../core/events.mjs';
import { lightRadius, nearLitHearth } from './hearth.mjs';

export const WELL_FED = 67;
export const POULTICE_HEAL = 38;

export function hurtPlayer(game, amount, cause, point) {
  const player = game.player;
  if (player.health <= 0) return;
  player.health = Math.max(0, player.health - amount);
  game.damageCause = cause;
  if (point) {
    player.flash = 0.25;
    emit(game, 'hurt', player, '−' + Math.ceil(amount), '#ff998a');
  }
}

export function updateVitals(game, dt, clock) {
  const player = game.player;
  player.eatRest = Math.max(0, player.eatRest - dt);
  player.healRest = Math.max(0, player.healRest - dt);
  player.hunger = Math.max(0, player.hunger - dt * (clock.night ? 0.49 : 0.39));
  if (!player.hunger) hurtPlayer(game, dt * 4, 'Starvation');
  if (clock.weather === 'Frost' && player.hunger < WELL_FED && !nearLitHearth(game, player, lightRadius(game))) {
    hurtPlayer(game, dt * 2.9, 'Frost exposure');
  }
}

export function eatGlowcap(game, roast) {
  if (!game.inventory.food || (roast && !nearLitHearth(game))) return false;
  const player = game.player;
  if (player.eatRest > 0 || player.hunger >= 100 && (!roast || player.health >= 100)) return false;
  game.inventory.food--;
  player.eatRest = 3.2;
  const gain = roast ? 39 : 13;
  player.hunger = clamp(player.hunger + gain, 0, 100);
  if (roast) player.health = clamp(player.health + 10, 0, 100);
  emit(game, roast ? 'roast' : 'eat', player, roast ? 'Roasted  /  −1 glowcap' : 'Ate raw  /  −1 glowcap', '#d0eb9c');
  return true;
}

export function healWithResin(game) {
  const player = game.player;
  if (!game.inventory.resin || player.health >= 100 || player.healRest > 0) return false;
  game.inventory.resin--;
  player.healRest = 12;
  player.health = Math.min(100, player.health + POULTICE_HEAL);
  emit(game, 'heal', player, 'Poultice  /  −1 resin', '#fae59a');
  return true;
}
