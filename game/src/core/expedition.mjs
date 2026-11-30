import { distance, mix, seededRandom } from './math.mjs';
import { emit } from './events.mjs';
import { createShell, movePlayer, regrowNodes } from '../world/shell.mjs';
import { makeForecasts, readClock, REGIONS } from '../world/journey.mjs';
import { admitArrivals } from '../creatures/arrivals.mjs';
import { updateCreatures } from '../creatures/night-behavior.mjs';
import { updateHearth } from '../survival/hearth.mjs';
import { updateVitals } from '../survival/vitals.mjs';

export function createGame(seed = 834) {
  return {
    seed, world: createShell(seed), forecasts: makeForecasts(seed), random: seededRandom(seed + 601),
    player: { x: 0, y: 0, vx: 0, vy: 0, health: 100, hunger: 88, facing: 0, eatRest: 0, healRest: 0,
      stride: 0, swing: 0, swingAngle: 0, flash: 0 },
    inventory: { wood: 0, stone: 0, food: 0, resin: 0 },
    creatures: [], arrivals: [], broodNests: [], arrivalIndex: 0, elapsed: 0, clock: readClock(0),
    weapon: 'knife', cooldown: 0, flare: 0, flareRest: 0, hitStop: 0, outcome: 'playing', damageCause: '',
    events: [], stats: { gathered: 0, built: 0, fed: 0, kills: 0, boss: false },
  };
}

function stepPlayer(game, dt, controls) {
  const player = game.player;
  const x = controls.x ?? 0;
  const y = controls.y ?? 0;
  const length = Math.max(1, Math.hypot(x, y));
  const speed = player.hunger > 0 ? 222 : 165;
  const ease = 1 - Math.exp(-dt * 19);
  player.vx = mix(player.vx, x * speed / length, ease);
  player.vy = mix(player.vy, y * speed / length, ease);
  movePlayer(game.world, player, player.vx * dt, player.vy * dt);
  player.stride += Math.hypot(player.vx, player.vy) * dt * 0.072;
  if (controls.aim && distance(player, controls.aim) > 1) {
    player.facing = Math.atan2(controls.aim.y - player.y, controls.aim.x - player.x);
  } else if (x || y) {
    player.facing = Math.atan2(y, x);
  }
  player.flash = Math.max(0, player.flash - dt);
  player.swing = Math.max(0, player.swing - dt);
}

function startDawn(game, clock) {
  game.creatures.length = 0;
  game.broodNests.length = 0;
  game.arrivalIndex = 0;
  regrowNodes(game.world, clock.day);
  emit(game, 'dawn', game.player, clock.region.name);
}

function tick(game, dt, controls) {
  if (game.hitStop > 0) {
    const pause = Math.min(dt, game.hitStop);
    game.hitStop -= pause;
    dt -= pause;
    if (!dt) return;
  }

  const previous = game.clock;
  game.elapsed += dt;
  const clock = game.clock = readClock(game.elapsed);
  if (clock.completed > previous.completed) startDawn(game, clock);
  if (clock.completed >= REGIONS.length) {
    game.outcome = 'victory';
    emit(game, 'victory', game.player);
    return;
  }

  if (clock.dusk && !previous.dusk) emit(game, 'dusk', game.player, 'Approaching dusk');
  if (clock.night && !previous.night) emit(game, 'night', game.player, 'NIGHT ' + clock.day);
  stepPlayer(game, dt, controls);
  game.cooldown = Math.max(0, game.cooldown - dt);
  for (const item of [...game.world.nodes, ...game.world.structures]) {
    if (item.flash) item.flash = Math.max(0, item.flash - dt);
  }
  updateHearth(game, dt, clock);
  updateVitals(game, dt, clock);
  admitArrivals(game, clock);
  updateCreatures(game, dt);
  if (game.player.health <= 0) {
    game.outcome = 'dead';
    emit(game, 'death', game.player);
  }
}

export function stepGame(game, seconds, controls = {}) {
  const slices = Math.ceil(seconds * 30);
  for (let i = 0; i < slices && game.outcome === 'playing'; i++) tick(game, seconds / slices, controls);
}
