import { createSound } from '../audio/synth.js';
import { createGame, stepGame } from '../core/expedition.mjs';
import { clamp } from '../core/math.mjs';
import { hudHit } from '../hud/field-hud.js';
import { screenButtonHit } from '../hud/screens.js';
import { createFeedback, readEvents, stepFeedback } from '../render/feedback.js';
import { renderScene, toScreen, toWorld } from '../render/scene.js';
import { composeShot, createUi, SHOT_WIDTH, SHOT_HEIGHT } from '../shots/scenes.js';
import { performAction, swing } from '../survival/actions.mjs';
import { craftWeapon, placeStructure, recipeAvailable } from '../survival/building.mjs';
import { RECIPES } from '../survival/recipes.mjs';
import { stormFlash } from '../weather/atmosphere.js';
import { advanceCamera, playerCamera, rumbleCamera } from './camera.js';
import { attachPlaytestHook } from './playtest-hook.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d', { alpha: false });
const mask = document.createElement('canvas').getContext('2d');
const query = new URLSearchParams(location.search);
const givenSeed = Number(query.get('seed'));
const seed = query.has('seed') && Number.isInteger(givenSeed) ? givenSeed | 0 : null;
const shot = query.get('shot');
let { game, ui, camera, feedback, time, aim } = composeShot(shot, seed ?? 834);
let drawnCamera = camera;
let width;
let height;
let unit;
let viewport;
const ACTION_KEYS = { f: 'interact', e: 'eat', r: 'roast', h: 'heal', q: 'flare' };

function resize() {
  const shotAspect = SHOT_WIDTH / SHOT_HEIGHT;
  const cssWidth = Math.min(innerWidth, innerHeight * (ui.capture ? shotAspect : 2.15));
  const cssHeight = ui.capture ? cssWidth / shotAspect : Math.min(innerHeight, innerWidth / 0.95);
  canvas.style.width = cssWidth + 'px';
  canvas.style.height = cssHeight + 'px';
  viewport = canvas.getBoundingClientRect();
  unit = ui.capture ? viewport.width / SHOT_WIDTH : Math.min(viewport.width / 1150, viewport.height / 760,
    Math.max(viewport.width / 1280, viewport.height / 800));
  width = ui.capture ? SHOT_WIDTH : viewport.width / unit;
  height = ui.capture ? SHOT_HEIGHT : viewport.height / unit;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(viewport.width * ratio));
  canvas.height = Math.max(1, Math.round(viewport.height * ratio));
  mask.canvas.width = canvas.width;
  mask.canvas.height = canvas.height;
  for (const context of [ctx, mask]) {
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  }
  ui.pointer = shot && aim ? toScreen(aim, drawnCamera, width, height) : null;
  if (!shot) aim = null;
}

function draw() {
  renderScene(ctx, mask, game, ui, drawnCamera, feedback, width, height, time, aim);
}

resize();
addEventListener('resize', () => {
  resize();
  draw();
});

if (shot) {
  draw();
  window.__shotReady = true;
} else {
  interactive();
}

function interactive() {
  const sound = createSound();
  const pressed = new Set();
  let nextSeed = seed ?? (Date.now() | 0);
  let lastFrame = null;
  let holding = false;

  function setScreen(screen) {
    pressed.clear();
    holding = false;
    ui.pointer = null;
    aim = null;
    ui.screen = screen;
    lastFrame = null;
    if (screen === 'playing') canvas.focus({ preventScroll: true });
  }

  function start() {
    const muted = ui.muted;
    game = createGame(nextSeed);
    ui = createUi();
    ui.muted = muted;
    if (seed === null) nextSeed = (nextSeed + 173) | 0;
    feedback = createFeedback();
    drawnCamera = camera = playerCamera(game.player);
    time = 0;
    setScreen('playing');
  }

  function pause() {
    pressed.clear();
    holding = false;
    lastFrame = null;
    if (ui.screen === 'playing') setScreen('paused');
  }

  function specificRecipe(id) {
    if (!recipeAvailable(game, id)) return;
    if (id === 'spear' || id === 'barbed') {
      craftWeapon(game, id);
      ui.placement = null;
    } else {
      ui.placement = id;
    }
    ui.crafting = false;
  }

  function toggleCraft() {
    ui.crafting = !ui.crafting;
    ui.recipeIndex = 0;
    ui.placement = null;
    pressed.clear();
    holding = false;
  }

  function toggleMute(event) {
    ui.muted = sound.toggle();
    sound.unlock(event);
  }

  const fromEvent = event => ({ x: (event.clientX - viewport.left) / unit, y: (event.clientY - viewport.top) / unit });
  const hit = point => hudHit(game, ui, width, height, point);
  const world = point => toWorld(point, drawnCamera, width, height);

  canvas.addEventListener('pointermove', event => {
    ui.pointer = fromEvent(event);
    const selected = hit(ui.pointer);
    if (selected) holding = false;
    if (selected?.recipe) ui.recipeIndex = RECIPES.findIndex(recipe => recipe.id === selected.recipe);
  });
  canvas.addEventListener('pointerleave', () => { ui.pointer = null; holding = false; });
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.focus({ preventScroll: true });
    sound.unlock(event);
    const point = ui.pointer = fromEvent(event);
    if (ui.screen !== 'playing') {
      if (!screenButtonHit(ui.screen, point, width, height)) return;
      if (ui.screen === 'paused') setScreen('playing');
      else start();
      return;
    }

    const selected = hit(point);
    aim = null;
    if (selected) {
      if (selected.recipe) specificRecipe(selected.recipe);
      if (selected.action === 'craft') toggleCraft();
      else if (selected.action === 'mute') toggleMute(event);
      else if (selected.action && !ui.crafting) performAction(game, selected.action);
      return;
    }
    if (ui.crafting) return;
    aim = world(point);
    if (ui.placement) {
      if (placeStructure(game, ui.placement, aim)) ui.placement = null;
    } else {
      holding = true;
      swing(game, aim);
    }
  });
  addEventListener('pointerup', () => { holding = false; });
  addEventListener('pointercancel', () => { holding = false; });

  addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const key = event.key.toLowerCase();
    if (!/^(arrow(up|down|left|right)|[wasdmcfrehq1-7]|enter|escape)$/.test(key)) return;
    event.preventDefault();
    if (event.repeat) return;
    if (key === 'm') {
      toggleMute(event);
      return;
    }
    sound.unlock(event);
    if (ui.screen !== 'playing') {
      if (ui.screen === 'paused' && (key === 'escape' || key === 'enter')) setScreen('playing');
      else if (key === 'enter') start();
      return;
    }

    if (key === 'escape') {
      if (ui.crafting || ui.placement) {
        ui.crafting = false;
        ui.placement = null;
      } else pause();
      return;
    }
    if (key === 'c') {
      toggleCraft();
      return;
    }
    if (ui.crafting) {
      if (key === 'arrowup' || key === 'w') ui.recipeIndex = (ui.recipeIndex + RECIPES.length - 1) % RECIPES.length;
      if (key === 'arrowdown' || key === 's') ui.recipeIndex = (ui.recipeIndex + 1) % RECIPES.length;
      if (key === 'enter') specificRecipe(RECIPES[ui.recipeIndex].id);
      if (/^[1-7]$/.test(key)) {
        ui.recipeIndex = Number(key) - 1;
        specificRecipe(RECIPES[ui.recipeIndex].id);
      }
      return;
    }
    pressed.add(key);
    if (ACTION_KEYS[key]) {
      const target = ui.pointer && !hit(ui.pointer) ? world(ui.pointer) : null;
      performAction(game, ACTION_KEYS[key], target);
    }
  });

  addEventListener('keyup', event => pressed.delete(event.key.toLowerCase()));
  addEventListener('blur', pause);
  canvas.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => {
    lastFrame = null;
    if (document.hidden) pause();
  });

  function simulate(seconds, input) {
    stepGame(game, seconds, input);
    readEvents(game, feedback, sound);
    if (game.outcome !== 'playing') {
      ui.crafting = false;
      ui.placement = null;
      setScreen(game.outcome);
      if (game.outcome === 'victory') drawnCamera = camera = { x: 250, y: 0, zoom: 0.64 };
    }
  }

  const has = (...keys) => Number(keys.some(key => pressed.has(key)));
  const controls = () => ({
    x: has('d', 'arrowright') - has('a', 'arrowleft'),
    y: has('s', 'arrowdown') - has('w', 'arrowup'),
    aim,
  });
  attachPlaytestHook(query, () => ({ game, ui, camera: drawnCamera, width, height, unit, viewport }),
    canvas, sound, seconds => { if (ui.screen === 'playing') simulate(seconds, controls()); });

  function frame(now) {
    const gap = lastFrame === null ? 0 : (now - lastFrame) / 1000;
    const dt = gap > 0.25 ? 0 : clamp(gap, 0, 0.05);
    lastFrame = now;
    if (ui.screen === 'playing') {
      const previousTime = time;
      time += dt;
      const pointer = ui.pointer && !hit(ui.pointer) && !ui.crafting ? ui.pointer : null;
      aim = pointer && world(pointer);
      if (aim && holding && !ui.placement && !game.cooldown) swing(game, aim);
      simulate(dt, controls());
      stepFeedback(feedback, dt);
      if (ui.screen === 'playing') {
        advanceCamera(camera, game, pointer, width, height, dt);
        drawnCamera = rumbleCamera(camera, time, feedback);
      }
      if (Math.floor(time * 0.39) > Math.floor(previousTime * 0.39)) sound.play('footfall');
      if (game.clock.weather === 'Storm' && stormFlash(time) > 0.2 && !stormFlash(previousTime)) sound.play('thunder');
    } else if (ui.screen === 'title') {
      time += dt * 0.62;
    }
    sound.ambience(game.clock.weather, ui.screen === 'playing', time);
    draw();
    requestAnimationFrame(frame);
  }
  draw();
  requestAnimationFrame(frame);
}
