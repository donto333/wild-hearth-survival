import { upcomingWaves } from '../creatures/arrivals.mjs';
import { SPECIES } from '../creatures/bestiary.mjs';
import { DAY_SECONDS, SIDES } from '../world/journey.mjs';
import { rimPoint } from '../world/shell.mjs';
import { clamp, distance } from '../core/math.mjs';
import { box, lettering, line, polygon } from './ink.js';
import { creatureIcon } from './creature-art.js';

export function signaledWaves(game) {
  const { clock } = game;
  const waves = upcomingWaves(game, clock);
  if (clock.dusk) return waves;
  if (!clock.night) return [];
  return waves.filter(wave => wave.at - (clock.time - DAY_SECONDS) <= 12);
}

const ICON_SCALE = { skitter: 0.64, ram: 0.38, moth: 0.47, matriarch: 0.26 };

export function groupSides(waves) {
  const sides = new Map();
  for (const wave of waves) {
    if (!sides.has(wave.side)) sides.set(wave.side, []);
    const group = sides.get(wave.side);
    const kind = group.find(row => row.kind === wave.kind);
    if (kind) kind.count += wave.count;
    else group.push({ kind: wave.kind, count: wave.count });
  }
  return sides;
}

export function drawRimSignals(ctx, waves) {
  for (const [side, group] of groupSides(waves)) {
    for (const [i, row] of group.entries()) {
      const point = rimPoint(side, (i - (group.length - 1) / 2) * 0.17, 0.99);
      const color = SPECIES[row.kind].color;
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(SIDES[side].angle);
      line(ctx, [[-34, -11], [-45, 0], [-34, 11]], '#ffcd85', 4);
      ctx.rotate(-SIDES[side].angle);
      box(ctx, -32, -21, 64, 42, 4, '#28231f', '#ffcd85', 2);
      lettering(ctx, 'INCOMING', 0, -11, 11, { color: '#ffcd85', align: 'center' });
      creatureIcon(ctx, row.kind, -10, 8, ICON_SCALE[row.kind]);
      lettering(ctx, row.count, 16, 8, 16, { color, align: 'center' });
      ctx.restore();
    }
  }
}

export function edgeSignals(game, waves, project, w, h) {
  const sides = groupSides(waves);
  const visibleEnemies = game.creatures.filter(enemy => enemy.hp > 0 && distance(enemy, game.player) < 640);
  for (const enemy of visibleEnemies) {
    const p = project(enemy);
    if (p.x > 30 && p.x < w - 30 && p.y > 50 && p.y < h - 120) continue;
    const side = Math.abs(p.x - w / 2) > Math.abs(p.y - h / 2) ? (p.x > w / 2 ? 1 : 3) : (p.y > h / 2 ? 2 : 0);
    if (!sides.has(side)) sides.set(side, [{ kind: enemy.kind, count: 1 }]);
  }

  return [...sides].map(([side, rows]) => {
    const mid = project(rimPoint(side, 0, 0.89));
    const length = 50 + rows.length * 47;
    const x = side === 1 ? w - length - 23 : side === 3 ? 23 : clamp(mid.x - length / 2, 275, w - length - 353);
    const y = side === 0 ? 153 : side === 2 ? h - 175 : clamp(mid.y - 22, 252, h - 182);
    return { side, rows, length, x, y, bounds: { x: x + 2, y: y - 1, w: length + 5, h: 42 } };
  });
}

export function drawEdgeSignals(ctx, signals) {
  for (const { side, rows, length, x, y } of signals) {
    const arrow = SIDES[side].angle;
    ctx.save();
    ctx.translate(x + 18, y + 20);
    ctx.rotate(arrow);
    polygon(ctx, [[-12, -12], [11, 0], [-12, 12], [-7, 0]], '#d7a567', '#ffdb97', 1.6);
    ctx.restore();
    box(ctx, x + 33, y, length - 27, 40, 8, '#252921eb', '#a48458', 1.7);
    lettering(ctx, SIDES[side].short, x + 46, y + 20, 16, { align: 'center' });
    for (const [i, row] of rows.entries()) {
      const px = x + 67 + i * 48;
      creatureIcon(ctx, row.kind, px, y + 20, ICON_SCALE[row.kind]);
      lettering(ctx, row.count, px + 16, y + 20, 16, { color: SPECIES[row.kind].color });
    }
  }
}
