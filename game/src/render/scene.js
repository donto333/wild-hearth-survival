import { SPECIES } from '../creatures/bestiary.mjs';
import { clamp } from '../core/math.mjs';
import { focusedStructure, aimedNode } from '../survival/actions.mjs';
import { boltBounds, drawLighting, drawWeather } from '../weather/atmosphere.js';
import { drawFieldHud, drawReticle, hudRects, worldPrompt } from '../hud/field-hud.js';
import { drawScreen } from '../hud/screens.js';
import { chartBounds, drawShellChart } from '../hud/shell-chart.js';
import { label, plaque, TONES } from '../hud/panels.js';
import { drawBroodNest, drawChargeLane, drawCreature, creatureBounds } from './creature-art.js';
import { drawParticles } from './feedback.js';
import { overlaps, rect, withinFrame } from './geometry.js';
import { drawSurvivor, playerBounds, swingBounds } from './player-art.js';
import { drawResource, resourceBounds } from './resource-art.js';
import { drawShell } from './shell-art.js';
import { drawStructure, structureBounds } from './structure-art.js';
import { drawTitan, drawUnderland } from './underland.js';
import { drawEdgeSignals, edgeSignals, drawRimSignals, signaledWaves } from './warnings.js';

export const FOLLOW_ZOOM = 1.38;
export const CENTER_Y = 0.49;

export function toScreen(point, camera, w, h) {
  return { x: (point.x - camera.x) * camera.zoom + w / 2, y: (point.y - camera.y) * camera.zoom + h * CENTER_Y };
}

export function toWorld(point, camera, w, h) {
  return { x: (point.x - w / 2) / camera.zoom + camera.x, y: (point.y - h * CENTER_Y) / camera.zoom + camera.y };
}

function actorsOnScreen(game, projectBounds, frame, title, aim, time, capture) {
  const { nodes, structures, hearth } = game.world;
  const groups = { resource: nodes, structure: structures, creature: game.creatures };
  const actors = Object.entries(groups).flatMap(([type, group]) => group.map(actor => ({ actor, type })));
  if (hearth) actors.push({ actor: hearth, type: 'structure' });
  if (!title) actors.push({ actor: game.player, type: 'player' });
  const near = aim && focusedStructure(game, aim);
  const highlighted = aim && !near && aimedNode(game, aim);
  return actors.map(({ actor, type }) => {
    const marked = actor === highlighted;
    const local = type === 'resource' ? resourceBounds(actor, marked, title)
      : type === 'structure' ? structureBounds(actor)
        : type === 'creature' ? creatureBounds(actor, time) : playerBounds(game);
    return { actor, type, local, highlighted: marked, bounds: projectBounds(actor, local) };
  }).filter(row => capture || overlaps(row.bounds, frame))
    .sort((a, b) => a.actor.y - b.actor.y);
}

let propBuffer;

function drawProp(ctx, row, time, title) {
  const { actor, type, highlighted } = row;
  if (type === 'resource') drawResource(ctx, actor, time, highlighted, title);
  else drawStructure(ctx, actor, time);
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

function fitLabels(ctx, entries, blocked, w, h) {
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

function drawWorldLabels(ctx, labels) {
  ctx.save();
  for (const { bounds: { x, y, w, h }, text, color, size, life } of labels) {
    ctx.globalAlpha = life === undefined ? 1 : Math.min(1, life * 3);
    if (size <= 17) plaque(ctx, x, y, w, h, false);
    const style = size > 17 ? { family: 'Georgia, serif', weight: 900, outline: true } : { weight: 650 };
    label(ctx, text, x + w / 2, y + h / 2, size, { align: 'center', color: color ?? TONES.cream, ...style });
  }
  ctx.restore();
}

export function sceneLayout(ctx, game, ui, camera, feedback, w, h, time, aim) {
  const title = ui.screen === 'title';
  const project = point => toScreen(point, camera, w, h);
  const { zoom } = camera;
  const projectBounds = (point, local) => {
    const p = project(point);
    return rect(p.x + local.x * zoom, p.y + local.y * zoom, local.w * zoom, local.h * zoom);
  };
  const actors = actorsOnScreen(game, projectBounds, rect(0, 0, w, h), title, aim, time, ui.capture);
  const waves = title ? [] : signaledWaves(game);
  const hud = title ? [] : hudRects(game, ui, w, h);
  const prompt = worldPrompt(game, ui, aim);
  const labels = [];
  const spot = prompt?.spot ?? null;
  const ghost = spot && projectBounds(spot, structureBounds(spot));
  if (prompt?.text) {
    const p = project(prompt.target);
    const target = actors.find(row => row.actor === prompt.target);
    labels.push({ ...prompt, x: p.x, y: (ghost?.y ?? target?.bounds.y ?? p.y - 36) - 22 });
  }
  for (const { actor, type, bounds } of actors) {
    if (type !== 'creature') continue;
    const text = actor.tag ?? (actor.kind === 'matriarch' ? SPECIES.matriarch.name : null);
    if (text) labels.push({ text, color: SPECIES[actor.kind].color,
      x: project(actor).x + (actor.tagBelow ? 100 : 0), y: bounds.y + (actor.tagBelow ? bounds.h + 20 : -22) });
  }
  for (const entry of feedback.labels) {
    const p = project(entry);
    const hearth = entry.feed && actors.find(row => row.actor === game.world.hearth);
    labels.push({ ...entry, x: p.x, y: hearth ? hearth.bounds.y + 21 - entry.lift : p.y - entry.lift });
  }
  const blocked = [...hud, ...actors.map(row => row.bounds)];
  if (ghost) blocked.push(ghost);
  const edges = title ? [] : edgeSignals(game, waves, project, w, h)
    .filter(signal => !blocked.some(box => overlaps(box, signal.bounds, 5)));
  blocked.push(...edges.map(signal => signal.bounds));
  const bolt = boltBounds(game, time, w, h);
  if (bolt) blocked.push(bolt);
  if (game.player.swing) blocked.push(projectBounds(game.player, swingBounds(game)));
  const fitted = fitLabels(ctx, labels, blocked, w, h);
  const eyes = projectBounds({ x: 810, y: -99 }, rect(144, -101, 99, 181));
  blocked.push(eyes, ...fitted.map(entry => entry.bounds));
  const chart = ui.screen === 'playing' && chartBounds(w, h, blocked);
  return { actors, hud, prompt, spot, waves, edges, labels: fitted, chart };
}

function enterWorld(ctx, camera, w, h) {
  ctx.save();
  ctx.translate(w / 2, h * CENTER_Y);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
}

export function renderScene(ctx, mask, game, ui, camera, feedback, w, h, time, aim) {
  const { screen, cover, pointer } = ui;
  const { clock, broodNests, creatures, outcome } = game;
  const title = screen === 'title';
  const { actors, spot, waves, edges, labels, chart, prompt } = sceneLayout(ctx, game, ui, camera, feedback, w, h, time, aim);
  enterWorld(ctx, camera, w, h);
  drawUnderland(ctx, camera, w, h, clock, time);
  drawTitan(ctx, time);
  drawShell(ctx, clock.region, title);
  for (const nest of broodNests) drawBroodNest(ctx, nest, time);
  drawActors(ctx, actors, game, time, title, true);
  ctx.restore();
  if (outcome !== 'victory') drawLighting(ctx, mask, game, camera, toScreen, w, h, time, title, cover);
  enterWorld(ctx, camera, w, h);
  for (const enemy of creatures) drawChargeLane(ctx, enemy, time);
  if (!cover) drawRimSignals(ctx, waves);
  drawActors(ctx, actors, game, time, title, false);
  if (spot) drawStructure(ctx, spot, time, true);
  drawParticles(ctx, feedback);
  ctx.restore();
  if (outcome !== 'victory') drawWeather(ctx, game, time, w, h);
  if (!title) {
    drawEdgeSignals(ctx, edges);
    drawWorldLabels(ctx, labels);
    if (screen === 'playing' || screen === 'paused') {
      drawFieldHud(ctx, game, ui, w, h);
      if (chart) drawShellChart(ctx, game, waves, chart);
      if (pointer) {
        const cursor = rect(pointer.x - 12, pointer.y - 8, 24, 16);
        if ((!chart || !overlaps(chart, cursor)) && !labels.some(entry => overlaps(entry.bounds, cursor))) {
          drawReticle(ctx, pointer, prompt, w, h);
        }
      }
    }
  }
  drawScreen(ctx, screen, game, w, h);
}
