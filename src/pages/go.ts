import type { APIRoute } from 'astro';
import { usernameFrom } from '../lib/username.ts';
import { pondPath, yearFrom } from '../lib/years.ts';

// The forms without JavaScript: send a valid name to its pond, anything else
// back home. A pond's year picker sends its year too.
export const prerender = false;
export const GET: APIRoute = ({ url, redirect }) => {
  const typed = url.searchParams.get('u') ?? '';
  const name = usernameFrom(typed);
  const year = yearFrom(url.searchParams.get('year') ?? undefined) ?? undefined;
  return redirect(name ? `/${pondPath(name, year)}` : `/?u=${encodeURIComponent(typed.slice(0, 100))}`, 303);
};
