import { SPECIES } from '../creatures/bestiary.mjs';
import { rimPoint, SHELL_X, SHELL_Y } from '../world/shell.mjs';
import { overlaps, withinFrame } from '../render/geometry.js';
import { lettering, oval, polygon } from '../render/ink.js';
import { groupSides } from '../render/warnings.js';
import { panel } from './panels.js';

export function chartBounds(w, h, blocked) {
  const rows = [h - 284, ...blocked.map(b => b.y + b.h + 8)];
  for (const scale of [1, 0.85, 0.72]) {
    const width = 202 * scale;
    const cols = [w - width - 16, 16, ...blocked.map(b => b.x + b.w + 8)];
    for (const y of rows) for (const x of cols) {
      const box = { x, y, w: width, h: 140 * scale };
      if (withinFrame(box, w, h, 16) && !blocked.some(b => overlaps(b, box, 8))) return box;
    }
  }
}

export function drawShellChart(ctx, { world: { structures, hearth }, player, creatures }, waves, { x, y, w }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 202, w / 202);
  panel(ctx, 0, 0, 202, 140);
  lettering(ctx, 'SHELL CHART', 101, 19, 16, { align: 'center' });
  const dot = ({ x, y }, r, color) =>
    oval(ctx, 93 + x / SHELL_X * 73, 81 + y / SHELL_Y * 47, r, r, color, '#242821', 1.2);
  oval(ctx, 93, 81, 73, 47, '#46563c', '#c7a574', 1.6);
  polygon(ctx, [[172, 75], [188, 81], [172, 87]], '#eac385');
  for (const item of structures) dot(item, 2.5, '#c7a477');
  if (hearth) dot(hearth, 3.5, '#ffad63');
  for (const enemy of creatures) if (enemy.hp > 0) dot(enemy, 3.5, SPECIES[enemy.kind].color);
  dot(player, 3, '#fff4cb');
  for (const [side, group] of groupSides(waves)) {
    for (const [i, { kind }] of group.entries()) {
      const offset = (i - (group.length - 1) / 2) * 0.19;
      dot(rimPoint(side, offset, 0.94), 4, SPECIES[kind].color);
    }
  }
  ctx.restore();
}
