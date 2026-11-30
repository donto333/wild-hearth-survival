import { hash } from './math.mjs';
import { line, oval, polygon } from './ink.js';

const edge = '#343d29';

function drawPine(ctx, variation, depleted) {
  oval(ctx, 13, 4, depleted ? 17 : 36, depleted ? 8 : 13, '#35422b66');
  const top = depleted ? -9 : -31;
  polygon(ctx, [[-8, 2], [-6, top], [6, top - 1], [9, 2], [3, 8], [-5, 7]], '#825d3e', edge, 2.4);
  line(ctx, [[-2, 3], [0, top + 7]], '#b38658', 2);
  if (depleted) {
    oval(ctx, 0, -9, 9, 4.5, '#be9561', edge);
    oval(ctx, 0, -9, 4, 2, null, '#8a623f', 1);
    return;
  }
  const lean = (variation - 0.5) * 12;
  for (let layer = 0; layer < 3; layer++) {
    const extent = [33, 28, 22][layer];
    const y = -20 - layer * 19;
    const peak = y - 35 - layer * 2;
    polygon(ctx, [[lean, peak], [extent * 0.69, y - 12], [extent, y - 3],
      [extent * 0.67, y + 3], [extent * 0.14, y + 1], [0, y + 6],
      [-extent * 0.48, y + 2], [-extent, y + 1], [-extent * 0.68, y - 11]],
    ['#425c3a', '#4e6840', '#5d7749'][layer], edge, 2.3);
    polygon(ctx, [[lean, peak + 4], [-extent * 0.22, y - 7], [-extent * 0.87, y - 1], [-extent * 0.46, y - 11]],
      ['#607747', '#69804d', '#7a9058'][layer]);
    line(ctx, [[-extent * 0.48, y - 5], [-extent * 0.2, y - 11], [lean - 2, peak + 10]], '#9ca867aa', 1.5);
    line(ctx, [[extent * 0.17, y - 4], [extent * 0.42, y - 7], [extent * 0.65, y - 5]], '#384f35', 1.5);
  }
}

function drawFlint(ctx, depleted) {
  oval(ctx, 3, 3, 28, 10, '#35422b60');
  if (depleted) {
    for (const [x, y] of [[-9, -3], [7, 3], [14, -4]]) {
      polygon(ctx, [[x - 5, y], [x, y - 6], [x + 5, y - 1], [x + 2, y + 3]], '#959483', edge);
    }
    return;
  }
  polygon(ctx, [[-28, -4], [-21, -17], [-10, -26], [9, -30], [23, -20], [28, -5], [16, 5], [-17, 6]], '#787e75', '#41483a', 2.4);
  polygon(ctx, [[-25, -5], [-18, -16], [-8, -24], [9, -28], [18, -19], [4, -10], [-9, -8]], '#acac92');
  polygon(ctx, [[4, -10], [19, -19], [25, -7], [15, 2], [5, 2]], '#666f66');
  line(ctx, [[-19, -13], [-10, -18], [-3, -18], [5, -23]], '#c6c4a7', 1.6);
  line(ctx, [[-11, -8], [-7, -3], [1, -4]], '#515f55', 1.4);
  oval(ctx, -20, 2, 4, 1.6, '#788750');
  oval(ctx, 13, 0, 5, 1.4, '#89925c');
}

function drawBramble(ctx, variation, depleted) {
  oval(ctx, 2, 3, 23, 8, '#35422b60');
  for (const [x, y, r] of [[-13, -8, 10], [12, -9, 11], [-6, -17, 12], [7, -19, 10], [1, -6, 12]]) {
    oval(ctx, x, y, r, r * 0.74, depleted ? '#596540' : '#526c43', edge, 1.7);
    line(ctx, [[x - 4, y + 1], [x, y - 3], [x + 3, y - 3]], '#8fa165', 1.5);
  }
  if (depleted) return;
  for (let berry = 0; berry < 9; berry++) {
    const x = hash(berry, 4, variation * 1000) * 32 - 16;
    const y = -5 - hash(berry, 7, variation * 1000) * 18;
    oval(ctx, x, y, 3.7, 3.4, '#6b3544');
    oval(ctx, x - 0.5, y - 0.8, 2.5, 2.4, '#de7569');
    oval(ctx, x - 1.1, y - 1.6, 0.8, 0.7, '#f6b499');
  }
}

export function drawResource(ctx, entity) {
  ctx.save();
  const shiver = entity.flash ? Math.sin(entity.flash * 120) * 4 : 0;
  ctx.translate(entity.x + shiver, entity.y);
  if (entity.flash) ctx.filter = 'brightness(1.45)';
  ctx.scale(0.86 + entity.variant * 0.27, 0.86 + entity.variant * 0.27);
  if (entity.kind === 'tree') drawPine(ctx, entity.variant, entity.hits === 0);
  if (entity.kind === 'rock') drawFlint(ctx, entity.hits === 0);
  if (entity.kind === 'bush') drawBramble(ctx, entity.variant, entity.hits === 0);
  ctx.restore();
}
