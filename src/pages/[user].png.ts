import type { APIRoute } from 'astro';
import { describePond } from '../core/index.ts';
import { lookup } from '../lib/github.ts';
import { usernameFrom } from '../lib/username.ts';
import { CACHE } from '../lib/cache.ts';
import { PICTURE_WIDTH, pondSvg } from '../render/svg.ts';
import { toPng } from '../render/png.ts';

export const prerender = false;

export const GET: APIRoute = async ({ params, url }) => {
  const login = usernameFrom(params.user ?? '');
  const result = login ? await lookup(login) : null;
  if (!result?.ok) {
    const missing = !result || result.reason === 'not-found' || result.reason === 'organisation';
    return new Response('No pond', { status: missing ? 404 : 503, headers: missing ? CACHE.missing : CACHE.never });
  }
  const png = toPng(pondSvg(describePond(result.days), { animated: false, since: result.lastActive }), PICTURE_WIDTH);
  const headers: Record<string, string> = { 'content-type': 'image/png', ...CACHE.pond };
  if (url.searchParams.has('download')) headers['content-disposition'] = `attachment; filename="${result.profile.login}-pond.png"`;
  return new Response(png, { headers });
};
