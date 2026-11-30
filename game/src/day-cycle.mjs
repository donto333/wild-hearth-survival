import { clamp, smooth } from './math.mjs';

export const DAY_SECONDS = 160;
export const NIGHT_START = 0.62;
export const NIGHT_COUNT = 3;

export function readClock(elapsed) {
  const completed = Math.floor(elapsed / DAY_SECONDS);
  const phase = elapsed / DAY_SECONDS - completed;
  const night = phase >= NIGHT_START;
  const darkness = smooth(clamp((phase - 0.48) / 0.24, 0, 1)) *
    smooth(clamp((1 - phase) / 0.105, 0, 1));
  const period = night ? 'Night' : phase > 0.48 ? 'Dusk' : phase < 0.12 ? 'Dawn' : 'Daylight';
  return { day: Math.min(completed + 1, NIGHT_COUNT), phase, night, darkness, period, completed };
}
