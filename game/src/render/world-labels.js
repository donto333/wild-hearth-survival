import { clamp } from '../core/math.mjs';
import { label, plaque, TONES } from '../hud/panels.js';
import { overlaps, rect, withinFrame } from './geometry.js';

export function fitLabels(ctx, entries, blocked, w, h) {
  const labels = [];
  for (const entry of entries) {
    const size = entry.size ?? 17;
    ctx.font = size > 17 ? `900 ${size}px Georgia, serif` : '650 17px system-ui, sans-serif';
    const width = Math.ceil(ctx.measureText(entry.text).width) + 18;
    const height = size + (size > 17 ? 8 : 10);
    const x = clamp(entry.x - width / 2, 8, w - width - 8);
    const beside = Math.ceil(width / 2) + 66;
    const offsets = [[0, 0], [0, -29], [0, 29], [-42, 0], [42, 0],
      [0, -58], [0, 58], [-68, -29], [68, -29], [-68, 29], [68, 29],
      [0, -87], [0, 87], [-beside, 0], [beside, 0], [0, -116], [0, 116], [-144, -36], [144, -36]];
    for (const [dx, dy] of offsets) {
      const bounds = rect(x + dx, entry.y + dy - height / 2, width, height);
      if (!withinFrame(bounds, w, h, 6) || blocked.some(box => overlaps(box, bounds, 5)) ||
          labels.some(other => overlaps(other.bounds, bounds, 5))) continue;
      labels.push({ ...entry, size, bounds });
      break;
    }
  }
  return labels;
}

export function drawWorldLabels(ctx, labels) {
  ctx.save();
  for (const { bounds: { x, y, w, h }, text, color, size, life } of labels) {
    ctx.globalAlpha = life === undefined ? 1 : Math.min(1, life * 3);
    if (size <= 17) plaque(ctx, x, y, w, h, false);
    const style = size > 17 ? { family: 'Georgia, serif', weight: 900, outline: true } : { weight: 650 };
    label(ctx, text, x + w / 2, y + h / 2, size, { align: 'center', color: color ?? TONES.cream, ...style });
  }
  ctx.restore();
}
