export function rect(x, y, w, h) {
  return { x, y, w, h };
}

export function overlaps(a, b, gap = 0) {
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x &&
    a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
}

export function withinFrame(box, w, h, gap = 0) {
  return box.x >= gap && box.y >= gap && box.x + box.w <= w - gap && box.y + box.h <= h - gap;
}

export function union(a, b) {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return rect(x, y, Math.max(a.x + a.w, b.x + b.w) - x, Math.max(a.y + a.h, b.y + b.h) - y);
}

export function turned(box, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const points = [box.x, box.x + box.w].flatMap(x =>
    [box.y, box.y + box.h].map(y => [x * c - y * s, x * s + y * c]));
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return rect(x, y, Math.max(...xs) - x, Math.max(...ys) - y);
}
