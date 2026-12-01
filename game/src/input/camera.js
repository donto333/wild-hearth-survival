import { clamp, distance, mix } from '../core/math.mjs';
import { rimPoint } from '../world/shell.mjs';
import { footfall } from '../render/underland.js';
import { CENTER_Y, FOLLOW_ZOOM } from '../render/scene.js';
import { signaledWaves } from '../render/warnings.js';

export function playerCamera(player) {
  return { x: player.x, y: player.y, zoom: FOLLOW_ZOOM };
}

export function advanceCamera(camera, game, pointer, w, h, dt) {
  const player = game.player;
  const danger = game.creatures.filter(enemy => enemy.hp > 0 && distance(player, enemy) < 440)
    .sort((a, b) => distance(a, player) - distance(b, player))[0];
  const wave = signaledWaves(game)[0];
  const threat = danger ?? (wave && rimPoint(wave.side, 0, 0.9));
  const mouseX = pointer ? clamp((pointer.x - w / 2) * 0.17, -77, 77) : 0;
  const mouseY = pointer ? clamp((pointer.y - h * CENTER_Y) * 0.17, -65, 65) : 0;
  const lookX = threat ? clamp((threat.x - player.x) * 0.21, -60, 60) : 0;
  const lookY = threat ? clamp((threat.y - player.y) * 0.21, -44, 44) : 0;
  const ease = 1 - Math.exp(-dt * 6.5);
  camera.x = mix(camera.x, player.x + mouseX + lookX, ease);
  camera.y = mix(camera.y, player.y + mouseY + lookY, ease);
}

export function rumbleCamera(camera, time, feedback) {
  const step = footfall(time);
  return {
    x: camera.x + step * 0.48 + Math.sin(time * 111) * feedback.shake,
    y: camera.y + step + Math.sin(time * 154) * feedback.shake * 0.6,
    zoom: camera.zoom,
  };
}
