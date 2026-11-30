export const palette = {
  ink: '#252a21', paper: '#f5ddb0', dim: '#c6b58c', gold: '#f5c575', cream: '#fff0c8',
};

export function oval(ctx, x, y, rx, ry, fill, stroke = null, width = 2) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  paintPath(ctx, fill, stroke, width);
}

export function polygon(ctx, points, fill, stroke = null, width = 2) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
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
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  paintPath(ctx, null, color, width);
}

export function box(ctx, x, y, w, h, radius, fill, stroke = null, width = 1) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  paintPath(ctx, fill, stroke, width);
}

export function lettering(ctx, value, x, y, size, options = {}) {
  ctx.font = `${options.weight || 700} ${size}px ${options.family || 'Georgia, serif'}`;
  ctx.fillStyle = options.color || palette.paper;
  ctx.textAlign = options.align || 'left';
  ctx.textBaseline = 'middle';
  if (options.outline) {
    ctx.strokeStyle = '#252621';
    ctx.lineWidth = 4;
    ctx.strokeText(value, x, y);
  }
  ctx.fillText(value, x, y);
}
