// How long Netlify's CDN keeps an answer. A pond is fresh for an hour and served
// stale for a day while it refreshes, so a visit never waits on GitHub and a
// GitHub outage still shows the last pond. Pond pages and embeds then ask for
// `fresh`: the same pond, never more than 90 seconds old (a minute at the CDN,
// plus half a minute in a warm function), made at most once a minute however
// many people ask (scripts/fresh.ts). A missing profile is
// rechecked sooner; failures are never kept. `durable` shares one cached copy
// across Netlify's edge, so GitHub is asked once per pond, not once per region.
export const CACHE = {
  pond: { 'cache-control': 'public, max-age=300', 'netlify-cdn-cache-control': 'public, durable, s-maxage=3600, stale-while-revalidate=86400' },
  fresh: { 'cache-control': 'no-store', 'netlify-cdn-cache-control': 'public, durable, s-maxage=60' },
  // A year that's over barely changes: a week, then a week more while it's remade.
  past: { 'cache-control': 'public, max-age=3600', 'netlify-cdn-cache-control': 'public, durable, s-maxage=604800, stale-while-revalidate=604800' },
  missing: { 'cache-control': 'public, max-age=60', 'netlify-cdn-cache-control': 'public, durable, s-maxage=600' },
  never: { 'cache-control': 'no-store' },
} as const;

/** The oldest answer, in milliseconds, a `fresh` request may reuse from a warm function. */
export const FRESH_KEEP = 30_000;

export function setCache(headers: Headers, kind: keyof typeof CACHE) {
  for (const [name, value] of Object.entries(CACHE[kind])) headers.set(name, value);
}
