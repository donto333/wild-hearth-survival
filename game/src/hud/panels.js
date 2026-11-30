import { box, lettering, line, oval, polygon } from '../render/ink.js';

export const TONES = {
  gold: '#eac385', cream: '#f7e8c8', mild: '#d5c5a6', green: '#c8dd9e', error: '#f8a78f',
};

export function panel(ctx, x, y, w, h, trim = true) {
  box(ctx, x + 2, y + 5, w, h, 13, '#14191d65');
  const shell = ctx.createLinearGradient(x, y, x, y + h);
  shell.addColorStop(0, '#343831f5');
  shell.addColorStop(1, '#202722f8');
  box(ctx, x, y, w, h, 13, shell, '#725a43', 2.4);
  box(ctx, x + 4, y + 4, w - 8, h - 8, 9, null, '#ab88585c', 1);
  if (!trim) return;
  for (const [dx, dy] of [[10, 10], [w - 10, 10], [10, h - 10], [w - 10, h - 10]]) {
    oval(ctx, x + dx, y + dy, 2.8, 2.8, '#d0a46e', '#593e31', 1.2);
  }
}

export function plaque(ctx, x, y, w, h, active, disabled = false) {
  box(ctx, x, y, w, h, 6, active ? '#594b36' : disabled ? '#2a3029' : '#3d4136',
    active ? '#dfb883' : '#79664e', active ? 1.8 : 1);
  line(ctx, [[x + 7, y + h - 3], [x + w - 8, y + h - 3]], '#1d251f', 1);
}

export function section(ctx, value, x, y) {
  lettering(ctx, value, x, y, 15, { color: TONES.gold, family: 'Georgia, serif' });
}

export function label(ctx, value, x, y, size = 15, options = {}) {
  lettering(ctx, value, x, y, size, { color: TONES.cream, family: 'system-ui, sans-serif', weight: 600, ...options });
}

export function keycap(ctx, key, x, y, w = 24, size = 15) {
  box(ctx, x, y, w, 23, 4, '#231f1d', '#b29366', 1);
  label(ctx, key, x + w / 2, y + 10.5, size, { align: 'center', color: TONES.gold, weight: 750 });
}

export function diamond(ctx, x, y, size, fill, stroke) {
  polygon(ctx, [[x, y - size], [x + size, y], [x, y + size], [x - size, y]], fill, stroke, 1.4);
}

export function meter(ctx, x, y, w, h, value, color) {
  box(ctx, x, y, w, h, 4, '#1c211e', '#887451', 1);
  const width = (w - 4) * Math.min(1, Math.max(0, value));
  if (width > 0.2) {
    box(ctx, x + 2, y + 2, width, h - 4, Math.min(2, width * 0.5), color);
    line(ctx, [[x + 3, y + 2.5], [x + Math.max(3, width), y + 2.5]], '#fff1c25e', 1);
  }
}

export function within(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}
