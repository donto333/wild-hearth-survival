export const ITEMS = {
  wood: { name: 'Wood', color: '#e3b687' },
  stone: { name: 'Stone', color: '#c2d6d7' },
  food: { name: 'Glowcaps', color: '#d0ec92' },
  resin: { name: 'Resin', color: '#ffbd6f' },
};

export const RECIPES = [
  { id: 'hearth', name: 'Hearth', cost: { wood: 4, stone: 2 }, detail: 'Fire wards off creatures. Feed with F.', radius: 25 },
  { id: 'wall', name: 'Thorn wall', cost: { wood: 3 }, detail: 'Blocks skitterlings.', radius: 9, half: 36, hp: 48 },
  { id: 'snare', name: 'Snare spikes', cost: { wood: 2, stone: 2 }, detail: 'Kills skitterlings. Stops a Ramhorn charge.', radius: 29, hp: 3 },
  { id: 'canopy', name: 'Reed canopy', cost: { wood: 6 }, detail: 'Shelters the hearth from rain and storms.' },
  { id: 'lantern', name: 'Lure lantern', cost: { wood: 3, stone: 2 }, detail: 'Draws Wispmoths away from the hearth.', radius: 16, hp: 3 },
  { id: 'spear', name: 'Spear', cost: { wood: 3, stone: 2 }, detail: 'Reach flying Wispmoths and stunned Ramhorns.' },
  { id: 'barbed', name: 'Barbed spear', cost: { wood: 2, resin: 2 }, detail: 'Upgrade a spear to pierce armored shells.' },
];

export const RECIPE = Object.fromEntries(RECIPES.map(recipe => [recipe.id, recipe]));
export const costLabel = cost => Object.entries(cost).map(([item, count]) => count + ' ' + ITEMS[item].name.toLowerCase()).join(' + ');

export function canPay(game, cost) {
  return Object.entries(cost).every(([item, count]) => game.inventory[item] >= count);
}
