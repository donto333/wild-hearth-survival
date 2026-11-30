export const SPECIES = {
  skitter: { name: 'Skitterling', plural: 'Skitterlings', color: '#f68c6b', counter: 'Walls & snares', hp: 32, radius: 13, speed: 120, bite: 8 },
  ram: { name: 'Ramhorn', plural: 'Ramhorns', color: '#a9c9ed', counter: 'Snare, then spear', hp: 125, radius: 25, speed: 74, bite: 15 },
  moth: { name: 'Wispmoth', plural: 'Wispmoths', color: '#e4caff', counter: 'Lure, spear or flare', hp: 45, radius: 15, speed: 105, bite: 3 },
  matriarch: { name: 'Barnacle Matriarch', plural: 'Barnacle Matriarch', color: '#ffc77c', counter: 'Dodge, snare & barb', hp: 620, radius: 40, speed: 77, bite: 25 },
};

export function makeCreature(kind, point, phase = 0) {
  const species = SPECIES[kind];
  return {
    kind, x: point.x, y: point.y, hp: species.hp, maxHp: species.hp, radius: species.radius,
    phase, facing: 0, flash: 0, stun: 0, chill: 0, bite: 0, kx: 0, ky: 0, inLight: false,
    mode: 'approach', timer: 0, chargeWait: 1, chargeAngle: 0, wall: null, detour: 0,
  };
}
