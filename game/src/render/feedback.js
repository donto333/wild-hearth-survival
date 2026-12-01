import { hash, TAU } from '../core/math.mjs';
import { line, oval } from './ink.js';

export function createFeedback() {
  return { particles: [], labels: [], shake: 0, serial: 0 };
}

const IMPACTS = {
  wood: 8, stone: 8, food: 8, resin: 10, hit: 11, hurt: 13, defeat: 17, build: 12,
  feed: 12, repair: 9, flare: 52, snare: 12, break: 18, craft: 10, heal: 12, roast: 10,
};

export function readEvents(game, feedback, sound) {
  for (const event of game.events.splice(0)) {
    const count = IMPACTS[event.kind] ?? 0;
    const hit = event.kind === 'hit';
    const spread = event.kind === 'flare' ? 270 : hit ? 200 : 105;
    for (let i = 0; i < count; i++) {
      const serial = ++feedback.serial;
      const angle = hash(serial, 26) * TAU;
      const speed = 25 + hash(serial, 17) * spread;
      const side = Math.cos(angle) < 0 ? -1 : 1;
      feedback.particles.push({
        x: event.x + (event.kind === 'resin' ? side * 35 : 0),
        y: event.y - (hit ? 13 : 6), vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 13, life: 0.28 + hash(serial, 32) * 0.59,
        color: hit ? '#fff6db' : event.color, spark: hit, size: 1.3 + hash(serial, 8) * 2.7,
      });
    }
    if (event.text) {
      const previous = feedback.labels.at(-1);
      const amber = event.kind === 'resin';
      if (amber && previous?.amber && previous.x === event.x && previous.y === event.y) {
        previous.text = '+' + ++previous.amber + ' amber';
        previous.life = 1.28;
      } else {
        feedback.labels.push({ x: event.x, y: event.y, lift: 43, feed: event.kind === 'feed', text: amber ? '+1 amber' : event.text,
          amber: amber ? 1 : 0, color: hit ? '#fff0ae' : event.color, size: hit ? 23 : 17,
          life: event.kind === 'charge' ? 0.82 : 1.28 });
      }
    }
    if (event.kind === 'hit' || event.kind === 'hurt' || event.kind === 'flare') {
      feedback.shake = Math.max(feedback.shake, event.kind === 'hit' ? 2.9 : 5.2);
    }
    sound?.play(event.kind);
  }
}

export function stepFeedback(feedback, dt) {
  feedback.shake *= Math.exp(-dt * 11);
  for (const mote of feedback.particles) {
    mote.x += mote.vx * dt;
    mote.y += mote.vy * dt;
    mote.vy += 49 * dt;
    mote.life -= dt;
  }
  for (const label of feedback.labels) {
    label.lift += dt * 28;
    label.life -= dt;
  }
  feedback.particles = feedback.particles.filter(mote => mote.life > 0);
  feedback.labels = feedback.labels.filter(label => label.life > 0);
}

export function drawParticles(ctx, feedback) {
  ctx.save();
  for (const mote of feedback.particles) {
    ctx.globalAlpha = Math.min(1, mote.life * 3.5);
    if (mote.spark) {
      line(ctx, [[mote.x, mote.y], [mote.x - mote.vx * 0.062, mote.y - mote.vy * 0.062]], mote.color, mote.size);
    } else oval(ctx, mote.x, mote.y, mote.size, mote.size, mote.color);
  }
  ctx.restore();
}

