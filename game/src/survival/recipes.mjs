export const ITEMS = {
  wood: { name: 'Wood', color: '#e3b687' },
  stone: { name: 'Stone', color: '#c2d6d7' },
  food: { name: 'Glowcaps', color: '#d0ec92' },
  resin: { name: 'Resin', color: '#ffbd6f' },
};

function recipe(id, name, cost, detail, placement) {
  return { id, name, cost, detail, ...placement };
}

export const RECIPES = [
  recipe('hearth', 'Hearth', { wood: 4, stone: 2 }, 'Fire wards off creatures. Feed with F.', { radius: 25 }),
  recipe('wall', 'Thorn wall', { wood: 3 }, 'Blocks skitterlings.', { radius: 9, half: 36, hp: 48 }),
  recipe('snare', 'Snare spikes', { wood: 2, stone: 2 }, 'Kills skitterlings. Stops a Ramhorn charge.', { radius: 29, hp: 3 }),
  recipe('canopy', 'Reed canopy', { wood: 6 }, 'Shelters the hearth from rain and storms.'),
  recipe('lantern', 'Lure lantern', { wood: 3, stone: 2 }, 'Draws Wispmoths away from the hearth.', { radius: 16, hp: 3 }),
  recipe('spear', 'Spear', { wood: 3, stone: 2 }, 'Reach flying Wispmoths and stunned Ramhorns.'),
  recipe('barbed', 'Barbed spear', { wood: 2, resin: 2 }, 'Upgrade a spear to pierce armored shells.'),
];

export const RECIPE = Object.fromEntries(RECIPES.map(recipe => [recipe.id, recipe]));
export const costLabel = cost => Object.entries(cost).map(([item, count]) => count + ' ' + ITEMS[item].name.toLowerCase()).join(' + ');

export function canPay(game, cost) {
  return Object.entries(cost).every(([item, count]) => game.inventory[item] >= count);
}
