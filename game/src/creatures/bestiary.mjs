function speciesProfile(name, plural, color, counter, hp, radius, speed, bite) {
  return { name, plural, color, counter, hp, radius, speed, bite };
}

export const SPECIES = {
  skitter: speciesProfile('Skitterling', 'Skitterlings', '#f68c6b', 'Walls & snares', 32, 13, 120, 8),
  ram: speciesProfile('Ramhorn', 'Ramhorns', '#a9c9ed', 'Snare, then spear', 125, 25, 74, 15),
  moth: speciesProfile('Wispmoth', 'Wispmoths', '#e4caff', 'Lure, spear or flare', 45, 15, 105, 3),
  matriarch: speciesProfile('Barnacle Matriarch', 'Barnacle Matriarch', '#ffc77c', 'Dodge, snare & barb', 620, 40, 77, 25),
};

export function makeCreature(kind, point, phase = 0) {
  const species = SPECIES[kind];
  return {
    kind, x: point.x, y: point.y, hp: species.hp, maxHp: species.hp, radius: species.radius,
    phase, facing: 0, flash: 0, stun: 0, chill: 0, bite: 0, kx: 0, ky: 0, inLight: false,
    mode: 'approach', timer: 0, chargeWait: 1, chargeAngle: 0, wall: null, detour: 0,
  };
}
