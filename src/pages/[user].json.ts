import type { APIRoute } from 'astro';
import { lookup } from '../lib/github.ts';
import { usernameFrom } from '../lib/username.ts';
import { CACHE, FRESH_KEEP } from '../lib/cache.ts';
import { pondView } from '../render/pond-html.ts';
import { isPast, pondFor, today, yearFrom, yearsToOffer } from '../lib/years.ts';

export const prerender = false;

// A pond ready to draw, for the <lily-log> embed on any site: computed here, so
// the embed carries no scale or placement logic. Cached like the pond page.
// With ?fresh it is never more than 90 seconds old: pond pages and embeds
// ask for it after drawing, to catch up a pond the CDN served stale.
// /{user}/{year}.json is that year's pond (pages/[user]/[year].json.ts).
export const GET: APIRoute = async ({ params, url }) => {
  const login = usernameFrom(params.user ?? '');
  const on = today();
  const year = yearFrom(params.year, on);
  const fresh = url.searchParams.has('fresh');
  const headers = { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' };
  if (year === null) return new Response(JSON.stringify({ error: 'no-year' }), { status: 404, headers: { ...headers, ...CACHE.missing } });
  const result = login ? await lookup(login, { today: on, ...(year ? { year } : {}), ...(fresh ? { keep: FRESH_KEEP } : {}) }) : null;
  if (!result?.ok) {
    const reason = !result ? 'not-found' : result.reason;
    const missing = reason === 'not-found' || reason === 'organisation';
    return new Response(JSON.stringify({ error: reason }), { status: missing ? 404 : 503, headers: { ...headers, ...(missing ? CACHE.missing : CACHE.never) } });
  }
  const view = pondView(pondFor(result.days, year, on), result.profile.login, { ...result, ...(year ? { year } : {}), ended: isPast(year, on) });
  // The years an embed offers in its caption, as the pond page does.
  const years = yearsToOffer(result.years, year, on);
  if (years.length) view.years = years;
  // Four decimals is finer than any drawing uses (the page keeps three).
  const body = JSON.stringify(view, (_, value) => typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);
  return new Response(body, { headers: { ...headers, ...(fresh ? CACHE.fresh : isPast(year, on) ? CACHE.past : CACHE.pond) } });
};
