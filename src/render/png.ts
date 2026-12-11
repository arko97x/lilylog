// SVG to PNG with resvg, using the fonts the SVG names. Server only.
import { Resvg } from '@resvg/resvg-js';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEGEND_SHAPE, lilyDots, type Dot } from '../core/index.ts';

// Bundling moves this file, so the fonts are found from the project root. The
// deployed function carries them (`includeFiles` in astro.config.mjs) under its
// own root: usually the working directory, else a folder above the bundled code.
export const FONT_FILES = ['src/render/fonts/IBMPlexMono-Regular.ttf', 'src/render/fonts/IBMPlexSans-Regular.ttf'];
const above = (from: string) => { const all = [from]; while (dirname(all.at(-1)!) !== all.at(-1)) all.push(dirname(all.at(-1)!)); return all; };
const roots = [process.cwd(), process.env.LAMBDA_TASK_ROOT, ...above(dirname(fileURLToPath(import.meta.url)))].filter((root): root is string => !!root);
const fonts = FONT_FILES.map(file => roots.map(root => join(root, file)).find(path => existsSync(path)))
  .filter((path): path is string => !!path);
if (fonts.length < FONT_FILES.length) console.error(`Lilylog: PNG fonts missing; looked in ${roots.join(', ')}`);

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
