import type { APIRoute } from 'astro';
import { usernameFrom } from '../lib/username.ts';

// The form without JavaScript: send a valid name to its pond, anything else back home.
export const prerender = false;
export const GET: APIRoute = ({ url, redirect }) => {
  const typed = url.searchParams.get('u') ?? '';
  const name = usernameFrom(typed);
  return redirect(name ? `/${name}` : `/?u=${encodeURIComponent(typed.slice(0, 100))}`, 303);
};
