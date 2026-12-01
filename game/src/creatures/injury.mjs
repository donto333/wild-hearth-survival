import { emit } from '../core/events.mjs';
import { angleBetween } from '../core/math.mjs';
import { SPECIES } from './bestiary.mjs';

export function recoverCharge(enemy, timer, chargeWait) {
  Object.assign(enemy, { mode: 'recover', timer, chargeWait });
}

export function woundCreature(game, creature, amount, origin, force = 0) {
  if (creature.hp <= 0) return;
  const { name, color } = SPECIES[creature.kind];
  const angle = angleBetween(origin, creature);
  creature.hp = Math.max(0, creature.hp - amount);
  creature.flash = 0.17;
  creature.kx += Math.cos(angle) * force;
  creature.ky += Math.sin(angle) * force;
  emit(game, 'hit', creature, '−' + amount, color);
  if (!creature.hp) {
    game.stats.kills++;
    if (creature.kind === 'matriarch') game.stats.boss = true;
    emit(game, 'defeat', creature, name + ' down', color);
  }
}

export function stagger(creature, seconds) {
  creature.stun = Math.max(creature.stun, seconds);
  if (creature.mode === 'charge' || creature.mode === 'windup') {
    recoverCharge(creature, 0.62, 2.2);
  }
}
