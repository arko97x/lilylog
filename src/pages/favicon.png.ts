import type { APIRoute } from 'astro';
import { markSvg, toPng } from '../render/png.ts';

export const prerender = true;
export const GET: APIRoute = () => new Response(toPng(markSvg(), 64), { headers: { 'content-type': 'image/png' } });
