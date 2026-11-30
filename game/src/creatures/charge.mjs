import { distance } from '../core/math.mjs';
import { emit } from '../core/events.mjs';
import { damageStructure } from '../survival/building.mjs';
import { hurtPlayer } from '../survival/vitals.mjs';
import { blockingWall, constrainToShell } from '../world/shell.mjs';

export function updateCharge(game, enemy, target, dt, pace) {
  const boss = enemy.kind === 'matriarch';
  const player = game.player;
  enemy.chargeWait = Math.max(0, enemy.chargeWait - dt);
  if (enemy.mode === 'approach') {
    const range = distance(enemy, target);
    if (enemy.chargeWait || range > (boss ? 305 : 234)) return false;
    enemy.chargeAngle = Math.atan2(target.y - enemy.y, target.x - enemy.x);
    enemy.facing = enemy.chargeAngle;
    enemy.mode = 'windup';
    enemy.timer = boss ? 1.02 : 0.87;
    emit(game, 'charge', enemy, 'CHARGE', '#ffb567');
    return true;
  }

  enemy.timer -= dt;
  if (enemy.mode === 'windup' && enemy.timer <= 0) {
    enemy.mode = 'charge';
    enemy.timer = boss ? 1.1 : 0.75;
    enemy.chargeHit = false;
  } else if (enemy.mode === 'charge') {
    const speed = (boss ? 420 : 360) * (0.55 + pace * 0.45);
    const x = enemy.x + Math.cos(enemy.chargeAngle) * dt * speed;
    const y = enemy.y + Math.sin(enemy.chargeAngle) * dt * speed;
    const wall = blockingWall(game.world, x, y, enemy.radius);
    if (wall) {
      damageStructure(game, wall, boss ? 65 : 52);
    } else {
      enemy.x = x;
      enemy.y = y;
      constrainToShell(enemy, enemy.radius);
      if (!enemy.chargeHit && distance(player, enemy) < enemy.radius + 17) {
        enemy.chargeHit = true;
        hurtPlayer(game, boss ? 40 : 31, boss ? 'Matriarch charge' : 'Ramhorn charge', enemy);
      }
    }
    if (enemy.timer <= 0 || wall) {
      enemy.mode = 'recover';
      enemy.timer = 0.78;
      enemy.chargeWait = boss ? 2.8 : 4.9;
    }
  } else if (enemy.mode === 'recover' && enemy.timer <= 0) {
    enemy.mode = 'approach';
  }
  return true;
}
