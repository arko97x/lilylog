// The pond as an SVG: animated for READMEs, still for PNG previews. Each stage
// is drawn once from the core's dots and placed per week, turned to its notch,
// so the file stays small; the water is a still moment of the core's field.
import {
  BACKING, BLOOM_LAG, BLOOM_SWAY, LEGEND_SHAPE, PAD_CLEARANCE, PAD_RADIUS, PAD_SWAY, SWAY_PERIOD, WATER, WATER_COLORS,
  WATER_GLYPHS, WATER_GLYPH_SIZE, WATER_SPACING, breaths, glyphIndex, lilyDots, positionOf, rangeFor, rowsFor, swayDelay, waterAt,
  type Dot, type Level, type Pond, type SwayFrame,
} from '../core/index.ts';
import { stillLine } from './still.ts';

/** An off-scale week grows past its cell, so the clipping is visible. */
export const OFF_SCALE_SIZE = 1.16;
/** The moment of the water drawn in still images. */
const STILL_TIME = 120_000;
const UNIT = 100; // stage drawings are in a 100-unit box centred on the lily

export type SvgOptions = { animated: boolean; cell?: number; columns?: number; caption?: boolean; since?: string | null; ended?: number };

const n = (v: number) => String(Math.round(v * 100) / 100);
const escape = (text: string) => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

function dots(list: Dot[]) {
  const byColor = new Map<string, string[]>();
  for (const d of list) {
    const circles = byColor.get(d.color) ?? [];
    circles.push(`<circle cx="${n(d.x * UNIT)}" cy="${n(d.y * UNIT)}" r="${n(d.r * UNIT)}"/>`);
    byColor.set(d.color, circles);
  }
  return [...byColor].map(([color, circles]) => `<g fill="${color}">${circles.join('')}</g>`).join('');
}

// One drawing per stage: the pad, and the flower over water-coloured cells so the pad never shows between petals.
function stages() {
  let defs = '';
  for (const level of [1, 2, 3, 4] as Level[]) {
    const lily = lilyDots(level, LEGEND_SHAPE);
    defs += `<symbol id="p${level}" overflow="visible">${dots(lily.pad)}</symbol>`;
    if (!lily.bloom.length) continue;
    const w = BACKING.width * UNIT, h = BACKING.height * UNIT;
    const backing = lily.bloom.map(d => `<rect x="${n(d.x * UNIT - w / 2)}" y="${n(d.y * UNIT - h / 2)}" width="${n(w)}" height="${n(h)}"/>`).join('');
    defs += `<symbol id="b${level}" overflow="visible"><g fill="${BACKING.color}">${backing}</g>${dots(lily.bloom)}</symbol>`;
  }
  return defs;
}

function keyframes(name: string, frames: readonly SwayFrame[]) {
  const steps = frames.map(f => `${n(f.at * 100)}%{transform:translate(calc(var(--a)*${f.x}px),calc(var(--a)*${f.y}px)) rotate(calc(var(--a)*${f.rotate}deg))}`);
  return `@keyframes ${name}{${steps.join('')}}`;
}

// The water as rows of glyphs. Each unbroken stretch is its own text, placed at its
// first column, with a run per colour; renderers never have to keep spaces, and
// textLength (or letter-spacing, where that isn't honoured) holds the column pitch.
function water(width: number, height: number, clear: { x: number; y: number; r: number }[], open: { x: number; y: number }[]) {
  const field = waterAt(STILL_TIME, breaths(open, STILL_TIME));
  const columns = Math.floor(width / WATER_SPACING.x);
  const left = WATER_SPACING.x / 2 - WATER_GLYPH_SIZE * .3; // a glyph's left edge, centred in its column
  let texts = '';
  for (let y = WATER_SPACING.y / 2; y < height; y += WATER_SPACING.y) {
    let start = -1;
    let runs = '';
    let run = '';
    let index = 0;
    const flush = () => { if (run) runs += `<tspan fill="${WATER_COLORS[index]}">${run}</tspan>`; run = ''; };
    const close = (end: number) => {
      flush();
      if (start >= 0) texts += `<text x="${n(left + start * WATER_SPACING.x)}" y="${n(y)}" textLength="${n((end - start) * WATER_SPACING.x)}" lengthAdjust="spacing">${runs}</text>`;
      start = -1;
      runs = '';
    };
    for (let c = 0; c <= columns; c++) {
      const x = WATER_SPACING.x / 2 + c * WATER_SPACING.x;
      const g = c === columns || clear.some(p => Math.hypot(x - p.x, y - p.y) < p.r) ? 0 : glyphIndex(field(x, y));
      if (!g) { close(c); continue; }
      if (start < 0) start = c;
      if (g !== index) { flush(); index = g; }
      run += WATER_GLYPHS[g];
    }
  }
  // Plex Mono advances .6em; letter-spacing makes up the column pitch where textLength isn't honoured.
  const spacing = n(WATER_SPACING.x - WATER_GLYPH_SIZE * .6);
  return `<g font-family="IBM Plex Mono, ui-monospace, Menlo, Consolas, monospace" font-size="${WATER_GLYPH_SIZE}" letter-spacing="${spacing}" dominant-baseline="central">${texts}</g>`;
}

/** The size of a pond's SVG of `weeks` weeks: its pond, and its caption below. */
export function pondSvgSize(weeks: number, { cell = 96, columns = 9, caption = true }: Omit<SvgOptions, 'animated'> = {}) {
  const edge = 16;
  const width = columns * cell + 2 * edge;
  const pondHeight = rowsFor(weeks, columns) * cell + 2 * edge;
  return { edge, width, pondHeight, height: pondHeight + (caption ? 44 : 0) };
}

/** The picture of a pond the site serves (`/{user}.png`), in pixels. */
export const PICTURE_WIDTH = 1792;
export function pictureSize(weeks: number) {
  const { width, height } = pondSvgSize(weeks);
  return { width: PICTURE_WIDTH, height: Math.round(height * PICTURE_WIDTH / width) };
}

/** The pond as a standalone SVG document. */
export function pondSvg(pond: Pond, { animated, cell = 96, columns = 9, caption = true, since, ended }: SvgOptions): string {
  const { edge, width, pondHeight, height } = pondSvgSize(pond.weeks.length, { cell, columns, caption });

  const clear: { x: number; y: number; r: number }[] = [];
  const open: { x: number; y: number }[] = [];
  let lilies = '';
  pond.weeks.forEach((week, i) => {
    const p = positionOf(i, columns, week.placement);
    const x = edge + p.x * cell, y = edge + p.y * cell;
    const size = cell * p.scale * (week.offScale ? OFF_SCALE_SIZE : 1);
    if (!week.level) { open.push({ x, y }); return; }
    clear.push({ x, y, r: PAD_RADIUS[week.level]! * size + PAD_CLEARANCE });
    const turn = n((week.placement.notch - LEGEND_SHAPE.notch) * 180 / Math.PI);
    const place = `rotate(${turn}) scale(${n(size / UNIT)})`;
    const delay = swayDelay(x / width, week.placement.lag) - SWAY_PERIOD;
    const sway = animated ? ` class="s" style="--a:${n(week.placement.amp)};animation-delay:${n(delay)}s"` : '';
    const bloom = week.level > 1
      ? `<g${animated ? ` class="f" style="--a:${n(week.placement.amp)};animation-delay:${n(delay + BLOOM_LAG)}s"` : ''}><use href="#b${week.level}" transform="${place}"/></g>`
      : '';
    lilies += `<g transform="translate(${n(x)} ${n(y)})"><g${sway}><use href="#p${week.level}" transform="${place}"/>${bloom}</g></g>`;
  });

  const style = animated
    ? `<style>.s,.f{transform-box:view-box;animation:${SWAY_PERIOD}s ease-in-out infinite}.s{animation-name:s}.f{animation-name:f}${keyframes('s', PAD_SWAY)}${keyframes('f', BLOOM_SWAY)}@media (prefers-reduced-motion:reduce){.s,.f{animation:none}}</style>`
    : '';

  let foot = '';
  if (caption) {
    const y = pondHeight + 22;
    let x = width - edge;
    let key = '';
    // Anchor each label's end, so the key keeps the caption's padding regardless of font metrics.
    // A year with no contributions has nothing to scale: it says so instead.
    if (pond.total === 0) key = `<text x="${n(x)}" y="${y}" text-anchor="end">${escape(stillLine(since, ended))}</text>`;
    for (const level of [4, 3, 2, 1] as Level[]) {
      if (pond.total === 0) break;
      const range = rangeFor(pond.scale, level);
      if (!range) continue;
      const text = level === 4 ? `${range}/week` : range;
      key = `<text x="${n(x)}" y="${y}" text-anchor="end">${escape(text)}</text>` + key;
      x -= text.length * 6.6 + 4;
      x -= 22;
      key = `<g transform="translate(${n(x + 9)} ${y}) scale(.18)"><use href="#p${level}"/>${level > 1 ? `<use href="#b${level}"/>` : ''}</g>` + key;
      x -= 10;
    }
    foot = `<g font-family="IBM Plex Sans, system-ui, sans-serif" font-size="12" fill="#4b5751" dominant-baseline="central">`
      + `<text x="${edge}" y="${y}" fill="#17201c">${escape(pond.countLabel)} in ${escape(pond.span)}</text>${key}</g>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">`
    + `<title>${escape(pond.summary)}</title>${style}<defs>${stages()}</defs>`
    + (caption ? `<rect width="${width}" height="${height}" fill="#ffffff"/>` : '')
    + `<rect width="${width}" height="${pondHeight}" rx="4" fill="${WATER}"/>`
    + water(width, pondHeight, clear, open) + lilies + foot + `</svg>`;
}
