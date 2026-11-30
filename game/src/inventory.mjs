export const ITEMS = {
  wood: 'Wood', stone: 'Stone', berries: 'Berries',
  campfire: 'Campfire', wall: 'Wooden wall', spear: 'Flint spear',
};
export const SLOTS = Object.keys(ITEMS);
export const RECIPES = [
  { item: 'campfire', cost: { wood: 4, stone: 2 }, detail: 'Light and shelter through the night' },
  { item: 'wall', cost: { wood: 3 }, detail: 'Blocks creatures and foot traffic' },
  { item: 'spear', cost: { wood: 3, stone: 3 }, detail: 'Increases attack reach and damage' },
];

export function createInventory() {
  return Object.fromEntries(SLOTS.map(item => [item, 0]));
}

export function canCraft(inventory, recipe) {
  return Boolean(recipe) && Object.entries(recipe.cost).every(([item, count]) => inventory[item] >= count);
}

export function craftItem(inventory, item) {
  const recipe = RECIPES.find(candidate => candidate.item === item);
  if (!canCraft(inventory, recipe)) return false;
  for (const [material, count] of Object.entries(recipe.cost)) inventory[material] -= count;
  inventory[item]++;
  return true;
}
