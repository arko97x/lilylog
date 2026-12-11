// The sizes a pond's picture or video can be made in, and where the pond goes
// in each. A picture and a video in the same size are drawn from this one
// layout (scripts/media.ts), so they match: same pixels, same caption and key.
// "Original" is the pond as the page shows it, with its key; the rest are
// framed for where they'll be posted. `scale` is output pixels per layout pixel:
// it keeps each format's lilies near the page's size, so the water's glyphs stay
// in proportion.
import { rowsFor } from '../core/index.ts';

export type MediaFormat = {
  id: string;
  name: string;
  /** Under the name: the shape, as people ask for it. */
  ratio: string;
  /** Output pixels, even (video encoders need it). Original has no fixed height: its pond decides. */
  width: number;
  height?: number;
  scale: number;
  /** Layout pixels kept clear at the top and bottom, where a story's own controls sit. */
  safe?: number;
  /** Completes "1,600 × 900, …" in the description: what it's for. */
  use?: string;
  /** What the button says, after "Download" for a picture or "Record" for a video. */
  action?: string;
};

export const FORMATS: MediaFormat[] = [
  { id: 'original', name: 'Original', ratio: 'As shown', width: 1080, scale: 2 },
  { id: 'x', name: 'X', ratio: '16:9', width: 1600, height: 900, scale: 2, use: 'for X', action: 'for X' },
  { id: 'linkedin', name: 'LinkedIn', ratio: '1.91:1', width: 1200, height: 628, scale: 1.6, use: 'for LinkedIn', action: 'for LinkedIn' },
  { id: 'instagram', name: 'Instagram', ratio: '4:5', width: 1080, height: 1350, scale: 2, use: 'for Instagram', action: 'for Instagram' },
  { id: 'story', name: 'Story', ratio: '9:16', width: 1080, height: 1920, scale: 2, safe: 125, use: 'for stories', action: 'story' },
  { id: 'square', name: 'Square', ratio: '1:1', width: 1080, height: 1080, scale: 2, use: 'for square feeds', action: 'square' },
];

/** Layout pixels: the margin around the lilies, and the strip below the water for the caption and key. */
export const EDGE = 14, FOOT = 64;

/**
 * Where the pond goes in a format, in layout pixels. The original keeps the
 * page's nine columns and grows to fit them. A fixed frame is water above a
 * strip for the caption and key; its weeks reflow into whichever column count
 * gives the largest lilies, still oldest first and reading left to right, and
 * the grid is centred on the water.
 */
export function mediaLayout(weeks: number, format: MediaFormat) {
  const scale = format.scale, width = format.width / scale;
  if (!format.height) {
    const columns = 9, cell = (width - 2 * EDGE) / columns;
    const water = rowsFor(weeks, columns) * cell + 2 * EDGE;
    return { scale, width, height: Math.round(water + FOOT), water, columns, cell, left: EDGE, top: EDGE };
  }
  const height = format.height / scale, safe = format.safe ?? 0;
  const water = height - FOOT - safe;
  const room = { width: width - 2 * EDGE, height: water - safe - 2 * EDGE };
  let best = { columns: 9, cell: 0 };
  for (let columns = 4; columns <= 18; columns++) {
    const cell = Math.min(room.width / columns, room.height / rowsFor(weeks, columns));
    // Near-ties go to the page's nine columns, so a pond keeps its familiar shape where it can.
    if (cell > best.cell + .5 || (Math.abs(cell - best.cell) <= .5 && Math.abs(columns - 9) < Math.abs(best.columns - 9))) best = { columns, cell };
  }
  const rows = rowsFor(weeks, best.columns);
  return {
    scale, width, height, water, columns: best.columns, cell: best.cell,
    left: (width - best.columns * best.cell) / 2, top: safe + EDGE + (room.height - rows * best.cell) / 2,
  };
}

/** A format's picture and video size in pixels, for a pond of `weeks` weeks. */
export function mediaSize(weeks: number, format: MediaFormat) {
  const { scale, width, height } = mediaLayout(weeks, format);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
