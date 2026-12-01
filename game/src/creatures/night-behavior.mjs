import { angleBetween, clamp, decayTimers, distance } from '../core/math.mjs';
import { emit } from '../core/events.mjs';
import { damageStructure } from '../survival/building.mjs';
import { lightRadius } from '../survival/hearth.mjs';
import { hurtPlayer } from '../survival/vitals.mjs';
import { blockingWall, moveCreature } from '../world/shell.mjs';
import { SPECIES } from './bestiary.mjs';
import { recoverCharge, stagger, woundCreature } from './injury.mjs';

function updateCharge(game, enemy, target, dt, pace) {
  const boss = enemy.kind === 'matriarch';
  const player = game.player;
  enemy.chargeWait = Math.max(0, enemy.chargeWait - dt);
  if (enemy.mode === 'approach') {
    if (enemy.chargeWait || distance(enemy, target) > (boss ? 305 : 234)) return false;
    const angle = angleBetween(enemy, target);
    Object.assign(enemy, { chargeAngle: angle, facing: angle, mode: 'windup', timer: boss ? 1.02 : 0.87 });
    emit(game, 'charge', enemy, 'CHARGE', '#ffb567');
    return true;
  }

  enemy.timer -= dt;
  if (enemy.mode === 'windup' && enemy.timer <= 0) {
    Object.assign(enemy, { mode: 'charge', timer: boss ? 1.1 : 0.75, chargeHit: false });
  } else if (enemy.mode === 'charge') {
    const speed = (boss ? 420 : 360) * (0.55 + pace * 0.45);
    const x = enemy.x + Math.cos(enemy.chargeAngle) * dt * speed;
    const y = enemy.y + Math.sin(enemy.chargeAngle) * dt * speed;
    const wall = moveCreature(game.world, enemy, x, y);
    if (wall) {
      damageStructure(game, wall, boss ? 65 : 52);
    } else if (!enemy.chargeHit && distance(player, enemy) < enemy.radius + 17) {
      enemy.chargeHit = true;
      hurtPlayer(game, boss ? 40 : 31, boss ? 'Matriarch charge' : 'Ramhorn charge', enemy);
    }
    if (enemy.timer <= 0 || wall) recoverCharge(enemy, 0.78, boss ? 2.8 : 4.9);
  } else if (enemy.mode === 'recover' && enemy.timer <= 0) {
    enemy.mode = 'approach';
  }
  return true;
}

function takeSnare(game, enemy) {
  if (enemy.kind === 'moth' || enemy.snareGrace > 0) return;
  const snare = game.world.structures.find(item =>
    item.kind === 'snare' && item.hp > 0 && distance(item, enemy) < item.radius + enemy.radius * 0.42);
  if (!snare) return;
  enemy.snareGrace = 3.8;
  damageStructure(game, snare, 1);
  stagger(enemy, enemy.kind === 'matriarch' ? 2.15 : 2.8);
  woundCreature(game, enemy, enemy.kind === 'skitter' ? 32 : 24, snare);
  emit(game, 'snare', snare, 'SNARED  /  ' + snare.hp + ' uses', '#e5d49a');
}

function mothTarget(game, enemy) {
  const hearth = game.world.hearth;
  let closest = null;
  let gap = hearth ? Math.min(560, distance(hearth, enemy) + 175) : 520;
  for (const item of game.world.structures) {
    if (item.kind !== 'lantern' || item.hp <= 0) continue;
    const range = distance(item, enemy);
    if (range < gap) {
      closest = item;
      gap = range;
    }
  }
  return closest ?? (hearth?.fuel ? hearth : game.player);
}

function onContact(game, enemy, target, species) {
  if (enemy.bite > 0) return;
  const player = game.player;
  if (target.kind === 'lantern') {
    if (target.lastSip !== undefined && game.elapsed - target.lastSip < 0.63) return;
    target.lastSip = game.elapsed;
    damageStructure(game, target, 1);
    enemy.bite = 2.2;
    emit(game, 'sip', target, 'Lure charge lost', '#e4caff');
  } else if (enemy.kind === 'moth' && target === game.world.hearth) {
    target.fuel = Math.max(0, target.fuel - 7);
    enemy.bite = 2.4 + enemy.phase * 0.65;
    emit(game, target.fuel ? 'sip' : 'out', target, target.fuel ? '−7 fuel' : 'HEARTH OUT', '#e4caff');
  } else if (target === player &&
      (enemy.kind === 'moth' || !blockingWall(game.world, (enemy.x + player.x) / 2, (enemy.y + player.y) / 2, 0))) {
    const guarded = enemy.kind === 'skitter' ? 0.56 : 0.79;
    hurtPlayer(game, species.bite * (enemy.inLight ? guarded : 1), species.name, enemy);
    enemy.bite = enemy.inLight ? 2.05 : 1.02;
  }
}

function creep(game, enemy, target, dt, speed) {
  const angle = angleBetween(enemy, target);
  let heading = angle;
  if (enemy.wall?.hp > 0 && enemy.detour > 0) heading += enemy.phase < 0.5 ? 1.27 : -1.27;
  else enemy.wall = null;
  const x = enemy.x + Math.cos(heading) * dt * speed;
  const y = enemy.y + Math.sin(heading) * dt * speed;
  const wall = moveCreature(game.world, enemy, x, y);
  if (!wall) {
    enemy.facing = angle;
  } else {
    enemy.wall = wall;
    enemy.detour = 0.55 + enemy.phase * 0.35;
    if (!enemy.bite) {
      damageStructure(game, wall, enemy.kind === 'skitter' ? 3 : 8);
      enemy.bite = 1.25;
    }
  }
}

function moveEnemy(game, enemy, dt, radius) {
  const species = SPECIES[enemy.kind];
  const hearth = game.world.hearth;
  decayTimers(enemy, dt, 'stun', 'flash', 'bite', 'detour', 'chill');
  enemy.snareGrace = Math.max(0, (enemy.snareGrace ?? 0) - dt);
  const inLight = Boolean(radius && distance(hearth, enemy) < radius);
  if (inLight && !enemy.inLight) enemy.chill = enemy.kind === 'matriarch' ? 0.08 : 0.29 + enemy.phase * 0.53;
  enemy.inLight = inLight;

  creepFromKnockback(game, enemy, dt);
  takeSnare(game, enemy);
  if (enemy.hp <= 0 || enemy.stun > 0 || enemy.chill > 0) return;

  const target = enemy.kind === 'moth' ? mothTarget(game, enemy) : game.player;
  const pace = inLight ? ({ skitter: 0.46, moth: 0.70, ram: 0.76, matriarch: 0.82 })[enemy.kind] : 1;
  if ((enemy.kind === 'ram' || enemy.kind === 'matriarch') && updateCharge(game, enemy, target, dt, pace)) {
    takeSnare(game, enemy);
    return;
  }
  const contact = enemy.radius + (target === game.player ? 13 : 19);
  if (distance(enemy, target) <= contact) onContact(game, enemy, target, species);
  else creep(game, enemy, target, dt, species.speed * pace);
}

function creepFromKnockback(game, enemy, dt) {
  moveCreature(game.world, enemy, enemy.x + enemy.kx * dt, enemy.y + enemy.ky * dt);
  const damp = Math.exp(-8 * dt);
  enemy.kx *= damp;
  enemy.ky *= damp;
}

export function separateCreatures(game, dt) {
  const creatures = game.creatures;
  for (let i = 0; i < creatures.length; i++) {
    const a = creatures[i];
    if (a.hp <= 0) continue;
    for (let j = i + 1; j < creatures.length; j++) {
      const b = creatures[j];
      if (b.hp <= 0) continue;
      const desired = (a.radius + b.radius) * 1.10;
      const gap = distance(a, b);
      if (gap >= desired) continue;
      const angle = gap > 0.001 ? angleBetween(a, b) : i * 2.4 + j;
      const strength = (desired - gap) * clamp(dt * 9, 0, 0.5);
      const dx = Math.cos(angle) * strength;
      const dy = Math.sin(angle) * strength;
      const share = b.radius / (a.radius + b.radius);
      moveCreature(game.world, a, a.x - dx * share, a.y - dy * share);
      moveCreature(game.world, b, b.x + dx * (1 - share), b.y + dy * (1 - share));
    }
  }
}

export function updateCreatures(game, dt) {
  const radius = lightRadius(game);
  for (const enemy of game.creatures) if (enemy.hp > 0) moveEnemy(game, enemy, dt, radius);
  separateCreatures(game, dt);
  game.creatures = game.creatures.filter(enemy => enemy.hp > 0);
  game.world.structures = game.world.structures.filter(item => item.hp > 0);
}
