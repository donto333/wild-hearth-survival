import { clamp, seededRandom } from '../core/math.mjs';

export const DAY_SECONDS = 100;
export const NIGHT_SECONDS = 70;
export const CYCLE = DAY_SECONDS + NIGHT_SECONDS;
export const REGIONS = [
  { name: 'Fern March', day: 'Clear', night: 'Clear', ground: '#68764e', moss: '#94a15b', land: '#526c5c', sky: '#f4d994' },
  { name: 'Siltwater', day: 'Rain', night: 'Rain', ground: '#526c57', moss: '#7caa75', land: '#466571', sky: '#a1c2cb' },
  { name: 'Hollow Reeds', day: 'Fog', night: 'Fog', ground: '#5c7163', moss: '#8eae8c', land: '#657b78', sky: '#cad4ba' },
  { name: 'Rime Shelf', day: 'Clear', night: 'Frost', ground: '#626e75', moss: '#a2b4ac', land: '#627f92', sky: '#c7dfed' },
  { name: 'Breaker Coast', day: 'Rain', night: 'Storm', ground: '#575b6b', moss: '#97a58a', land: '#3d526c', sky: '#d7a3a3' },
];
export const CALVING_SHORE = {
  name: 'Calving Shore', day: 'Clear', night: 'Clear', ground: '#788657', moss: '#b6b971',
  land: '#70a89f', sky: '#ffe2a5',
};
export const SIDES = [
  { name: 'North', short: 'N', angle: -Math.PI / 2 },
  { name: 'East', short: 'E', angle: 0 },
  { name: 'South', short: 'S', angle: Math.PI / 2 },
  { name: 'West', short: 'W', angle: Math.PI },
];

const WAVES = [
  [[8, 'skitter', 1, 0], [24, 'skitter', 2, 0], [46, 'skitter', 2, 0]],
  [[3, 'skitter', 4, 0], [17, 'ram', 1, 0], [43, 'skitter', 4, 1]],
  [[2, 'moth', 3, 1], [5, 'skitter', 5, 0], [23, 'ram', 1, 0], [29, 'moth', 3, 1]],
  [[2, 'skitter', 6, 0], [5, 'ram', 2, 0], [6, 'moth', 4, 1], [17, 'skitter', 6, 2]],
  [[1, 'matriarch', 1, 0], [3, 'moth', 6, 1], [5, 'skitter', 7, 0, true],
    [8, 'ram', 3, 2], [17, 'skitter', 8, 0, true], [18, 'moth', 7, 1], [31, 'ram', 2, 2]],
];

export function makeForecasts(seed) {
  const random = seededRandom(seed + 751);
  return WAVES.map((waves, day) => {
    const shift = Math.floor(random() * SIDES.length);
    const arrivals = waves.map(([at, kind, count, side, brood = false]) =>
      ({ at, kind, count, side: (side + shift) % SIDES.length, brood }));
    return forecastFor(REGIONS[day].night, arrivals);
  });
}

export function forecastFor(weather, arrivals) {
  const groups = [];
  for (const wave of arrivals) {
    const group = groups.find(row => row.kind === wave.kind && row.brood === wave.brood);
    if (group) {
      group.count += wave.count;
      if (!group.sides.includes(wave.side)) group.sides.push(wave.side);
    } else {
      groups.push({ kind: wave.kind, count: wave.count, sides: [wave.side], brood: wave.brood });
    }
  }
  return { weather, arrivals, groups };
}

export function readClock(elapsed) {
  const completed = Math.min(REGIONS.length, Math.floor(elapsed / CYCLE));
  const index = Math.min(completed, REGIONS.length - 1);
  const ended = completed === REGIONS.length;
  const time = ended ? CYCLE : elapsed - index * CYCLE;
  const night = !ended && time >= DAY_SECONDS;
  const dusk = !ended && !night && time >= DAY_SECONDS - 16;
  const region = ended ? CALVING_SHORE : REGIONS[index];
  return {
    index, day: index + 1, completed, region, time, night, dusk,
    weather: night ? region.night : region.day,
    remaining: Math.max(0, (night ? CYCLE : DAY_SECONDS) - time),
    progress: clamp(elapsed / (CYCLE * REGIONS.length), 0, 1),
  };
}
