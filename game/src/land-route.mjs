import { clearSegment } from './wilderness.mjs';

const SPACING = 13;
const neighbors = [[1, 0], [0, 1], [-1, 0], [0, -1]];

// Search from the actor's actual position so the first step respects its clearance.
export function findLandRoute(start, blocked, reached, priority) {
  const frontier = new Map();
  const visited = new Set();
  const add = (col, row, previous) => {
    const x = start.x + col * SPACING;
    const y = start.y + row * SPACING;
    const key = col + row * 512;
    if (visited.has(key)) return;
    if (previous && !clearSegment(previous.x, previous.y, x - previous.x, y - previous.y, blocked)) return;
    visited.add(key);
    const score = priority(x, y);
    if (!frontier.has(score)) frontier.set(score, []);
    frontier.get(score).push({ col, row, x, y, previous });
  };

  add(0, 0, null);
  while (frontier.size) {
    const score = Math.min(...frontier.keys());
    const bucket = frontier.get(score);
    let point = bucket.pop();
    if (!bucket.length) frontier.delete(score);
    if (reached(point.x, point.y)) {
      const route = [];
      while (point.previous) {
        route.push({ x: point.x, y: point.y });
        point = point.previous;
      }
      return route.reverse();
    }
    for (const [dx, dy] of neighbors) add(point.col + dx, point.row + dy, point);
  }
  return null;
}
