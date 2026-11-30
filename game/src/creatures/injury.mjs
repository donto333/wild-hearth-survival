import { emit } from '../core/events.mjs';
import { SPECIES } from './bestiary.mjs';

export function woundCreature(game, creature, amount, origin, force = 0) {
  if (creature.hp <= 0) return;
  const angle = Math.atan2(creature.y - origin.y, creature.x - origin.x);
  creature.hp = Math.max(0, creature.hp - amount);
  creature.flash = 0.17;
  creature.kx += Math.cos(angle) * force;
  creature.ky += Math.sin(angle) * force;
  emit(game, 'hit', creature, '−' + amount, SPECIES[creature.kind].color);
  if (!creature.hp) {
    game.stats.kills++;
    if (creature.kind === 'matriarch') game.stats.boss = true;
    emit(game, 'defeat', creature, SPECIES[creature.kind].name + ' down', SPECIES[creature.kind].color);
  }
}

export function stagger(creature, seconds) {
  creature.stun = Math.max(creature.stun, seconds);
  if (creature.mode === 'charge' || creature.mode === 'windup') {
    creature.mode = 'recover';
    creature.timer = 0.62;
    creature.chargeWait = 2.2;
  }
}
