import { line, oval, polygon } from './ink.js';

const ink = '#312d27';

export function drawSpear(ctx, length = 36) {
  line(ctx, [[-length / 2, 0], [length / 2 - 5, 0]], ink, 5);
  line(ctx, [[-length / 2, -1], [length / 2 - 5, -1]], '#be8c53', 2);
  polygon(ctx, [[length / 2 + 7, 0], [length / 2 - 9, -6], [length / 2 - 6, 0], [length / 2 - 9, 5]],
    '#cbc4a7', ink, 1.7);
  line(ctx, [[length / 2 - 4, 0], [length / 2 + 4, 0]], '#ece2c0');
}

export function drawSurvivor(ctx, player, spear, elapsed) {
  ctx.save();
  ctx.translate(player.x, player.y);
  oval(ctx, 4, 0, 22, 9, '#30312377');
  const step = player.moving ? Math.sin(player.stride) * 4 : 0;
  const bob = player.moving ? Math.abs(step) / 3 : Math.sin(elapsed * 3) * 0.8;
  const face = Math.cos(player.facing) < 0 ? -1 : 1;
  ctx.scale(face, 1);
  ctx.translate(0, -bob);
  oval(ctx, -7, -2 + step, 6, 5, '#50382e', ink, 2);
  oval(ctx, 8, -2 - step, 6, 5, '#50382e', ink, 2);
  polygon(ctx, [[-13, -20], [-7, -26], [8, -25], [15, -18], [12, -6], [-11, -6]],
    player.flash ? '#f6a485' : '#b76b46', ink, 2.4);
  polygon(ctx, [[-8, -22], [-1, -24], [9, -21], [8, -14], [-6, -14]], '#d8945a');
  line(ctx, [[-10, -11], [11, -11]], '#624436', 3);
  oval(ctx, -11, -16, 6, 9, '#796248', ink, 2);
  oval(ctx, -9, -34, 6, 8, '#b46546', ink, 2);
  oval(ctx, 1, -32, 13, 13, '#d28954', ink, 2.5);
  oval(ctx, 5, -31, 8.5, 7.2, '#f1bb83', '#7b4b36', 1.4);
  line(ctx, [[-7, -37], [-3, -41], [4, -41]], '#f1b36b', 2);
  oval(ctx, 8, -32, 1.3, 1.6, '#392e27');
  polygon(ctx, [[-7, -23], [11, -24], [9, -18], [0, -17], [-4, -12], [-9, -14]],
    '#ead492', '#694931', 1.8);
  oval(ctx, 16, -13, 4.5, 4.5, '#edb986', ink, 1.5);
  if (spear) {
    ctx.translate(20, -15);
    ctx.rotate((face === -1 ? Math.PI - player.facing : player.facing) * 0.45 - 0.45 + player.swing * 4);
    drawSpear(ctx, 44);
  } else if (player.swing) {
    line(ctx, [[17, -14], [27, -19], [36, -28]], '#f7df9c', 2.5);
  }
  ctx.restore();
}

export function drawGloam(ctx, creature, elapsed) {
  ctx.save();
  ctx.translate(creature.x, creature.y);
  oval(ctx, 0, 1, 30, 10, '#201e275f');
  const face = Math.cos(creature.facing) < 0 ? -1 : 1;
  const stride = Math.sin(creature.stride) * 4;
  ctx.scale(face, 1);
  ctx.translate(0, Math.sin(elapsed * 5 + creature.variant * 12) * 1.5);
  const fur = creature.flash ? '#f0a084' : '#3c3941';
  for (const [x, y, shift] of [[-19, -7, stride], [-8, -6, -stride], [12, -7, stride], [19, -7, -stride]]) {
    polygon(ctx, [[x - 5, y - 8], [x + 5, y - 8], [x + shift + 3, y + 7], [x + shift - 5, y + 6]],
      '#353139', '#201f28', 2);
  }
  polygon(ctx, [[-23, -10], [-34, -20], [-24, -19], [-18, -27], [-11, -24], [-5, -31], [2, -25],
    [9, -26], [21, -19], [22, -9], [10, -5], [-13, -6]], fur, '#25232b', 2.6);
  polygon(ctx, [[3, -20], [5, -32], [15, -25], [22, -29], [24, -20], [31, -15], [27, -5], [13, -6], [7, -10]],
    creature.flash ? '#f7bb97' : '#6e6466', '#25232b', 2);
  line(ctx, [[-21, -17], [-14, -22], [-10, -20], [-5, -24]], '#907d7d', 2);
  oval(ctx, 16, -16, 3.8, 2.5, '#ffbd76');
  oval(ctx, 25, -15, 2.9, 2.2, '#ffbd76');
  line(ctx, [[17, -10], [27, -10]], '#2c252b', 1.5);
  polygon(ctx, [[24, -10], [27, -10], [25, -6]], '#ddc9a2');
  ctx.restore();
}
