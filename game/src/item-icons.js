import { line, oval, polygon } from './ink.js';
import { drawSpear } from './character-art.js';
import { drawFlame, drawLog, drawStructure } from './structure-art.js';

export function drawItem(ctx, item, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (item === 'wood') {
    drawLog(ctx, 1, 6, -0.32);
    drawLog(ctx, -1, -2, -0.44, 32);
  } else if (item === 'stone') {
    polygon(ctx, [[-17, 7], [-15, -4], [-5, -12], [7, -14], [15, -6], [18, 6], [8, 11], [-9, 11]],
      '#aaa991', '#3d4338', 2);
    polygon(ctx, [[-15, 5], [-9, -5], [-3, -7], [7, -13], [11, -7], [1, 0]], '#d6c9a8');
    line(ctx, [[-12, 6], [-4, 5], [1, 1], [14, -5]], '#697166', 2);
  } else if (item === 'berries') {
    polygon(ctx, [[-12, -10], [1, -9], [12, -16], [13, -9], [7, -3], [-2, -3]],
      '#8ba15f', '#44573b', 1.5);
    for (const [bx, by] of [[-7, 0], [7, 2], [-1, 8]]) {
      oval(ctx, bx, by, 7, 7, '#c46b64', '#653b43', 2);
      oval(ctx, bx - 2, by - 2, 2, 1.5, '#f4ad95');
    }
  } else if (item === 'campfire') {
    drawLog(ctx, 0, 9, 0.23);
    drawLog(ctx, 0, 8, -0.21);
    ctx.scale(0.67, 0.67);
    drawFlame(ctx, 0, 8, 1);
  } else if (item === 'wall') {
    ctx.scale(0.65, 0.65);
    drawStructure(ctx, { kind: 'wall', x: 0, y: 17 }, 0);
  } else if (item === 'spear') {
    ctx.rotate(-0.73);
    drawSpear(ctx, 36);
  }
  ctx.restore();
}
