import { pathToFileURL } from 'node:url';
import { createGame, stepGame } from '../game/src/core/expedition.mjs';
import { distance, seededRandom } from '../game/src/core/math.mjs';
import { blockingWall, rimPoint, RESOURCE } from '../game/src/world/shell.mjs';
import { craftWeapon, placeStructure, recipeAvailable } from '../game/src/survival/building.mjs';
import { performAction, swing, WEAPONS } from '../game/src/survival/actions.mjs';

const CAMP = { x: 0, y: 56 };
const DT = 0.1;

function steer(game, point, stop = 10) {
  const gap = distance(game.player, point);
  if (gap <= stop) return {};
  const { x, y } = game.player;
  for (let step = 14; step < Math.min(140, gap - stop + 3); step += 12) {
    const wall = blockingWall(game.world, x + (point.x - x) * step / gap, y + (point.y - y) * step / gap, 14);
    if (!wall) continue;
    const shift = (x - wall.x) * wall.tx + (y - wall.y) * wall.ty;
    const normal = -(x - wall.x) * wall.ty + (y - wall.y) * wall.tx;
    const side = Math.sign(normal) || 1;
    const end = (Math.sign(shift) || 1) * (wall.half + 41);
    const offset = Math.min(35, Math.max(7, Math.abs(normal))) * side;
    const waypoint = { x: wall.x + wall.tx * end - wall.ty * offset, y: wall.y + wall.ty * end + wall.tx * offset };
    const detour = distance(game.player, waypoint);
    if (detour > 4) return { x: (waypoint.x - x) / detour, y: (waypoint.y - y) / detour };
  }
  const scale = Math.min(1, (gap - stop) / 22);
  return { x: (point.x - x) / gap * scale, y: (point.y - y) / gap * scale };
}

function gather(game, item) {
  let best;
  let nearest = Infinity;
  for (const node of game.world.nodes) {
    if (!node.stock || RESOURCE[node.kind].item !== item) continue;
    const score = distance(game.player, node) - (node.rich ? 27 : 0);
    if (score < nearest) {
      best = node;
      nearest = score;
    }
  }
  if (!best) return steer(game, CAMP);
  if (distance(game.player, best) < 80) {
    swing(game, best);
    return {};
  }
  return steer(game, best, 66);
}

function buildToward(game, id, side, range) {
  const camp = game.world.hearth;
  const rim = rimPoint(side);
  const angle = Math.atan2(rim.y - camp.y, rim.x - camp.x);
  for (const turn of [0, 0.22, -0.22, 0.45, -0.45, 0.68, -0.68]) {
    const point = { x: camp.x + Math.cos(angle + turn) * range,
      y: camp.y + Math.sin(angle + turn) * range };
    if (placeStructure(game, id, point)) return true;
  }
  return false;
}

function prepare(game) {
  const { inventory, weapon, player, world, clock } = game;
  const camp = world.hearth;
  if (!camp) {
    if (inventory.wood < 4) return gather(game, 'wood');
    if (inventory.stone < 2) return gather(game, 'stone');
    if (!placeStructure(game, 'hearth', CAMP)) return steer(game, { x: 0, y: -12 });
    return {};
  }

  const forecast = game.forecasts[clock.index];
  const rain = clock.weather === 'Rain' || forecast.weather === 'Storm';
  const atCamp = distance(player, camp) < 75;
  if (atCamp && player.hunger < 61) performAction(game, camp.fuel ? 'roast' : 'eat');
  else if (player.hunger < 17) performAction(game, 'eat');
  if (atCamp && camp.fuel < (clock.remaining < 19 ? 89 : 36)) performAction(game, 'interact', camp);
  if (clock.remaining < 15) {
    if (atCamp && !inventory.wood) return gather(game, 'wood');
    return steer(game, camp, 38);
  }
  if (rain && !camp.canopy) {
    if (inventory.wood < 6) return gather(game, 'wood');
    if (atCamp) placeStructure(game, 'canopy', camp);
    return steer(game, camp, 45);
  }
  if (weapon === 'knife') {
    if (inventory.wood < 3) return gather(game, 'wood');
    if (inventory.stone < 2) return gather(game, 'stone');
    craftWeapon(game, 'spear');
    return {};
  }
  if (inventory.food < 4) return gather(game, 'food');
  if (inventory.wood < 10) return gather(game, 'wood');
  if (inventory.stone < 7) return gather(game, 'stone');
  const resinGoal = [0, 1, 4, 4, 5][clock.index];
  if (inventory.resin < resinGoal) return gather(game, 'resin');
  if (clock.day >= 3 && weapon === 'spear') craftWeapon(game, 'barbed');
  if (!atCamp) return steer(game, camp, 24);

  for (const item of world.structures) {
    if (item.hp < item.maxHp && distance(player, item) <= 82) performAction(game, 'interact', item);
  }
  const mainSide = forecast.arrivals.find(wave => wave.kind !== 'moth').side;
  const mothSide = forecast.arrivals.find(wave => wave.kind === 'moth')?.side;
  if (mothSide !== undefined && recipeAvailable(game, 'lantern') &&
      world.structures.filter(item => item.kind === 'lantern').length < (clock.day === 5 ? 2 : 1)) {
    buildToward(game, 'lantern', mothSide, 92);
  }
  if (recipeAvailable(game, 'snare') && world.structures.filter(item => item.kind === 'snare').length < 2) {
    buildToward(game, 'snare', mainSide, 109);
  }
  if (recipeAvailable(game, 'wall') && !world.structures.some(item => item.kind === 'wall')) {
    buildToward(game, 'wall', mainSide, 62);
  }
  return {};
}

function defend(game, skill, random) {
  const { player, inventory, world } = game;
  const camp = world.hearth;
  if (!camp) return {};
  const atCamp = distance(player, camp) < 81;
  if (player.health < 49) performAction(game, 'heal');
  if (atCamp && camp.fuel < 67) performAction(game, 'interact', camp);
  if (atCamp && (player.hunger < 60 || player.health < 77 || !inventory.resin && player.health < 88)) {
    performAction(game, camp.fuel ? 'roast' : 'eat');
  } else if (player.hunger < 17) performAction(game, 'eat');
  const enemies = [...game.creatures].sort((a, b) => distance(player, a) - distance(player, b));
  const near = enemies.filter(enemy => distance(camp, enemy) < 350);
  const moths = near.filter(enemy => enemy.kind === 'moth');
  if (atCamp && !game.flareRest && near.length &&
      (moths.length >= 3 || near.length >= 5 ||
        (game.clock.day === 5 && inventory.resin > 1 && near.some(enemy => enemy.kind === 'matriarch' && enemy.stun < 0.15)))) {
    performAction(game, 'flare');
  }

  const charger = enemies.find(enemy => ['charge', 'windup'].includes(enemy.mode) && distance(enemy, player) < 325);
  if (charger && !charger.stun) {
    const { chargeAngle } = charger;
    const dx = player.x - charger.x;
    const dy = player.y - charger.y;
    const ahead = dx * Math.cos(chargeAngle) + dy * Math.sin(chargeAngle);
    const cross = dy * Math.cos(chargeAngle) - dx * Math.sin(chargeAngle);
    if (ahead > -14 && Math.abs(cross) < charger.radius + 30 && (charger.timer < skill.dodge || charger.mode === 'charge')) {
      const side = cross < 0 ? -1 : 1;
      return { x: -Math.sin(chargeAngle) * side, y: Math.cos(chargeAngle) * side };
    }
  }
  const enemy = enemies.find(candidate => candidate.hp > 0);
  if (enemy && distance(player, enemy) < WEAPONS[game.weapon].reach + enemy.radius * 0.4 &&
      !game.cooldown && random() < skill.swing) {
    swing(game, enemy);
  }
  if (camp.fuel < 29 && !atCamp) return steer(game, camp, 34);
  if (enemy && distance(player, enemy) > 75 && distance(enemy, camp) < 179 && camp.fuel > 18) {
    return steer(game, enemy, 65);
  }
  if (enemy && distance(player, enemy) < 53 && !enemy.stun) {
    const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
    const retreat = { x: player.x + Math.cos(angle) * 85, y: player.y + Math.sin(angle) * 85 };
    if (distance(retreat, camp) < 142) return steer(game, retreat);
  }
  if (!enemy || distance(player, camp) > 140) return steer(game, camp, 35);
  return {};
}

export function runBot(seed, { idle = false, swingRate, dodgeTime } = {}) {
  const game = createGame(seed);
  const random = seededRandom(seed + 9141);
  const variation = random();
  const skill = { swing: swingRate ?? 0.055 + variation * 0.12, dodge: dodgeTime ?? 0.11 + variation * 0.28 };
  let iterations = 0;
  while (game.outcome === 'playing' && iterations++ < 14000) {
    const input = idle ? {} : game.clock.night ? defend(game, skill, random) : prepare(game);
    stepGame(game, DT, input);
  }
  return game;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  let wins = 0;
  let resilient = 0;
  for (let seed = 831; seed <= 840; seed++) {
    const game = runBot(seed);
    const idle = runBot(seed, { idle: true });
    if (game.outcome === 'victory') wins++;
    if (game.clock.completed >= 3) resilient++;
    const result = game.outcome === 'victory' ? 'Calving Shore' : game.damageCause;
    console.log('Seed ' + seed + '  |  ' + game.clock.completed + '/5  |  ' + result +
      '  |  kills ' + game.stats.kills + '  |  idle ' + idle.clock.completed + '/5');
    if (idle.clock.completed >= 2) process.exitCode = 1;
  }
  console.log(resilient + '/10 survived at least three nights. ' + wins + '/10 reached Calving Shore.');
  if (resilient < 6 || wins < 1) process.exitCode = 1;
}
