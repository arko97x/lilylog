// SVG to PNG with resvg, using the fonts the SVG names. Server only.
import { Resvg } from '@resvg/resvg-js';
import { join } from 'node:path';
import { LEGEND_SHAPE, lilyDots, type Dot } from '../core/index.ts';

// Bundling moves this file, so the fonts are found from the project root: the
// working directory in development and in the deployed function, which copies
// them in (`includeFiles` in astro.config.mjs).
export const FONT_FILES = ['src/render/fonts/IBMPlexMono-Regular.ttf', 'src/render/fonts/IBMPlexSans-Regular.ttf'];
const fonts = FONT_FILES.map(file => join(process.cwd(), file));

/** Renders an SVG document to a PNG `width` pixels wide. */
export function toPng(svg: string, width: number): Uint8Array<ArrayBuffer> {
  const png = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { fontFiles: fonts, loadSystemFonts: false, defaultFontFamily: 'IBM Plex Sans' },
  }).render().asPng();
  // A copy on its own ArrayBuffer, which a Response body accepts.
  return new Uint8Array(png);
}

const circles = (dots: Dot[]) => dots.map(d => `<circle cx="${(d.x * 100).toFixed(2)}" cy="${(d.y * 100).toFixed(2)}" r="${(d.r * 100).toFixed(2)}" fill="${d.color}"/>`).join('');

/** The still mark: a full-bloom lily on its pad, no water, on a transparent or plain ground. */
export function markSvg(background?: string): string {
  const lily = lilyDots(4, LEGEND_SHAPE);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100">${background ? `<rect x="-50" y="-50" width="100" height="100" fill="${background}"/>` : ''}${circles(lily.pad)}${circles(lily.bloom)}</svg>`;
}
