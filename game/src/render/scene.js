import { SPECIES } from '../creatures/bestiary.mjs';
import { focusedStructure, aimedNode } from '../survival/actions.mjs';
import { boltBounds, drawLighting, drawWeather } from '../weather/atmosphere.js';
import { drawFieldHud, drawReticle, hudRects, worldPrompt } from '../hud/field-hud.js';
import { drawScreen } from '../hud/screens.js';
import { drawBroodNest, drawChargeLane, drawCreature, creatureBounds } from './creature-art.js';
import { drawParticles } from './feedback.js';
import { overlaps, rect } from './geometry.js';
import { drawSurvivor, playerBounds } from './player-art.js';
import { drawResource, resourceBounds } from './resource-art.js';
import { drawShell } from './shell-art.js';
import { drawStructure, structureBounds } from './structure-art.js';
import { drawTitan, drawUnderland } from './underland.js';
import { drawEdgeSignals, edgeSignals, drawRimSignals, signaledWaves } from './warnings.js';
import { drawWorldLabels, fitLabels } from './world-labels.js';

export const FOLLOW_ZOOM = 1.38;
export const CENTER_Y = 0.49;

export function toScreen(point, camera, w, h) {
  return { x: (point.x - camera.x) * camera.zoom + w / 2, y: (point.y - camera.y) * camera.zoom + h * CENTER_Y };
}

export function toWorld(point, camera, w, h) {
  return { x: (point.x - w / 2) / camera.zoom + camera.x, y: (point.y - h * CENTER_Y) / camera.zoom + camera.y };
}

function projectedBounds(point, local, camera, w, h) {
  const p = toScreen(point, camera, w, h);
  const { zoom } = camera;
  return rect(p.x + local.x * zoom, p.y + local.y * zoom, local.w * zoom, local.h * zoom);
}

function actorsOnScreen(game, camera, w, h, title, aim, time, capture) {
  const nodes = game.world.nodes.map(actor => ({ actor, type: 'resource' }));
  const structures = game.world.structures.map(actor => ({ actor, type: 'structure' }));
  const creatures = game.creatures.map(actor => ({ actor, type: 'creature' }));
  const actors = [...nodes, ...structures, ...creatures];
  if (game.world.hearth) actors.push({ actor: game.world.hearth, type: 'structure' });
  if (!title) actors.push({ actor: game.player, type: 'player' });
  const near = aim && focusedStructure(game, aim);
  const highlighted = aim && !near && aimedNode(game, aim);
  return actors.map(({ actor, type }) => {
    const marked = actor === highlighted;
    const local = type === 'resource' ? resourceBounds(actor, marked, title)
      : type === 'structure' ? structureBounds(actor)
        : type === 'creature' ? creatureBounds(actor, time) : playerBounds(game);
    return { actor, type, local, highlighted: marked, bounds: projectedBounds(actor, local, camera, w, h) };
  }).filter(row => capture || overlaps(row.bounds, rect(0, 0, w, h)))
    .sort((a, b) => a.actor.y - b.actor.y);
}

let propBuffer;

function drawProp(ctx, row, time, title) {
  if (row.type === 'resource') drawResource(ctx, row.actor, time, row.highlighted, title);
  else drawStructure(ctx, row.actor, time);
}

function drawFadedProp(ctx, row, time) {
  propBuffer ??= document.createElement('canvas').getContext('2d');
  const { canvas } = propBuffer;
  const pixelScale = ctx.getTransform().a;
  const { x, y, w, h } = row.local;
  const left = row.actor.x + x - 2;
  const top = row.actor.y + y - 2;
  const width = Math.ceil((w + 4) * pixelScale);
  const height = Math.ceil((h + 4) * pixelScale);
  if (canvas.width < width) canvas.width = width;
  if (canvas.height < height) canvas.height = height;
  // Composite the finished prop once so crossed reeds and posts fade at the same opacity.
  propBuffer.resetTransform();
  propBuffer.clearRect(0, 0, width, height);
  propBuffer.setTransform(pixelScale, 0, 0, pixelScale, -left * pixelScale, -top * pixelScale);
  propBuffer.lineJoin = 'round';
  drawProp(propBuffer, row, time, false);
  ctx.globalAlpha *= 0.35;
  ctx.drawImage(canvas, 0, 0, width, height, left, top, width / pixelScale, height / pixelScale);
}

function drawActors(ctx, actors, game, time, title, ground) {
  const characters = actors.filter(row => row.type === 'player' || row.type === 'creature');
  for (const row of actors) {
    const { actor, type, bounds } = row;
    if (ground !== (type === 'resource')) continue;
    const tall = type === 'resource' && actor.kind === 'reedwood' && actor.stock ||
      type === 'structure' && actor.kind === 'hearth';
    ctx.save();
    if (!title) ctx.lineJoin = 'round';
    if (tall && characters.some(other => other.actor.y <= actor.y && overlaps(other.bounds, bounds))) {
      drawFadedProp(ctx, row, time);
    } else if (type === 'creature') {
      drawCreature(ctx, actor, time);
    } else if (type === 'player') {
      drawSurvivor(ctx, game, time);
    } else {
      drawProp(ctx, row, time, title);
    }
    ctx.restore();
  }
}

export function sceneLayout(ctx, game, ui, camera, feedback, w, h, time, aim) {
  const title = ui.screen === 'title';
  const project = point => toScreen(point, camera, w, h);
  const actors = actorsOnScreen(game, camera, w, h, title, aim, time, ui.capture);
  const waves = title || ui.capture ? [] : signaledWaves(game);
  const hud = title ? [] : hudRects(game, ui, w, h);
  const prompt = worldPrompt(game, ui, aim);
  const labels = [];
  const spot = prompt?.spot ?? null;
  const ghost = spot && projectedBounds(spot, structureBounds(spot), camera, w, h);
  if (prompt?.text) {
    const p = project(prompt.target);
    const target = actors.find(row => row.actor === prompt.target);
    labels.push({ ...prompt, x: p.x, y: (ghost?.y ?? target?.bounds.y ?? p.y - 36) - 22 });
  }
  for (const { actor, type, bounds } of actors) {
    if (type !== 'creature') continue;
    const text = actor.tag ?? (actor.kind === 'matriarch' ? SPECIES.matriarch.name : null);
    if (text) labels.push({ text, x: project(actor).x, y: bounds.y - 22, color: SPECIES[actor.kind].color });
  }
  for (const entry of feedback.labels) {
    const p = project(entry);
    labels.push({ ...entry, x: p.x, y: p.y - entry.lift });
  }
  const actorRects = actors.map(row => row.bounds);
  if (ghost) actorRects.push(ghost);
  const edges = title || ui.capture ? [] : edgeSignals(game, waves, project, w, h)
    .filter(signal => ![...hud, ...actorRects].some(box => overlaps(box, signal.bounds, 5)));
  const bolt = boltBounds(game, time, w, h);
  const overlay = [...hud, ...edges.map(signal => signal.bounds)];
  if (bolt) overlay.push(bolt);
  const phase = !feedback.phase || title ? [] : fitLabels(ctx,
    [{ ...feedback.phase, x: (w - 134) / 2, y: 164, size: 22, phase: true }],
    [...overlay, ...actors.filter(row => row.type === 'player' || row.type === 'creature').map(row => row.bounds)], w, h);
  const blocked = [...overlay, ...actorRects, ...phase.map(entry => entry.bounds)];
  return { actors, hud, prompt, spot, waves, edges, labels: [...phase, ...fitLabels(ctx, labels, blocked, w, h)] };
}

function enterWorld(ctx, camera, w, h) {
  ctx.save();
  ctx.translate(w / 2, h * CENTER_Y);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
}

export function renderScene(ctx, mask, game, ui, camera, feedback, w, h, time, aim) {
  const title = ui.screen === 'title';
  const layout = sceneLayout(ctx, game, ui, camera, feedback, w, h, time, aim);
  enterWorld(ctx, camera, w, h);
  drawUnderland(ctx, camera, w, h, game.clock, time);
  drawTitan(ctx, time);
  drawShell(ctx, game.clock.region, title);
  for (const nest of game.broodNests) drawBroodNest(ctx, nest, time);
  drawActors(ctx, layout.actors, game, time, title, true);
  ctx.restore();
  if (game.outcome !== 'victory') drawLighting(ctx, mask, game, camera, toScreen, w, h, time, title);
  enterWorld(ctx, camera, w, h);
  for (const enemy of game.creatures) drawChargeLane(ctx, enemy, time);
  drawRimSignals(ctx, layout.waves, time);
  drawActors(ctx, layout.actors, game, time, title, false);
  if (layout.spot) drawStructure(ctx, layout.spot, time, true);
  drawParticles(ctx, feedback);
  ctx.restore();
  if (game.outcome !== 'victory') {
    drawWeather(ctx, game, time, w, h);
  }
  if (!title) {
    drawEdgeSignals(ctx, layout.edges);
    drawWorldLabels(ctx, layout.labels);
    if (ui.screen === 'playing' || ui.screen === 'paused') {
      drawFieldHud(ctx, game, ui, w, h);
      if (ui.pointer) {
        const cursor = rect(ui.pointer.x - 12, ui.pointer.y - 8, 24, 16);
        if (!layout.labels.some(entry => overlaps(entry.bounds, cursor))) drawReticle(ctx, ui.pointer, layout.prompt, w, h);
      }
    }
  }
  drawScreen(ctx, ui.screen, game, w, h);
}
