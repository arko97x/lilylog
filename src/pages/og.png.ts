import type { APIRoute } from 'astro';
import { describePond } from '../core/index.ts';
import { sampleYear } from '../lib/sample.ts';
import { pondSvg, pondSvgSize } from '../render/svg.ts';
import { toPng } from '../render/png.ts';

// The landing page's preview: its made-up pond, still and without a caption,
// since it shows nobody's numbers. Link cards (X, LinkedIn, Facebook) show
// 1.91:1, so the pond is cropped to that from its middle; the crop also takes
// off its rounded corners, leaving no transparent pixels.
export const prerender = true;
const OG = { width: 1200, height: 630 };

export const GET: APIRoute = () => {
  const pond = describePond(sampleYear());
  const svg = pondSvg(pond, { animated: false, caption: false });
  const { width, height } = pondSvgSize(pond.weeks.length, { caption: false });
  const tall = width * OG.height / OG.width;
  const root = `width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"`;
  if (!svg.includes(root)) throw new Error('og.png: the pond SVG’s root changed; update the crop');
  const framed = svg.replace(root, `width="${width}" height="${tall}" viewBox="0 ${(height - tall) / 2} ${width} ${tall}"`);
  return new Response(toPng(framed, OG.width), { headers: { 'content-type': 'image/png' } });
};
