import type { APIRoute } from 'astro';
import { llmsText } from '../lib/llms.ts';
import { siteOrigin } from '../lib/snippets.ts';

// Lilylog for language models and coding assistants, written when the site builds.
export const prerender = true;
export const GET: APIRoute = ({ site, url }) =>
  new Response(llmsText(siteOrigin(site, url)), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
