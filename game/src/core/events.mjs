export function emit(game, kind, point, text = '', color = '#f4d697') {
  game.events.push({ kind, x: point.x, y: point.y, text, color });
  if (game.events.length > 128) game.events.shift();
}

export function hitPause(game, duration) {
  game.hitStop = Math.max(game.hitStop, duration);
}
