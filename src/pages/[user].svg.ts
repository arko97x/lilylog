import type { APIRoute } from 'astro';
import { lookup } from '../lib/github.ts';
import { usernameFrom } from '../lib/username.ts';
import { CACHE } from '../lib/cache.ts';
import { pondSvg } from '../render/svg.ts';
import { isPast, pondFor, today, yearFrom } from '../lib/years.ts';

export const prerender = false;

// A README can only show an image, so problems are drawn too.
const notice = (text: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="48" viewBox="0 0 480 48"><rect width="480" height="48" rx="4" fill="#e7f1ef"/><text x="16" y="29" font-family="IBM Plex Sans, system-ui, sans-serif" font-size="14" fill="#17201c">${text}</text></svg>`;

export const GET: APIRoute = async ({ params }) => {
  const login = usernameFrom(params.user ?? '');
  const on = today();
  const year = yearFrom(params.year, on);
  const result = login && year !== null ? await lookup(login, { today: on, ...(year ? { year } : {}) }) : null;
  const headers = { 'content-type': 'image/svg+xml; charset=utf-8' };
  if (!result?.ok) {
    const missing = !result || result.reason === 'not-found' || result.reason === 'organisation';
    return new Response(notice(year === null ? 'Lilylog: no pond for that year' : missing ? 'Lilylog: no GitHub profile by that name' : 'Lilylog: GitHub isn’t answering; try again soon'), {
      status: missing ? 404 : 503, headers: { ...headers, ...(missing ? CACHE.missing : CACHE.never) },
    });
  }
  return new Response(pondSvg(pondFor(result.days, year, on), { animated: true, since: result.lastActive, ended: isPast(year, on) ? year! : undefined }), { headers: { ...headers, ...(isPast(year, on) ? CACHE.past : CACHE.pond) } });
};
