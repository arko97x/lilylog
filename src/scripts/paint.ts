// Draws the core's dot lilies on a canvas: dots in cell units around the
// centre, batched into one path per colour.
import { BACKING, type Dot } from '../core/index.ts';

/** Paints `dots` for a lily `size` pixels across, centred on (cx, cy). */
export function paintDots(ctx: CanvasRenderingContext2D, dots: readonly Dot[], size: number, cx: number, cy: number, backing = false) {
  if (!dots.length) return;
  // The flower stands over water-coloured cells, so the pad never shows between its petals.
  if (backing) {
    const w = BACKING.width * size, h = BACKING.height * size;
    ctx.fillStyle = BACKING.color;
    for (const d of dots) ctx.fillRect(cx + d.x * size - w / 2, cy + d.y * size - h / 2, w, h);
  }
  const batches = new Map<string, Path2D>();
  for (const d of dots) {
    const path = batches.get(d.color) ?? new Path2D();
    const x = cx + d.x * size, y = cy + d.y * size, r = d.r * size;
    path.moveTo(x + r, y);
    path.arc(x, y, r, 0, 2 * Math.PI);
    batches.set(d.color, path);
  }
  for (const [color, path] of batches) { ctx.fillStyle = color; ctx.fill(path); }
}

/** Sizes a canvas for its CSS box at the device's pixel ratio (at most 2) and returns its context. */
export function prepare(canvas: HTMLCanvasElement, width: number, height = width) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}
