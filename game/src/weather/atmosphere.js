import { hash, clamp } from '../core/math.mjs';
import { lightRadius } from '../survival/hearth.mjs';
import { line, oval } from '../render/ink.js';

function radial(ctx, x, y, radius, stops) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  for (const [offset, color] of stops) glow.addColorStop(offset, color);
  return glow;
}

export function stormFlash(time) {
  const phase = (time + 1.66) % 12.9;
  return phase < 0.12 ? 0.32 * (1 - phase / 0.12) :
    phase > 0.21 && phase < 0.43 ? 0.16 * (1 - (phase - 0.21) / 0.22) : 0;
}

function beaconHoles(mask, game, camera, project, w, h) {
  const hearth = game.world.hearth;
  const radius = lightRadius(game) * camera.zoom;
  if (radius) {
    const p = project(hearth, camera, w, h);
    const r = game.clock.weather === 'Storm' ? radius * 0.8 : radius;
    oval(mask, p.x, p.y, r, r, radial(mask, p.x, p.y, r,
      [[0, '#000f'], [0.32, '#000e'], [0.72, '#0007'], [1, '#0000']]));
  }
  for (const item of game.world.structures) {
    if (item.kind !== 'lantern') continue;
    const p = project(item, camera, w, h);
    const r = 110 * camera.zoom;
    oval(mask, p.x, p.y, r, r, radial(mask, p.x, p.y, r,
      [[0, '#000f'], [0.46, '#000d'], [1, '#0000']]));
  }
}

function drawMist(mask, game, time, w, h, camera, project) {
  mask.fillStyle = game.clock.night ? '#879b9abf' : '#ccd9bed3';
  mask.fillRect(0, 0, w, h);
  const p = project(game.player, camera, w, h);
  for (let i = 0; i < 12; i++) {
    const x = ((hash(i, 76) * (w + 580) + time * (19 + i % 5)) % (w + 580)) - 290;
    const y = hash(i, 84) * h;
    const r = 170 + hash(i, 75) * 145;
    oval(mask, x, y, r, r * 0.37, radial(mask, x, y, r * 0.68, [[0, '#d3e0d142'], [1, '#d3e0d100']]));
  }
  mask.globalCompositeOperation = 'destination-out';
  const r = 186 * camera.zoom;
  oval(mask, p.x, p.y, r, r, radial(mask, p.x, p.y, r, [[0, '#000f'], [0.45, '#000f'], [1, '#0000']]));
  beaconHoles(mask, game, camera, project, w, h);
}

function lightGlows(ctx, game, camera, project, w, h) {
  const hearth = game.world.hearth;
  const radius = lightRadius(game) * camera.zoom;
  if (radius) {
    const p = project(hearth, camera, w, h);
    const strength = game.flare > 0 ? '#ffab5298' : '#ffbc447a';
    oval(ctx, p.x, p.y, radius, radius, radial(ctx, p.x, p.y, radius,
      [[0, strength], [0.57, '#ffbd631e'], [1, '#ffba6800']]));
    if (game.clock.night) {
      ctx.save();
      ctx.setLineDash([3, 8]);
      oval(ctx, p.x, p.y, radius, radius, null, '#ffdb9490', 1.7);
      ctx.restore();
    }
    if (game.flare > 0) {
      const progress = 1 - game.flare / 2.15;
      const ring = (43 + progress * 421) * camera.zoom;
      oval(ctx, p.x, p.y, ring, ring, null, 'rgba(255,216,142,' + (1 - progress) * 0.86 + ')', 5 - progress * 4);
    }
  }
  for (const item of game.world.structures) {
    if (item.kind !== 'lantern') continue;
    const p = project(item, camera, w, h);
    const radius = 94 * camera.zoom;
    oval(ctx, p.x, p.y - 20 * camera.zoom, radius, radius,
      radial(ctx, p.x, p.y - 20 * camera.zoom, radius, [[0, '#d999ed65'], [1, '#d59aef00']]));
  }
}

export function drawLighting(ctx, mask, game, camera, project, w, h, time, title = false, cover = false) {
  const { clock } = game;
  mask.save();
  mask.clearRect(0, 0, w, h);
  if (clock.night || clock.dusk) {
    const frost = clock.weather === 'Frost';
    const storm = clock.weather === 'Storm';
    const strength = clock.night ? clamp((clock.time - 91) / 15, 0.62, 1) : (16 - clock.remaining) / 18;
    mask.globalAlpha = strength;
    mask.fillStyle = clock.dusk ? '#ed682881' : frost ? '#253e86a0' : storm ? '#151337e8' : '#102857ae';
    mask.fillRect(0, 0, w, h);
    mask.globalAlpha = 1;
    mask.globalCompositeOperation = 'destination-out';
    beaconHoles(mask, game, camera, project, w, h);
    if (cover) {
      const { x, y } = project({ x: 1000, y: -97 }, camera, w, h);
      const r = 325 * camera.zoom;
      oval(mask, x, y, r, r, radial(mask, x, y, r, [[0, '#000e'], [0.54, '#000c'], [1, '#0000']]));
    }
  }
  if (clock.weather === 'Fog') {
    mask.globalCompositeOperation = 'source-over';
    drawMist(mask, game, time, w, h, camera, project);
  }
  mask.restore();
  ctx.drawImage(mask.canvas, 0, 0, w, h);
  if (!clock.night && !clock.dusk && clock.weather === 'Clear' && !title) {
    ctx.fillStyle = '#ffdc8120';
    ctx.fillRect(0, 0, w, h);
  }
  lightGlows(ctx, game, camera, project, w, h);
}

function fallingRain(ctx, time, w, h, storm) {
  const wind = storm ? 142 + Math.sin(time * 1.7) * 44 : 55;
  const count = storm ? 215 : 126;
  ctx.strokeStyle = storm ? '#d9d8ef96' : '#d4e8e57c';
  ctx.lineWidth = storm ? 1.55 : 1.1;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const speed = 390 + hash(i, 27) * 315;
    const x = ((hash(i, 8) * (w + 100) - time * wind) % (w + 100) + w + 100) % (w + 100) - 45;
    const y = (hash(i, 17) * (h + 40) + time * speed) % (h + 40) - 20;
    const length = (storm ? 24 : 14) + hash(i, 43) * 18;
    ctx.moveTo(x, y);
    ctx.lineTo(x - length * wind / 325, y + length);
  }
  ctx.stroke();
}

function fallingSnow(ctx, time, w, h) {
  for (let i = 0; i < 102; i++) {
    const x = (hash(i, 80) * (w + 80) + time * 19) % (w + 80) + Math.sin(time * 1.5 + i) * 21 - 40;
    const y = (hash(i, 32) * h + time * (22 + hash(i, 6) * 25)) % h;
    const size = 0.9 + hash(i, 9) * 2.3;
    oval(ctx, x, y, size, size, i % 4 ? '#eaf5e7b0' : '#f5fffb');
  }
  const edge = radial(ctx, w / 2, h / 2, Math.max(w, h) * 0.53,
    [[0, '#cef2ff00'], [0.65, '#cef2ff00'], [1, '#c9ebff4a']]);
  ctx.fillStyle = edge;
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
    radial(ctx, x - 8, y + drop * 0.46, 88, [[0, '#8e8aff55'], [1, '#8e8aff00']]));
  line(ctx, bolt, '#8b85ffa0', 13);
  line(ctx, bolt, '#e8f0ff', 4);
  line(ctx, [bolt[3], [x + 11, y + drop * 0.82], [x + 23, y + drop * 0.95]], '#bacbff', 2);
  ctx.restore();
}
