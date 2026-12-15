// What a pond page needs before it renders: the profile's calendar for the
// address's year, or the reason there's no pond, with the status and caching
// that go with it. /{user} and /{user}/{year} share it (components/PondPage.astro).
import { lookup, type Fetched } from './github.ts';
import { usernameFrom } from './username.ts';
import { isPast, isThisYear, today, yearFrom, yearOf } from './years.ts';
import type { CACHE } from './cache.ts';

export type PondPageData = {
  asked: string;
  login: string | null;
  year?: number;
  ended: boolean;
  on: string;
  ok: Extract<Fetched, { ok: true }> | null;
  problem: { title: string; line: string } | null;
  status: number;
  cache: keyof typeof CACHE;
  /** Where to send the visitor instead, as for this year's address, which is the last year's pond. */
  redirect?: string;
};

export async function loadPondPage(user = '', yearParam?: string): Promise<PondPageData> {
  const on = today();
  const login = usernameFrom(user);
  if (login && isThisYear(yearParam, on)) return { asked: user, login, on, problem: null, status: 302, cache: 'never', ended: false, ok: null, redirect: `/${login}` };
  const year = yearFrom(yearParam, on);
  const result = login && year !== null ? await lookup(login, { today: on, ...(year ? { year } : {}) }) : null;

  let problem: PondPageData['problem'] = null;
  if (!login) problem = { title: 'No pond here', line: 'That isn’t a GitHub username.' };
  else if (year === null) problem = { title: 'No pond here', line: `Try a year from 2008 to ${yearOf(on)}.` };
  else if (result && !result.ok && result.reason === 'not-found') problem = { title: 'No pond here', line: `GitHub has no profile called ${user}.` };
  else if (result && !result.ok && result.reason === 'organisation') problem = { title: 'That’s an organisation', line: `${login} is an organisation, and only people have contribution years. Try one of its members.` };
  else if (result && !result.ok) problem = { title: 'GitHub isn’t answering', line: 'Try again in a minute.' };

  const unavailable = result && !result.ok && (result.reason === 'rate-limited' || result.reason === 'unavailable');
  const status = problem ? (unavailable ? 503 : 404) : 200;
  const cache = problem ? (status === 404 ? 'missing' : 'never') : isPast(year, on) ? 'past' : 'pond';
  return {
    asked: user, login, on, problem, status, cache,
    ...(year ? { year } : {}),
    ended: isPast(year, on),
    ok: result?.ok ? result : null,
  };
}
