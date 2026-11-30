import { hash } from './math.mjs';
import { box, line, oval, polygon } from './ink.js';

export function drawLog(ctx, x, y, angle, length = 29) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  box(ctx, -length / 2, -5.5, length, 11, 4, '#91623f', '#44392b', 2);
  line(ctx, [[-length / 2 + 7, -2], [length / 2 - 4, -2]], '#c08a53', 1.7);
  oval(ctx, -length / 2 + 1, 0, 4.7, 5.5, '#d6a66c', '#624631', 1.5);
  oval(ctx, -length / 2 + 1, 0, 2.2, 2.6, null, '#a77849', 1);
  ctx.restore();
}

export function drawFlame(ctx, x, y, time) {
  const lean = Math.sin(time * 9) * 4;
  const tip = Math.cos(time * 12) * 5;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.bezierCurveTo(-24, -14, -8, -17, -9, -29);
  ctx.quadraticCurveTo(-3, -27, -2, -19);
  ctx.quadraticCurveTo(7, -30, lean, -42 + tip);
  ctx.bezierCurveTo(18, -31, 24, -8, 12, 0);
  ctx.closePath();
  ctx.fillStyle = '#e96838';
  ctx.fill();
  ctx.strokeStyle = '#ad5030';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.quadraticCurveTo(-13, -10, -5, -17);
  ctx.quadraticCurveTo(-1, -13, 4, -28 + tip / 2);
  ctx.quadraticCurveTo(19, -12, 9, 0);
  ctx.closePath();
  ctx.fillStyle = '#ffc264';
  ctx.fill();
  oval(ctx, 0, -2, 6, 7, '#fff1ae');
  ctx.restore();
}

function drawCampfire(ctx, time) {
  oval(ctx, 0, 2, 32, 12, '#483f2c66');
  oval(ctx, 0, -1, 24, 13, '#674b35', '#3e392c', 2);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    oval(ctx, Math.cos(angle) * 23, Math.sin(angle) * 10, 6, 4.3, '#b9a07a', '#5f5646', 1.5);
  }
  drawLog(ctx, 1, -1, -0.28, 29);
  drawLog(ctx, -1, -3, 0.31, 27);
  drawFlame(ctx, 0, -3, time);
  for (let i = 0; i < 6; i++) {
    const flight = (time * (0.29 + i * 0.011) + i * 0.21) % 1;
    ctx.globalAlpha = 1 - flight;
    oval(ctx, Math.sin(i + flight * 6) * flight * 31, -22 - flight * 59,
      2.3 - flight * 1.3, 2.2 - flight, i % 2 ? '#ffd985' : '#f18a50');
  }
  ctx.globalAlpha = 1;
}

function drawFence(ctx) {
  oval(ctx, 3, 2, 31, 10, '#403e295e');
  for (let i = 0; i < 5; i++) {
    const x = i * 10 - 25;
    const tip = -33 - hash(i, 10) * 9;
    polygon(ctx, [[x, 1], [x, tip + 7], [x + 5, tip], [x + 10, tip + 7], [x + 10, 2]],
      i % 2 ? '#8e633e' : '#a5754a', '#46392b', 1.7);
    line(ctx, [[x + 3, tip + 9], [x + 4, -1]], '#ce985c', 1);
  }
  for (const y of [-23, -10]) {
    box(ctx, -26, y, 52, 5, 1, '#bd8c56', '#5e4631', 1.3);
    for (const x of [-20, 0, 20]) oval(ctx, x, y + 2.5, 1.1, 1.1, '#5b442f');
  }
}

export function drawStructure(ctx, entity, time) {
  ctx.save();
  ctx.translate(entity.x, entity.y);
  if (entity.kind === 'campfire') drawCampfire(ctx, time);
  else drawFence(ctx);
  ctx.restore();
}
