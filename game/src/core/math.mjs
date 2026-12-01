export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const angleBetween = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);
export const mix = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;

export function decayTimers(actor, dt, ...timers) {
  for (const timer of timers) actor[timer] = Math.max(0, actor[timer] - dt);
}

export function hash(x, y, seed = 0) {
  let n = Math.imul(x ^ seed, 0x1b873593) ^ Math.imul(y, 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}

export function seededRandom(seed) {
  let step = 0;
  return () => hash(++step, 127, seed);
}

