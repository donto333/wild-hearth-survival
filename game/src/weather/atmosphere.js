import { hash, clamp } from '../core/math.mjs';
import { lightRadius } from '../survival/hearth.mjs';
import { fillRect, line, oval, paintPath, radialGradient } from '../render/ink.js';

function radialOval(ctx, x, y, radius, stops) {
  oval(ctx, x, y, radius, radius, radialGradient(ctx, x, y, 0, radius, stops));
}

export function stormFlash(time) {
  const phase = (time + 1.66) % 12.9;
  return phase < 0.12 ? 0.32 * (1 - phase / 0.12) :
    phase > 0.21 && phase < 0.43 ? 0.16 * (1 - (phase - 0.21) / 0.22) : 0;
}

function drawMist(mask, game, time, w, h, zoom, project) {
  fillRect(mask, 0, 0, w, h, game.clock.night ? '#879b9abf' : '#ccd9bed3');
  for (let i = 0; i < 12; i++) {
    const x = ((hash(i, 76) * (w + 580) + time * (19 + i % 5)) % (w + 580)) - 290;
    const y = hash(i, 84) * h;
    const r = 170 + hash(i, 75) * 145;
    oval(mask, x, y, r, r * 0.37, radialGradient(mask, x, y, 0, r * 0.68, [[0, '#d3e0d142'], [1, '#d3e0d100']]));
  }
  mask.globalCompositeOperation = 'destination-out';
  const { x, y } = project(game.player);
  radialOval(mask, x, y, 186 * zoom, [[0, '#000f'], [0.45, '#000f'], [1, '#0000']]);
  drawBeacons(mask, game, zoom, project, true);
}

function drawBeacons(ctx, game, zoom, project, cutout = false) {
  const hearth = game.world.hearth;
  const radius = lightRadius(game) * zoom;
  if (radius && cutout) {
    const { x, y } = project(hearth);
    const r = game.clock.weather === 'Storm' ? radius * 0.8 : radius;
    radialOval(ctx, x, y, r, [[0, '#000f'], [0.32, '#000e'], [0.72, '#0007'], [1, '#0000']]);
  } else if (radius) {
    const { x, y } = project(hearth);
    const strength = game.flare > 0 ? '#ffab5298' : '#ffbc447a';
    radialOval(ctx, x, y, radius, [[0, strength], [0.57, '#ffbd631e'], [1, '#ffba6800']]);
    if (game.clock.night) {
      ctx.save();
      ctx.setLineDash([3, 8]);
      oval(ctx, x, y, radius, radius, null, '#ffdb9490', 1.7);
      ctx.restore();
    }
    if (game.flare > 0) {
      const progress = 1 - game.flare / 2.15;
      const ring = (43 + progress * 421) * zoom;
      oval(ctx, x, y, ring, ring, null, 'rgba(255,216,142,' + (1 - progress) * 0.86 + ')', 5 - progress * 4);
    }
  }
  for (const item of game.world.structures) {
    if (item.kind !== 'lantern') continue;
    const { x, y } = project(item);
    if (cutout) radialOval(ctx, x, y, 110 * zoom, [[0, '#000f'], [0.46, '#000d'], [1, '#0000']]);
    else radialOval(ctx, x, y - 20 * zoom, 94 * zoom, [[0, '#d999ed65'], [1, '#d59aef00']]);
  }
}

export function drawLighting(ctx, mask, game, camera, toScreen, w, h, time, title = false, cover = false) {
  const { night, dusk, weather, time: phase, remaining } = game.clock;
  const { zoom } = camera;
  const project = point => toScreen(point, camera, w, h);
  mask.save();
  mask.clearRect(0, 0, w, h);
  if (night || dusk) {
    mask.globalAlpha = night ? clamp((phase - 91) / 15, 0.62, 1) : (16 - remaining) / 18;
    const tint = dusk ? '#ed682881' : weather === 'Frost' ? '#253e86a0' : weather === 'Storm' ? '#151337e8' : '#102857ae';
    fillRect(mask, 0, 0, w, h, tint);
    mask.globalAlpha = 1;
    mask.globalCompositeOperation = 'destination-out';
    drawBeacons(mask, game, zoom, project, true);
    if (cover) {
      const { x, y } = project({ x: 1000, y: -97 });
      radialOval(mask, x, y, 325 * zoom, [[0, '#000e'], [0.54, '#000c'], [1, '#0000']]);
    }
  }
  if (weather === 'Fog') {
    mask.globalCompositeOperation = 'source-over';
    drawMist(mask, game, time, w, h, zoom, project);
  }
  mask.restore();
  ctx.drawImage(mask.canvas, 0, 0, w, h);
  if (!night && !dusk && weather === 'Clear' && !title) {
    fillRect(ctx, 0, 0, w, h, '#ffdc8120');
  }
  drawBeacons(ctx, game, zoom, project);
}

function fallingRain(ctx, time, w, h, storm) {
  const wind = storm ? 142 + Math.sin(time * 1.7) * 44 : 55;
  const count = storm ? 215 : 126;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const speed = 390 + hash(i, 27) * 315;
    const x = ((hash(i, 8) * (w + 100) - time * wind) % (w + 100) + w + 100) % (w + 100) - 45;
    const y = (hash(i, 17) * (h + 40) + time * speed) % (h + 40) - 20;
    const length = (storm ? 24 : 14) + hash(i, 43) * 18;
    ctx.moveTo(x, y);
    ctx.lineTo(x - length * wind / 325, y + length);
  }
  paintPath(ctx, null, storm ? '#d9d8ef96' : '#d4e8e57c', storm ? 1.55 : 1.1);
}

function fallingSnow(ctx, time, w, h) {
  for (let i = 0; i < 102; i++) {
    const x = (hash(i, 80) * (w + 80) + time * 19) % (w + 80) + Math.sin(time * 1.5 + i) * 21 - 40;
    const y = (hash(i, 32) * h + time * (22 + hash(i, 6) * 25)) % h;
    const size = 0.9 + hash(i, 9) * 2.3;
    oval(ctx, x, y, size, size, i % 4 ? '#eaf5e7b0' : '#f5fffb');
  }
  ctx.fillStyle = radialGradient(ctx, w / 2, h / 2, 0, Math.max(w, h) * 0.53,
    [[0, '#cef2ff00'], [0.65, '#cef2ff00'], [1, '#c9ebff4a']]);
  ctx.fillRect(0, 0, w, h);
}

export function boltBounds(game, time, w, h) {
  if (game.clock.weather !== 'Storm' || !stormFlash(time)) return null;
  return { x: 82, y: 244, w: 122, h: h * 0.22 };
}

export function drawWeather(ctx, game, time, w, h) {
  const weather = game.clock.weather;
  if (weather === 'Rain' || weather === 'Storm') fallingRain(ctx, time, w, h, weather === 'Storm');
  if (weather === 'Frost') fallingSnow(ctx, time, w, h);
  const site = boltBounds(game, time, w, h);
  if (!site) return;
  const flash = stormFlash(time);
  const x = site.x + site.w * 0.55;
  const y = site.y + 10;
  const drop = site.h - 20;
  const bolt = [[x + 25, y], [x - 14, y + drop * 0.43], [x + 13, y + drop * 0.39],
    [x - 27, y + drop * 0.74], [x - 5, y + drop * 0.67], [x - 43, y + drop]];
  ctx.save();
  ctx.globalAlpha = Math.min(1, flash * 4);
  oval(ctx, x - 8, y + drop * 0.46, 88, drop * 0.73,
    radialGradient(ctx, x - 8, y + drop * 0.46, 0, 88, [[0, '#8e8aff55'], [1, '#8e8aff00']]));
  line(ctx, bolt, '#8b85ffa0', 13);
  line(ctx, bolt, '#e8f0ff', 4);
  line(ctx, [bolt[3], [x + 11, y + drop * 0.82], [x + 23, y + drop * 0.95]], '#bacbff', 2);
  ctx.restore();
}
