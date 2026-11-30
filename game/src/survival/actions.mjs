import { clamp, distance } from '../core/math.mjs';
import { emit, hitPause } from '../core/events.mjs';
import { stagger, woundCreature } from '../creatures/injury.mjs';
import { reedwoodScale, RESOURCE, wallGap } from '../world/shell.mjs';
import { hearthAim, repairStructure } from './building.mjs';
import { feedHearth, FLARE_RADIUS, HEARTH_REACH, nearLitHearth } from './hearth.mjs';
import { ITEMS, RECIPE } from './recipes.mjs';
import { eatGlowcap, healWithResin } from './vitals.mjs';

export const WEAPONS = {
  knife: { name: 'Shell knife', reach: 60, damage: 17, arc: 0.77, duration: 0.31, targets: 2 },
  spear: { name: 'Reed spear', reach: 96, damage: 37, arc: 0.62, duration: 0.44, targets: 3 },
  barbed: { name: 'Barbed spear', reach: 108, damage: 61, arc: 0.67, duration: 0.45, targets: 3 },
};

export function aimedNode(game, aim) {
  let selected;
  let nearest = Infinity;
  for (const node of game.world.nodes) {
    if (!node.stock || distance(game.player, node) > 95) continue;
    const info = RESOURCE[node.kind];
    const height = node.kind === 'reedwood' ? info.height * reedwoodScale(node) * (node.rich ? 1.17 : 1)
      : node.kind === 'amber' && node.rich ? 48 : info.height;
    const nearestY = clamp(aim.y, node.y - height, node.y + 12);
    const gap = Math.hypot(aim.x - node.x, aim.y - nearestY);
    if (gap < info.reach && gap < nearest) {
      selected = node;
      nearest = gap;
    }
  }
  return selected;
}

function gather(game, node) {
  const { item } = RESOURCE[node.kind];
  node.stock--;
  node.flash = 0.22;
  game.inventory[item]++;
  game.stats.gathered++;
  emit(game, item, node, '+1 ' + ITEMS[item].name.toLowerCase(), ITEMS[item].color);
  hitPause(game, 0.027);
}

export function swing(game, aim) {
  if (game.cooldown > 0 || game.outcome !== 'playing') return false;
  const player = game.player;
  const weapon = WEAPONS[game.weapon];
  const direction = Math.atan2(aim.y - player.y, aim.x - player.x);
  player.facing = direction;
  player.swingAngle = direction;
  player.swing = 0.24;
  const hits = game.creatures.filter(enemy => {
    const gap = distance(player, enemy);
    const angle = Math.atan2(enemy.y - player.y, enemy.x - player.x) - direction;
    return enemy.hp > 0 && gap < weapon.reach + enemy.radius * 0.5 &&
      (gap < enemy.radius || Math.cos(angle) > Math.cos(weapon.arc));
  }).sort((a, b) => distance(player, a) - distance(player, b));

  game.cooldown = weapon.duration;
  if (hits.length) {
    for (const enemy of hits.slice(0, weapon.targets)) {
      const bonus = enemy.stun > 0 ? (game.weapon === 'barbed' ? 27 : 12) : 0;
      woundCreature(game, enemy, weapon.damage + bonus, player, enemy.kind === 'matriarch' ? 54 : 165);
    }
    hitPause(game, 0.064);
    return true;
  }

  const node = aimedNode(game, aim);
  if (node) {
    gather(game, node);
    game.cooldown = 0.28;
    return true;
  }
  emit(game, 'swing', player);
  return false;
}

export function flareHearth(game) {
  if (!nearLitHearth(game) || !game.inventory.resin || game.flareRest > 0) return false;
  const hearth = game.world.hearth;
  game.inventory.resin--;
  game.flare = 2.15;
  game.flareRest = 6.2;
  emit(game, 'flare', hearth, 'FLARE  /  −1 resin', '#ffe4a4');
  for (const enemy of game.creatures) {
    if (distance(hearth, enemy) > FLARE_RADIUS) continue;
    stagger(enemy, enemy.kind === 'matriarch' ? 2.45 : 3.6);
    woundCreature(game, enemy, enemy.kind === 'moth' ? 50 : 29, hearth, 116);
  }
  hitPause(game, 0.095);
  return true;
}

export function focusedStructure(game, aim) {
  const hearth = game.world.hearth;
  const nearHearth = hearth && distance(game.player, hearth) <= HEARTH_REACH ? hearth : null;
  if (!aim) return nearHearth;
  let selected = nearHearth && hearthAim(hearth, aim) <= 33 ? hearth : null;
  let nearest = selected ? Math.min(distance(aim, hearth), hearthAim(hearth, aim) + 15) : Infinity;
  for (const item of game.world.structures) {
    if (item.hp <= 0 || distance(game.player, item) > HEARTH_REACH) continue;
    const lift = item.kind === 'lantern' ? 40 : item.kind === 'wall' ? 16 : 12;
    const gap = Math.min(wallGap(item, aim.x, aim.y), wallGap(item, aim.x, aim.y + lift) + 6);
    if (gap <= item.radius + 8 && gap < nearest) {
      nearest = gap;
      selected = item;
    }
  }
  return selected;
}

export function performAction(game, action, aim) {
  if (game.outcome !== 'playing') return false;
  if (action === 'interact') {
    const target = focusedStructure(game, aim) ?? ((!aim || !aimedNode(game, aim)) && focusedStructure(game, null));
    if (target?.kind === 'hearth') return feedHearth(game);
    if (target) return repairStructure(game, target);
  }
  if (action === 'eat') return eatGlowcap(game, false);
  if (action === 'roast') return eatGlowcap(game, true);
  if (action === 'heal') return healWithResin(game);
  if (action === 'flare') return flareHearth(game);
  return false;
}

export function structurePrompt(game, target) {
  if (!target) return '';
  if (target.kind === 'hearth') {
    if (!game.inventory.wood) return 'Hearth  /  Need wood to feed';
    if (target.fuel > 91) return 'Hearth  /  Fuel full';
    return target.fuel ? 'F  Feed hearth' : 'F  Relight hearth';
  }
  const name = RECIPE[target.kind].name;
  const condition = '  /  ' + target.hp + ' of ' + target.maxHp;
  return (target.hp < target.maxHp ? 'F  Repair ' + name.toLowerCase() : name) + condition;
}
