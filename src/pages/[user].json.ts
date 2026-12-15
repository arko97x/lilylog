import type { APIRoute } from 'astro';
import { describePond } from '../core/index.ts';
import { lookup } from '../lib/github.ts';
import { usernameFrom } from '../lib/username.ts';
import { CACHE, FRESH_KEEP } from '../lib/cache.ts';
import { pondView } from '../render/pond-html.ts';

export const prerender = false;

// A pond ready to draw, for the <lily-log> embed on any site: computed here, so
// the embed carries no scale or placement logic. Cached like the pond page.
// With ?fresh it is never more than 90 seconds old: pond pages and embeds
// ask for it after drawing, to catch up a pond the CDN served stale.
export const GET: APIRoute = async ({ params, url }) => {
  const login = usernameFrom(params.user ?? '');
  const fresh = url.searchParams.has('fresh');
  const result = login ? await lookup(login, fresh ? { keep: FRESH_KEEP } : {}) : null;
  const headers = { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' };
  if (!result?.ok) {
    const reason = !result ? 'not-found' : result.reason;
    const missing = reason === 'not-found' || reason === 'organisation';
    return new Response(JSON.stringify({ error: reason }), { status: missing ? 404 : 503, headers: { ...headers, ...(missing ? CACHE.missing : CACHE.never) } });
  }
  const view = pondView(describePond(result.days), result.profile.login, result);
  // Four decimals is finer than any drawing uses (the page keeps three).
  const body = JSON.stringify(view, (_, value) => typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
  return new Response(body, { headers: { ...headers, ...(fresh ? CACHE.fresh : CACHE.pond) } });
};
