import { readClock } from './day-cycle.mjs';
import { findTarget, placementAt } from './expedition.mjs';
import { SLOTS } from './inventory.mjs';
import { drawGloam, drawSurvivor } from './character-art.js';
import { drawParticles, drawFloatingLabels } from './feedback.js';
import { drawAim, drawHud, hudAction } from './hud.js';
import { drawLandscape } from './landscape-art.js';
import { drawResource } from './resource-art.js';
import { drawScreen } from './screens.js';
import { drawStructure } from './structure-art.js';

export const ZOOM = 1.15;

export function worldPoint(point, camera, w, h) {
  return { x: camera.x + (point.x - w / 2) / ZOOM, y: camera.y + (point.y - h * 0.48) / ZOOM };
}

function worldTransform(ctx, camera, w, h) {
  ctx.translate(w / 2, h * 0.48);
  ctx.scale(ZOOM, ZOOM);
  ctx.translate(-camera.x, -camera.y);
}

function visibleBounds(camera, w, h) {
  const upper = worldPoint({ x: -55, y: -12 }, camera, w, h);
  const lower = worldPoint({ x: w + 55, y: h + 115 }, camera, w, h);
  return { left: upper.x, right: lower.x, top: upper.y, bottom: lower.y };
}

function drawActors(ctx, game, view) {
  const actors = [...game.world.resources, ...game.world.structures, ...game.creatures, game.player];
  const time = game.elapsed;
  const spear = SLOTS[game.selected] === 'spear' && game.inventory.spear > 0;
  for (const actor of actors.filter(({ x, y }) => x > view.left && x < view.right &&
      y > view.top && y < view.bottom).sort((a, b) => a.y - b.y)) {
    if (actor === game.player) drawSurvivor(ctx, actor, spear, time);
    else if (actor.kind === 'gloam') drawGloam(ctx, actor, time);
    else if (actor.kind === 'wall' || actor.kind === 'campfire') drawStructure(ctx, actor, time);
    else drawResource(ctx, actor);
  }
}

function glow(ctx, x, y, radius, stops) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  for (const [stop, color] of stops) gradient.addColorStop(stop, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function drawLighting(ctx, mask, game, camera, w, h) {
  const darkness = readClock(game.elapsed).darkness;
  const fires = game.world.structures.filter(structure => structure.kind === 'campfire');
  if (darkness > 0) {
    mask.clearRect(0, 0, w, h);
    mask.fillStyle = `rgba(18, 29, 50, ${darkness * 0.82})`;
    mask.fillRect(0, 0, w, h);
    mask.save();
    worldTransform(mask, camera, w, h);
    mask.globalCompositeOperation = 'destination-out';
    for (const fire of fires) {
      const radius = 175 + Math.sin(game.elapsed * 9) * 7;
      glow(mask, fire.x, fire.y - 8, radius, [[0, '#000'], [0.26, '#000e'], [0.56, '#0008'], [1, '#0000']]);
    }
    mask.restore();
    ctx.drawImage(mask.canvas, 0, 0, w, h);
  }
  ctx.save();
  worldTransform(ctx, camera, w, h);
  ctx.globalAlpha = 0.25 + darkness * 0.67;
  for (const fire of fires) {
    glow(ctx, fire.x, fire.y - 11, 152, [[0, '#ffcf6b62'], [0.27, '#ffb75942'], [0.63, '#eb943022'], [1, '#ed912000']]);
    drawStructure(ctx, fire, game.elapsed);
  }
  ctx.restore();
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(w / h, 1);
  glow(ctx, 0, 0, h * 0.74, [[0, '#22241900'], [0.49, '#22241900'], [1, '#19271f66']]);
  ctx.restore();
}

export function renderScene(ctx, mask, game, ui, camera, feedback, w, h) {
  const view = visibleBounds(camera, w, h);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.save();
  worldTransform(ctx, camera, w, h);
  drawLandscape(ctx, game.world, view, game.elapsed);
  drawActors(ctx, game, view);
  ctx.restore();
  drawLighting(ctx, mask, game, camera, w, h);
  ctx.save();
  worldTransform(ctx, camera, w, h);
  const aimVisible = ui.pointer.active && ui.screen === 'playing' && !hudAction(ui.pointer, ui, w, h, game);
  if (aimVisible) {
    const aim = worldPoint(ui.pointer, camera, w, h);
    drawAim(ctx, aim, findTarget(game, aim), placementAt(game, aim), game.elapsed);
  }
  drawParticles(ctx, feedback);
  drawFloatingLabels(ctx, feedback);
  ctx.restore();
  if (ui.screen !== 'title') drawHud(ctx, game, ui, w, h);
  drawScreen(ctx, ui.screen, game, w, h);
}
