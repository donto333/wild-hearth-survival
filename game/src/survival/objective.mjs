import { distance } from '../core/math.mjs';
import { lightRadius, nearLitHearth } from './hearth.mjs';
import { WELL_FED } from './vitals.mjs';

export function objectiveFor(game) {
  const { world, player, inventory, clock } = game;
  const hearth = world.hearth;
  const recipes = world.structures.filter(item => item.hp > 0);
  const forecast = game.forecasts[clock.index];
  const threat = game.creatures.find(enemy => enemy.mode === 'windup' && distance(enemy, player) < 340);
  const inReach = nearLitHearth(game);
  const rain = forecast.weather === 'Rain' || forecast.weather === 'Storm';

  if (threat) return 'Charge incoming. Step sideways out of the marked lane.';
  if (player.health < 45 && inventory.resin && !player.healRest) return 'Press H to heal with an amber poultice.';
  if (!hearth) {
    if (inventory.wood < 4) return 'Click the nearby reedwood tree. Gather 4 wood for your hearth.';
    if (inventory.stone < 2) return 'Click the nearby shellstone. Gather 2 stone for your hearth.';
    return 'Press C, select Hearth, then click clear ground nearby.';
  }
  if (!hearth.fuel) return inventory.wood
    ? 'The hearth is out. Get beside it and press F to relight it.'
    : 'The hearth is out. Gather wood and return to relight it.';
  if (hearth.fuel < (clock.night ? 29 : 17) && inventory.wood) return 'Hearth fuel is low. Get beside it and press F.';
  if (clock.weather === 'Frost' && player.hunger < WELL_FED && !nearLitHearth(game, player, lightRadius(game))) {
    return 'Frost is draining your health. Get inside the hearth light.';
  }
  if ((player.hunger < 63 || player.health < 55) && inventory.food && inReach && !player.eatRest) {
    return 'Press R beside the fire to roast a glowcap and recover health.';
  }
  if (player.hunger < 28 && inventory.food) return 'Press E for a raw glowcap, or return to the fire to roast it.';
  if (clock.night) {
    const near = game.creatures.filter(enemy => distance(player, enemy) < 195);
    if (near.length >= 3 && inReach && inventory.resin && !game.flareRest) {
      return 'Several creatures are close. Press Q at the hearth to flare.';
    }
    if (near.length) return 'Aim and hold click to strike. Fight inside the hearth light.';
    if (hearth.fuel < 55 && inventory.wood) return 'Use the lull to feed the hearth with F.';
    if (!inventory.wood && hearth.fuel < 48) return 'Gather nearby reedwood before the hearth goes out.';
    if (!nearLitHearth(game, player, lightRadius(game))) return 'Return to the hearth light before the next attack.';
    return 'Stay in the light. Watch the rim arrows for the next arrivals.';
  }
  if (clock.dusk && !inReach) return 'Dusk has fallen. Return to the hearth and check the rim arrows.';
  if (hearth.fuel < 74 && inventory.wood && clock.remaining < 24) return 'Feed the hearth before nightfall. Press F beside it.';
  if (rain && !hearth.canopy) return inventory.wood < 6
    ? 'Rain drains fuel. Gather 6 wood for a reed canopy.'
    : 'Select Reed canopy with C, then click the hearth.';
  if (game.weapon === 'knife') return inventory.wood < 3 || inventory.stone < 2
    ? 'Gather 3 wood and 2 stone for a spear.'
    : 'Open crafting with C and equip a spear.';
  if (inventory.wood < (clock.day === 1 ? 4 : 6)) return 'Stockpile reedwood for the night. Rich groves grow near the rim.';
  if (inventory.food < 2) return 'Gather glowcaps now so you can roast them at camp tonight.';
  if (!recipes.some(item => item.kind === 'snare')) return inventory.stone < 2
    ? 'Gather 2 stone for snare spikes.'
    : 'Build snare spikes on an incoming side shown in the forecast.';
  if (clock.day >= 3 && !recipes.some(item => item.kind === 'lantern')) return inventory.stone < 2
    ? 'Gather 2 stone for a lure lantern to divert tonight’s moths.'
    : 'Build a lure lantern between the moths’ arrival side and the hearth.';
  if (clock.day >= 3 && game.weapon !== 'barbed') return inventory.resin < 2
    ? 'Find amber seams near the rim. Save 2 resin for a barbed spear.'
    : 'Open C and upgrade to a barbed spear with your amber resin.';
  if (clock.dusk) return 'Dusk has fallen. Follow the rim arrows and get back to the hearth.';
  if (!recipes.some(item => item.kind === 'wall')) return 'Build a thorn wall on the main arrival side, behind your snare.';
  return 'Camp is ready. Gather supplies, repair defences with F, and watch the clock.';
}
