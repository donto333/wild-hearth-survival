import { clamp } from './math.mjs';

export function createSurvivor() {
  return { x: 0, y: 0, health: 100, hunger: 87, facing: 0, stride: 0, moving: false, flash: 0, swing: 0 };
}

export function updateVitals(player, seconds) {
  player.hunger = Math.max(0, player.hunger - seconds * 0.32);
  if (player.hunger === 0) player.health = Math.max(0, player.health - seconds * 8);
  if (player.hunger >= 72) player.health = Math.min(100, player.health + seconds * 1.35);
}

export function eatBerries(player, inventory) {
  if (!inventory.berries || player.hunger >= 100) return false;
  inventory.berries--;
  player.hunger = clamp(player.hunger + 24, 0, 100);
  return true;
}
