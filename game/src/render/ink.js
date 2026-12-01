export function oval(ctx, x, y, rx, ry, fill, stroke = null, width = 2) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  paintPath(ctx, fill, stroke, width);
}

function tracePoints(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
}

export function polygon(ctx, points, fill, stroke = null, width = 2) {
  tracePoints(ctx, points);
  ctx.closePath();
  paintPath(ctx, fill, stroke, width);
}

export function closedCurve(ctx, start, curves, fill, stroke, width) {
  ctx.beginPath();
  ctx.moveTo(...start);
  for (const curve of curves) ctx.bezierCurveTo(...curve);
  ctx.closePath();
  paintPath(ctx, fill, stroke, width);
}

export function paintPath(ctx, fill, stroke, width) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

export function line(ctx, points, color, width = 1) {
  tracePoints(ctx, points);
  paintPath(ctx, null, color, width);
}

export function box(ctx, x, y, w, h, radius, fill, stroke = null, width = 1) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  paintPath(ctx, fill, stroke, width);
}

function addStops(gradient, stops) {
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}

export function linearGradient(ctx, x1, y1, x2, y2, stops) {
  return addStops(ctx.createLinearGradient(x1, y1, x2, y2), stops);
}

export function radialGradient(ctx, x, y, inner, outer, stops) {
  return addStops(ctx.createRadialGradient(x, y, inner, x, y, outer), stops);
}

export function fillRect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

export function translateCanvas(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
}

export function lettering(ctx, value, x, y, size, options = {}) {
  ctx.font = `${options.weight || 700} ${size}px ${options.family || 'Georgia, serif'}`;
  ctx.fillStyle = options.color || '#f5ddb0';
  ctx.textAlign = options.align || 'left';
  ctx.textBaseline = 'middle';
  if (options.outline) {
    ctx.strokeStyle = '#252621';
    ctx.lineWidth = 4;
    ctx.strokeText(value, x, y);
  }
  ctx.fillText(value, x, y);
}
