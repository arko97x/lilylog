// Draws the core's water field as ASCII on a canvas: one glyph per grid point,
// none where a pad has parted the water. Shared by every pond on the site.
//
// What stays put between frames (which points each pad covers, how calm the
// water is under words, what something opaque hides) is worked out once per
// layout in a Surface, so a frame only evaluates the field and sets text. Text
// goes down a row and a colour at a time, spaced to the grid with
// letterSpacing: about three times faster than one call per glyph.
import { WATER, WATER_COLORS, WATER_GLYPHS, WATER_GLYPH_SIZE, WATER_SPACING, glyphIndex } from '../core/index.ts';

/** A pad's ring of clear water, in surface pixels. */
export type Clearing = { x: number; y: number; r: number };
export type Box = { left: number; top: number; right: number; bottom: number };

const NONE = -1, HIDDEN = -2;

export type Surface = {
  width: number; height: number; columns: number; rows: number;
  /** For each grid point: the clearing covering it, NONE, or HIDDEN. */
  owner: Int16Array;
  /** For each grid point, from 0 to 1: how much of the water's churn shows. */
  calm: Float32Array | null;
};

/**
 * Prepares a `width` × `height` surface. `calm` thins the glyphs at a point, so
 * words laid over the water stay readable; nothing is drawn inside `hidden`,
 * which something opaque covers.
 */
export function waterSurface(width: number, height: number, clearings: readonly Clearing[], options: { calm?: (x: number, y: number) => number; hidden?: Box } = {}): Surface {
  const { x: sx, y: sy } = WATER_SPACING;
  const columns = Math.max(0, Math.ceil((width - sx / 2) / sx)), rows = Math.max(0, Math.ceil((height - sy / 2) / sy));
  const owner = new Int16Array(columns * rows).fill(NONE);
  const { hidden, calm } = options;
  if (hidden) {
    for (let row = Math.max(0, Math.ceil((hidden.top - sy / 2) / sy)); row < rows && sy / 2 + row * sy < hidden.bottom; row++)
      for (let column = Math.max(0, Math.ceil((hidden.left - sx / 2) / sx)); column < columns && sx / 2 + column * sx < hidden.right; column++)
        owner[row * columns + column] = HIDDEN;
  }
  clearings.forEach((c, i) => {
    const top = Math.max(0, Math.ceil((c.y - c.r - sy / 2) / sy)), bottom = Math.min(rows - 1, Math.floor((c.y + c.r - sy / 2) / sy));
    const left = Math.max(0, Math.ceil((c.x - c.r - sx / 2) / sx)), right = Math.min(columns - 1, Math.floor((c.x + c.r - sx / 2) / sx));
    for (let row = top; row <= bottom; row++) {
      const dy = sy / 2 + row * sy - c.y;
      for (let column = left; column <= right; column++) {
        const dx = sx / 2 + column * sx - c.x, k = row * columns + column;
        if (owner[k] === NONE && dx * dx + dy * dy < c.r * c.r) owner[k] = i;
      }
    }
  });
  let calmness: Float32Array | null = null;
  if (calm) {
    calmness = new Float32Array(columns * rows);
    for (let row = 0, k = 0; row < rows; row++) for (let column = 0; column < columns; column++, k++) calmness[k] = calm(sx / 2 + column * sx, sy / 2 + row * sy);
  }
  return { width, height, columns, rows, owner, calm: calmness };
}

const CODES = Array.from(WATER_GLYPHS, glyph => glyph.charCodeAt(0));
let lines: Uint16Array[] = [];

/**
 * Fills the surface with water from `field`. `parted[i]` says whether clearing
 * `i` has parted the water yet (a pad that hasn't surfaced leaves it be).
 */
export function drawWater(context: CanvasRenderingContext2D, surface: Surface, field: (x: number, y: number) => number, parted: ArrayLike<number | boolean>) {
  const { width, height, columns, rows, owner, calm } = surface;
  const { x: sx, y: sy } = WATER_SPACING;
  context.fillStyle = WATER;
  context.fillRect(0, 0, width, height);
  context.font = `${WATER_GLYPH_SIZE}px "IBM Plex Mono", "Lilylog Mono", monospace`;
  context.textBaseline = 'middle';
  // Without canvas letterSpacing (older browsers), glyphs go one at a time.
  const byRow = typeof (context as { letterSpacing?: unknown }).letterSpacing === 'string';
  let advance = 0;
  if (byRow) {
    context.letterSpacing = '0px';
    advance = context.measureText('o').width;
    context.letterSpacing = `${sx - advance}px`;
    context.textAlign = 'left';
    if (lines.length !== CODES.length || lines[0]!.length < columns) lines = CODES.map(() => new Uint16Array(columns));
  } else context.textAlign = 'center';

  const last = new Int32Array(CODES.length);
  for (let row = 0, k = 0; row < rows; row++) {
    const y = sy / 2 + row * sy;
    if (byRow) { last.fill(-1); for (const line of lines) line.fill(32, 0, columns); }
    for (let column = 0; column < columns; column++, k++) {
      const o = owner[k]!;
      if (o === HIDDEN || (o >= 0 && parted[o])) continue;
      const x = sx / 2 + column * sx;
      let index = glyphIndex(field(x, y));
      if (index && calm) index = Math.round(index * calm[k]!);
      if (!index) continue;
      if (byRow) { lines[index]![column] = CODES[index]!; last[index] = column; }
      else { context.fillStyle = WATER_COLORS[index]!; context.fillText(WATER_GLYPHS[index]!, x, y); }
    }
    if (byRow) for (let index = 1; index < CODES.length; index++) {
      if (last[index]! < 0) continue;
      context.fillStyle = WATER_COLORS[index]!;
      context.fillText(String.fromCharCode.apply(null, lines[index]!.subarray(0, last[index]! + 1) as unknown as number[]), sx / 2 - advance / 2, y);
    }
  }
}
