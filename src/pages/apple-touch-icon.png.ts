import type { APIRoute } from 'astro';
import { markSvg, toPng } from '../render/png.ts';

export const prerender = true;
// Home screens crop to a rounded square, so the mark sits on the page colour.
export const GET: APIRoute = () => new Response(toPng(markSvg('#fbfcfa'), 180), { headers: { 'content-type': 'image/png' } });
