import type { APIRoute } from 'astro';
import { describePond } from '../core/index.ts';
import { sampleYear } from '../lib/sample.ts';
import { pondSvg } from '../render/svg.ts';
import { toPng } from '../render/png.ts';

// The landing page's preview: its made-up pond, still and without a caption,
// since it shows nobody's numbers.
export const prerender = true;
export const GET: APIRoute = () => new Response(toPng(pondSvg(describePond(sampleYear()), { animated: false, caption: false }), 1200), { headers: { 'content-type': 'image/png' } });
