import { distance } from '../core/math.mjs';
import { emit } from '../core/events.mjs';
import { footprintNearNode, insideShell, wallGap } from '../world/shell.mjs';
import { canPay, costLabel, RECIPE } from './recipes.mjs';

function spend(game, cost, point, name, event = 'build') {
  for (const [item, count] of Object.entries(cost)) game.inventory[item] -= count;
  emit(game, event, point, name + '  /  −' + costLabel(cost));
}

function ends(item) {
  return [-1, 1].map(side => ({
    x: item.x + item.tx * item.half * side,
    y: item.y + item.ty * item.half * side,
  }));
}

function footprintGap(a, b) {
  const cross = a.tx * b.ty - a.ty * b.tx;
  if (a.half && b.half && Math.abs(cross) > 0.001) {
    const x = b.x - a.x;
    const y = b.y - a.y;
    const ea = (x * b.ty - y * b.tx) / cross;
    const eb = (x * a.ty - y * a.tx) / cross;
    if (Math.abs(ea) <= a.half && Math.abs(eb) <= b.half) return 0;
  }
  return Math.min(...ends(a).map(p => wallGap(b, p.x, p.y)), ...ends(b).map(p => wallGap(a, p.x, p.y)));
}

export function recipeAvailable(game, id) {
  const recipe = RECIPE[id];
  if (!recipe || !canPay(game, recipe.cost) || game.outcome !== 'playing') return false;
  const hearth = game.world.hearth;
  if (id === 'hearth') return !hearth;
  if (id === 'canopy') return Boolean(hearth && !hearth.canopy);
  if (id === 'spear') return game.weapon === 'knife';
  if (id === 'barbed') return game.weapon === 'spear';
  return true;
}

export function craftWeapon(game, id) {
  if ((id !== 'spear' && id !== 'barbed') || !recipeAvailable(game, id)) return false;
  game.weapon = id;
  spend(game, RECIPE[id].cost, game.player, RECIPE[id].name, 'craft');
  return true;
}

export function hearthAim(hearth, aim) {
  const top = hearth.canopy ? 85 : hearth.fuel ? 49 : 15;
  return Math.hypot(aim.x - hearth.x, Math.max(aim.y - hearth.y, hearth.y - top - aim.y, 0));
}

export function placementAt(game, id, aim) {
  const recipe = RECIPE[id];
  if (!recipe || id === 'spear' || id === 'barbed') return null;
  const hearth = game.world.hearth;
  const canPlace = recipeAvailable(game, id);
  if (id === 'canopy') {
    const point = hearth ?? aim;
    const reason = !canPlace ? 'Canopy unavailable' : distance(game.player, point) >= 164 ? 'Move closer to the hearth'
      : hearthAim(hearth, aim) >= 37 ? 'Click the hearth to shelter it' : '';
    return { x: point.x, y: point.y, kind: id, valid: !reason, reason };
  }

  const x = Math.round(aim.x / 8) * 8;
  const y = Math.round(aim.y / 8) * 8;
  const origin = hearth ?? game.player;
  const angle = Math.atan2(y - origin.y, x - origin.x);
  const point = {
    x, y, kind: id, radius: recipe.radius, half: recipe.half ?? 0,
    tx: -Math.sin(angle), ty: Math.cos(angle), hp: recipe.hp, maxHp: recipe.hp,
  };
  const footprint = (px, py) => wallGap(point, px, py);
  const wallsClear = game.world.structures.every(other =>
    other.hp <= 0 || footprintGap(point, other) >= point.radius + other.radius + 5);
  const endsOnShell = ends(point).every(end => insideShell(end.x, end.y, point.radius + 15));
  point.reason = !canPlace ? 'Recipe unavailable'
    : !endsOnShell ? 'Move away from the rim'
    : distance(game.player, point) >= 164 ? 'Move closer to build'
    : footprint(game.player.x, game.player.y) < point.radius + 15 ? 'Leave room for yourself'
    : hearth && footprint(hearth.x, hearth.y) < point.radius + hearth.radius ? 'Leave room around the hearth'
    : !wallsClear || footprintNearNode(game.world, point) ? 'Choose clear ground'
    : game.creatures.some(enemy => enemy.hp > 0 && footprint(enemy.x, enemy.y) < point.radius + enemy.radius)
      ? 'A creature is in the way' : '';
  point.valid = !point.reason;
  return point;
}

export function placeStructure(game, id, aim) {
  const point = placementAt(game, id, aim);
  if (!point?.valid) return false;
  if (id === 'hearth') {
    game.world.hearth = { ...point, fuel: 78, canopy: false };
  } else if (id === 'canopy') {
    game.world.hearth.canopy = true;
  } else {
    game.world.structures.push(point);
  }
  game.stats.built++;
  spend(game, RECIPE[id].cost, point, RECIPE[id].name);
  return true;
}

export function repairStructure(game, structure) {
  if (!game.world.structures.includes(structure) || structure.hp <= 0 ||
      structure.hp >= structure.maxHp || distance(structure, game.player) > 82) return false;
  const cost = structure.kind === 'snare' ? { stone: 1 } : { wood: 1 };
  if (!canPay(game, cost)) return false;
  structure.hp = Math.min(structure.maxHp, structure.hp + (structure.kind === 'wall' ? 27 : 1));
  spend(game, cost, structure, 'Repair', 'repair');
  return true;
}

export function damageStructure(game, structure, amount) {
  structure.hp = Math.max(0, structure.hp - amount);
  structure.flash = 0.24;
  if (!structure.hp) emit(game, 'break', structure, 'Broken ' + RECIPE[structure.kind].name.toLowerCase(), '#f5a07d');
}
