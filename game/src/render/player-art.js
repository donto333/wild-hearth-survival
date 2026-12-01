import { WEAPONS } from '../survival/actions.mjs';
import { rect, turned, union } from './geometry.js';
import { line, oval, polygon } from './ink.js';

const SCALE = 1.13;
const BODY = rect(-29, -42, 52, 55);

function weaponPose(player, knife) {
  const progress = player.swing ? 1 - player.swing / 0.24 : 0;
  const side = Math.cos(player.facing) < 0 ? -1 : 1;
  if (!knife && !player.swing) return { progress, angle: -Math.PI / 2, grip: side * 31 - 7, lift: -3, scale: 0.66 };
  return {
    progress,
    angle: player.swing ? player.swingAngle - 0.75 + progress * 1.5 : player.facing,
    grip: 0,
    scale: 1,
    lift: player.swing ? 0 : -11,
  };
}

export function playerBounds(game) {
  const knife = game.weapon === 'knife';
  const { angle, grip, lift, scale } = weaponPose(game.player, knife);
  const blade = turned(knife ? rect(9, 4, 29, 12) : rect(-22, 1, 79, 17), angle);
  const box = union(BODY, rect(blade.x * scale + grip, blade.y * scale + lift, blade.w * scale, blade.h * scale));
  return rect(box.x * SCALE, box.y * SCALE, box.w * SCALE, box.h * SCALE);
}

export function swingBounds(game) {
  const { angle } = weaponPose(game.player, game.weapon === 'knife');
  const reach = WEAPONS[game.weapon].reach * 0.73 + 4;
  const box = turned(rect(reach * 0.59, -reach * 0.73, reach * 0.41, reach * 1.10), angle);
  return rect(box.x * SCALE, box.y * SCALE, box.w * SCALE, box.h * SCALE);
}

function weapon(ctx, id) {
  if (id === 'knife') {
    line(ctx, [[12, 8], [23, 9]], '#936743', 5);
    polygon(ctx, [[22, 6], [36, 8], [24, 13]], '#f8dfaa', '#fff0c9', 1.5);
    return;
  }
  line(ctx, [[-19, 13], [45, 10]], '#ffe2a6', 4.4);
  polygon(ctx, [[40, 7], [55, 9], [43, 15]], '#a7cbcc', '#fff2cf', 1.6);
  if (id === 'barbed') {
    polygon(ctx, [[35, 7], [44, 4], [42, 10], [46, 16], [34, 14]], '#ffa95f', '#fff0b4', 1.5);
  }
}

export function drawSurvivor(ctx, game, time) {
  const { player } = game;
  const { progress, angle, grip, lift, scale } = weaponPose(player, game.weapon === 'knife');
  const look = Math.cos(player.facing);
  const stride = Math.sin(player.stride) * Math.min(1, Math.hypot(player.vx, player.vy) / 90) * 5;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.scale(SCALE, SCALE);
  oval(ctx, 0, 4, 22, 9, '#13242bce');
  ctx.save();
  ctx.translate(grip, lift);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  weapon(ctx, game.weapon);
  ctx.restore();
  oval(ctx, -8, 4 + stride * 0.5, 7, 4.5, '#49352f', '#aab9a3', 1.3);
  oval(ctx, 8, 4 - stride * 0.5, 7, 4.5, '#49352f', '#aab9a3', 1.3);
  const tail = -look * 8 + Math.sin(time * 6) * 2;
  polygon(ctx, [[-10, -25], [10, -25], [20, -1], [tail, 7], [tail - 16, 3], [-18, -5]],
    player.flash ? '#d3faf1' : '#0ea396', '#ddffe3', 2.7);
  polygon(ctx, [[-9, -23], [-6, -6], [tail, 5], [13, -1], [8, -22]], '#087773');
  line(ctx, [[-14, -5], [tail, 4], [16, -2]], '#6ff2cf', 2);
  oval(ctx, look * 4, -27, 13, 13, '#0b7476', '#d9fff0', 2.6);
  oval(ctx, look * 7, -26, 9, 9, player.flash ? '#fff4d7' : '#ffc487', '#925c48', 1.5);
  line(ctx, [[look * 4 - 8, -31], [look * 4 - 2, -37], [look * 4 + 7, -35]], '#62edcf', 2);
  oval(ctx, look * 11, -27, 1.7, 1.6, '#412e32');
  oval(ctx, 4, -14, 3, 3, '#ffe3a4');
  if (scale < 1) {
    const hand = grip + 8;
    line(ctx, [[Math.sign(hand) * 16, -10], [hand, -8]], '#57cbb1', 5);
    oval(ctx, hand, -8, 3.4, 3.8, '#ffc487', '#995f48', 1);
  }
  ctx.translate(grip, lift);
  ctx.rotate(angle);
  if (player.swing) {
    const reach = WEAPONS[game.weapon].reach * 0.73;
    ctx.globalAlpha = 0.94 * (1 - progress);
    ctx.beginPath();
    ctx.arc(0, 0, reach, -0.78, 0.33);
    ctx.lineWidth = 8 - progress * 5;
    ctx.strokeStyle = '#f8d89b88';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, reach - 4, -0.64, 0.37);
    ctx.strokeStyle = '#fff0bb';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  ctx.restore();
}
