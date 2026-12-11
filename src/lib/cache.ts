// How long Netlify's CDN keeps an answer. A pond is fresh for an hour and served
// stale for a day while it refreshes; a missing profile is rechecked sooner;
// failures are never kept. `durable` shares one cached copy across Netlify's
// edge, so GitHub is asked once per pond, not once per region.
export const CACHE = {
  pond: { 'cache-control': 'public, max-age=300', 'netlify-cdn-cache-control': 'public, durable, s-maxage=3600, stale-while-revalidate=86400' },
  missing: { 'cache-control': 'public, max-age=60', 'netlify-cdn-cache-control': 'public, durable, s-maxage=600' },
  never: { 'cache-control': 'no-store' },
} as const;

export function setCache(headers: Headers, kind: keyof typeof CACHE) {
  for (const [name, value] of Object.entries(CACHE[kind])) headers.set(name, value);
}
