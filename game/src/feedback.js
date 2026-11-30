import { ITEMS } from './inventory.mjs';
import { hash, TAU } from './math.mjs';
import { lettering, oval } from './ink.js';

const tint = { gather: '#edc481', strike: '#e8a186', hurt: '#e48a73', eat: '#e7c794', craft: '#fce4a6', place: '#cdb17c' };

export function createFeedback() {
  return { particles: [], labels: [], shake: 0, serial: 0 };
}

export function readEvents(game, feedback, playSound = () => {}) {
  for (const event of game.events.splice(0)) {
    playSound(event.kind, event.item);
    const color = tint[event.kind];
    const serial = ++feedback.serial;
    const count = event.kind === 'hurt' ? 12 : 9;
    if (event.kind === 'hurt' || event.kind === 'strike' || event.kind === 'gather') {
      feedback.shake = event.kind === 'hurt' ? 5 : 2.8;
    }
    for (let i = 0; i < count; i++) {
      const angle = hash(i, serial, game.seed) * TAU;
      const speed = 18 + hash(i, serial, game.seed + 1) * 77;
      feedback.particles.push({
        x: event.x, y: event.y - 16, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed - 30,
        life: 0.25 + hash(serial, i, game.seed + 2) * 0.42, color,
      });
    }
    if (event.kind === 'gather') {
      feedback.labels.push({
        x: event.x + 52, y: event.y - 42, life: 1.25,
        text: `+${event.count} ${ITEMS[event.item].toLowerCase()}`,
      });
    }
  }
}

export function stepFeedback(feedback, seconds) {
  feedback.shake = Math.max(0, feedback.shake - seconds * 18);
  for (const particle of feedback.particles) {
    particle.life -= seconds;
    particle.x += particle.dx * seconds;
    particle.y += particle.dy * seconds;
    particle.dy += 138 * seconds;
  }
  for (const label of feedback.labels) {
    label.life -= seconds;
    label.y -= 29 * seconds;
  }
  feedback.particles = feedback.particles.filter(particle => particle.life > 0);
  feedback.labels = feedback.labels.filter(label => label.life > 0);
}

export function drawParticles(ctx, feedback) {
  for (const particle of feedback.particles) {
    ctx.globalAlpha = Math.min(1, particle.life * 3);
    oval(ctx, particle.x, particle.y, 2.8, 1.8, particle.color, '#614836', 0.85);
  }
  ctx.globalAlpha = 1;
}

export function drawFloatingLabels(ctx, feedback) {
  for (const label of feedback.labels) {
    ctx.globalAlpha = Math.min(1, label.life * 2);
    lettering(ctx, label.text, label.x, label.y, 25, { color: '#ffdf99', align: 'center', outline: true });
  }
  ctx.globalAlpha = 1;
}
