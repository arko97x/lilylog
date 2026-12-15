import type { APIRoute } from 'astro';
import { lookup } from '../lib/github.ts';
import { usernameFrom } from '../lib/username.ts';
import { CACHE } from '../lib/cache.ts';
import { PICTURE_WIDTH, pondSvg } from '../render/svg.ts';
import { toPng } from '../render/png.ts';
import { isPast, pondFor, pondPath, today, yearFrom } from '../lib/years.ts';

export const prerender = false;

export const GET: APIRoute = async ({ params, url }) => {
  const login = usernameFrom(params.user ?? '');
  const on = today();
  const year = yearFrom(params.year, on);
  const result = login && year !== null ? await lookup(login, { today: on, ...(year ? { year } : {}) }) : null;
  if (!result?.ok) {
    const missing = !result || result.reason === 'not-found' || result.reason === 'organisation';
    return new Response('No pond', { status: missing ? 404 : 503, headers: missing ? CACHE.missing : CACHE.never });
  }
  const png = toPng(pondSvg(pondFor(result.days, year, on), { animated: false, since: result.lastActive, ended: isPast(year, on) ? year! : undefined }), PICTURE_WIDTH);
  const headers: Record<string, string> = { 'content-type': 'image/png', ...(isPast(year, on) ? CACHE.past : CACHE.pond) };
  if (url.searchParams.has('download')) headers['content-disposition'] = `attachment; filename="${pondPath(result.profile.login, year).replace('/', '-')}-pond.png"`;
  return new Response(png, { headers });
};
