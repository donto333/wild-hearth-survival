import { hash, mix, valueNoise } from './math.mjs';
import { riverBank, terrainAt, TILE } from './wilderness.mjs';
import { line, oval, polygon } from './ink.js';

const colors = {
  grass: ['#78864a', '#7c894c', '#818d50', '#829054', '#778449'],
  dirt: ['#a69864', '#aa9c68', '#a39662', '#ab9d6b', '#aa9b65'],
  water: ['#427b78', '#467f7b', '#44807c', '#417977', '#457e79'],
};

function drawShore(ctx, world, top, bottom) {
  const shore = [];
  for (let y = top - 20; y < bottom + 40; y += 12) shore.push([riverBank(world, y), y]);
  polygon(ctx, [[shore[0][0] - 2500, top - 20], ...shore,
    [shore.at(-1)[0] - 2500, shore.at(-1)[1]]], '#467e79');
  for (const [offset, color, width] of [[5, '#c4ad76', 10], [0, '#415952', 3], [-10, '#80a696', 2], [-23, '#639691', 1]]) {
    line(ctx, shore.map(([x, y]) => [x + offset, y]), color, width);
  }
}

function drawGrass(ctx, x, y, roll, shade) {
  if (roll < 0.56) {
    const height = 3 + roll * 12;
    line(ctx, [[x - 5, y - height + 2], [x, y], [x - 1, y - height]], shade, 1.15);
    line(ctx, [[x, y], [x + 5, y - height + 1]], shade, 1.15);
  } else if (roll < 0.66) {
    oval(ctx, x, y, 2.6, 1.7, '#c5ac67');
    oval(ctx, x + 3, y - 4, 1.7, 1.4, '#dfc58c');
  } else {
    line(ctx, [[x - 3, y], [x + 2, y - 1]], shade);
  }
}

export function drawLandscape(ctx, world, view, elapsed) {
  const left = Math.floor(view.left / TILE);
  const right = Math.ceil(view.right / TILE);
  const top = Math.floor(view.top / TILE);
  const bottom = Math.ceil(view.bottom / TILE);
  ctx.fillStyle = '#7d894e';
  ctx.fillRect(view.left - 2, view.top - 2, view.right - view.left + 4, view.bottom - view.top + 4);
  for (let row = top; row <= bottom; row++) {
    for (let col = left; col <= right; col++) {
      const x = col * TILE;
      const y = row * TILE;
      const seed = world.seed;
      for (let patch = 0; patch < 4; patch++) {
        const px = x + (patch % 2) * TILE / 2;
        const py = y + Math.floor(patch / 2) * TILE / 2;
        const tile = terrainAt(world, px + 6, py + 6);
        const colorIndex = Math.floor(valueNoise(px / 71, py / 67, seed + 25) * 5);
        ctx.fillStyle = colors[tile][colorIndex];
        ctx.fillRect(px, py, TILE / 2 + 0.35, TILE / 2 + 0.35);
      }
    }
  }
  if (view.left < -305) drawShore(ctx, world, view.top, view.bottom);
  for (let row = top; row <= bottom; row++) {
    for (let col = left; col <= right; col++) {
      const seed = world.seed;
      const roll = hash(col, row, seed + 18);
      const x = (col + hash(col, row, seed + 47)) * TILE;
      const y = (row + hash(col, row, seed + 83)) * TILE;
      const ground = terrainAt(world, x, y);
      if (ground === 'water') {
        if (roll < 0.64) continue;
        const dx = Math.sin(elapsed * 0.8 + col + row) * 4;
        const length = mix(8, 32, roll);
        line(ctx, [[x + dx, y], [x + dx + length * 0.34, y - 1], [x + dx + length, y]], '#78a39b', roll > 0.9 ? 1.5 : 1);
        if (roll > 0.91) line(ctx, [[x + 3, y + 5], [x + length * 0.64, y + 5]], '#356d6d');
      } else if (ground === 'dirt') {
        oval(ctx, x, y, 1 + roll * 3, 1 + roll, roll < 0.5 ? '#c3ab74' : '#918553');
        if (roll > 0.85) drawGrass(ctx, x + 4, y - 4, 0.3, '#81804f');
      } else {
        drawGrass(ctx, x, y, roll, roll < 0.29 ? '#56663d' : '#a3a565');
      }
    }
  }
}
