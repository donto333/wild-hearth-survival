import { clamp, mix } from './math.mjs';
import { createExpedition, craft, eat, place, stepExpedition, strike } from './expedition.mjs';
import { SLOTS } from './inventory.mjs';
import { createFeedback, readEvents, stepFeedback } from './feedback.js';
import { craftPosition, hotbarPosition, hudAction } from './hud.js';
import { renderScene, worldPoint, ZOOM } from './scene-renderer.js';
import { readClock } from './day-cycle.mjs';
import { screenButtonHit } from './screens.js';
import { composeScreenshot } from './screenshot-scenes.js';
import { createSound } from './sound.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d', { alpha: false });
const mask = document.createElement('canvas').getContext('2d');
const query = new URLSearchParams(location.search);
const seed = query.has('seed') && Number.isInteger(Number(query.get('seed'))) ? Number(query.get('seed')) | 0 : null;
const shot = query.get('shot');
let { game, ui, camera, feedback } = composeScreenshot(shot || 'title', seed ?? 834);
let width;
let height;
let unit;
let viewport;

function resize() {
  const cssWidth = Math.min(innerWidth, innerHeight * 2.4);
  const cssHeight = Math.min(innerHeight, innerWidth / 0.85);
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;
  viewport = canvas.getBoundingClientRect();
  unit = Math.min(viewport.width / 800, viewport.height / 680,
    Math.max(viewport.width / 1280, viewport.height / 800));
  width = viewport.width / unit;
  height = viewport.height / unit;
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = Math.max(1, Math.round(viewport.width * ratio));
  canvas.height = Math.max(1, Math.round(viewport.height * ratio));
  mask.canvas.width = canvas.width;
  mask.canvas.height = canvas.height;
  for (const context of [ctx, mask]) {
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  }
}

function draw(cameraToDraw = camera) {
  renderScene(ctx, mask, game, ui, cameraToDraw, feedback, width, height);
}

resize();
if (shot) {
  draw();
  window.__shotReady = true;
  addEventListener('resize', () => {
    resize();
    draw();
  });
} else {
  runInteractiveGame();
}

function runInteractiveGame() {
  const sound = createSound();
  const pressed = new Set();
  let nextSeed = seed ?? (Date.now() | 0);
  let lastFrame = null;
  let drawnCamera = camera;

  function start() {
    game = createExpedition(nextSeed);
    if (seed === null) nextSeed = (nextSeed + 173) | 0;
    Object.assign(ui, { screen: 'playing', crafting: false });
    camera = { x: 0, y: 0 };
    drawnCamera = camera;
    feedback = createFeedback();
    pressed.clear();
    lastFrame = null;
  }

  function pause() {
    pressed.clear();
    ui.pointer.active = false;
    if (ui.screen === 'playing') ui.screen = 'paused';
    lastFrame = null;
  }

  function toggleCraft() {
    ui.crafting = !ui.crafting;
  }

  function toggleMute(event) {
    ui.muted = sound.toggle();
    sound.unlock(event);
  }

  function doClick(point, event) {
    const action = hudAction(point, ui, width, height, game);
    if (action) {
      if (action.slot !== undefined) {
        game.selected = action.slot;
        if (SLOTS[game.selected] === 'berries') eat(game);
      }
      if (action.recipe && craft(game, action.recipe)) ui.crafting = false;
      if (action.toggleCraft) toggleCraft();
      if (action.toggleMute) toggleMute(event);
      return;
    }
    const aim = worldPoint(point, drawnCamera, width, height);
    const selected = SLOTS[game.selected];
    if ((selected === 'campfire' || selected === 'wall') && game.inventory[selected]) place(game, aim);
    else strike(game, aim);
  }

  const pointFromEvent = event => ({
    x: (event.clientX - viewport.left) / unit, y: (event.clientY - viewport.top) / unit, active: true,
  });
  addEventListener('resize', () => {
    resize();
    ui.pointer.active = false;
    draw(drawnCamera);
  });
  canvas.addEventListener('pointermove', event => { ui.pointer = pointFromEvent(event); });
  canvas.addEventListener('pointerleave', () => { ui.pointer.active = false; });
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.focus({ preventScroll: true });
    sound.unlock(event);
    const point = pointFromEvent(event);
    ui.pointer = point;
    if (ui.screen === 'playing') doClick(point, event);
    else if (screenButtonHit(ui.screen, point, width, height)) {
      if (ui.screen === 'paused') ui.screen = 'playing';
      else start();
    }
  });

  addEventListener('keydown', event => {
    if ((event.target !== canvas && event.target !== document.body && event.target !== document.documentElement) ||
        event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const key = event.key.toLowerCase();
    if (!/^(arrow(up|down|left|right)|[wasdmcre1-6]|enter|escape| )$/.test(key)) return;
    event.preventDefault();
    if (event.repeat) return;
    if (key === 'm') toggleMute(event);
    else sound.unlock(event);
    if (ui.screen === 'playing') pressed.add(key);
    if (ui.screen === 'title') {
      if (key === 'enter') {
        canvas.focus({ preventScroll: true });
        start();
      }
    } else if (ui.screen === 'paused') {
      if (key === 'escape' || key === 'enter') ui.screen = 'playing';
    } else if (ui.screen === 'dead' || ui.screen === 'victory') {
      if (key === 'enter' || key === 'r') start();
    } else if (key === 'escape') {
      if (ui.crafting) ui.crafting = false;
      else pause();
    } else if (key === 'c') toggleCraft();
    else if (key === 'e') eat(game);
    else if (/^[1-6]$/.test(key)) game.selected = Number(key) - 1;
  });
  addEventListener('keyup', event => pressed.delete(event.key.toLowerCase()));
  canvas.addEventListener('blur', pause);
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });

  function simulate(seconds, input) {
    const steps = Math.max(1, Math.ceil(seconds * 30));
    for (let i = 0; i < steps && game.outcome === 'playing'; i++) {
      stepExpedition(game, seconds / steps, input);
    }
    if (game.outcome !== 'playing') {
      pressed.clear();
      ui.crafting = false;
      ui.screen = game.outcome;
    }
  }

  if (query.get('playtest') === '1') {
    window.__wildHearthPlaytest = Object.freeze({
      snapshot: () => structuredClone({
        screen: ui.screen, crafting: ui.crafting, muted: ui.muted, audio: sound.state,
        focused: document.activeElement === canvas, elapsed: game.elapsed, clock: readClock(game.elapsed),
        seed: game.seed, player: game.player, outcome: game.outcome, inventory: game.inventory,
        selected: SLOTS[game.selected], structures: game.world.structures,
        nearby: game.world.resources.filter(node => Math.hypot(node.x - game.player.x, node.y - game.player.y) < 160),
        creatures: game.creatures, cooldown: game.cooldown, camera: drawnCamera,
        craftPanel: craftPosition(width, height), hotbar: hotbarPosition(width, height),
        viewport: { left: viewport.left, top: viewport.top, width, height, unit, zoom: ZOOM },
      }),
      grantMaterials({ wood = 0, stone = 0 }) {
        game.inventory.wood += wood;
        game.inventory.stone += stone;
      },
      advanceSimulation(seconds) {
        if (ui.screen === 'playing') {
          simulate(clamp(seconds, 0, 30));
          readEvents(game, feedback);
        }
      },
      advanceClockTo(seconds) {
        if (ui.screen === 'playing' && seconds > game.elapsed) game.elapsed = seconds;
      },
    });
  }

  const anyPressed = (...keys) => Number(keys.some(key => pressed.has(key)));
  function frame(now) {
    const seconds = lastFrame === null ? 0 : clamp((now - lastFrame) / 1000, 0, 0.25);
    lastFrame = now;
    if (ui.screen === 'playing') {
      const aiming = ui.pointer.active && !hudAction(ui.pointer, ui, width, height, game);
      const aim = aiming ? worldPoint(ui.pointer, drawnCamera, width, height) : null;
      const x = anyPressed('d', 'arrowright') - anyPressed('a', 'arrowleft');
      const y = anyPressed('s', 'arrowdown') - anyPressed('w', 'arrowup');
      simulate(seconds, { x, y, aim });
      readEvents(game, feedback, sound.play);
      stepFeedback(feedback, seconds);
      const aheadX = aiming ? clamp((ui.pointer.x - width / 2) * 0.14, -81, 81) : 0;
      const aheadY = aiming ? clamp((ui.pointer.y - height * 0.48) * 0.14, -61, 61) : 0;
      const ease = 1 - Math.exp(-seconds * 8);
      camera.x = mix(camera.x, game.player.x + aheadX, ease);
      camera.y = mix(camera.y, game.player.y + aheadY, ease);
    }
    drawnCamera = {
      x: camera.x + Math.sin(game.elapsed * 111) * feedback.shake,
      y: camera.y + Math.sin(game.elapsed * 154) * feedback.shake * 0.63,
    };
    draw(drawnCamera);
    requestAnimationFrame(frame);
  }
  draw();
  requestAnimationFrame(frame);
}
