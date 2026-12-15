// Contribution calendars, as each profile shows them. Server only: the token
// comes from the environment and never reaches the browser.
//
// The days come from the calendar on the profile itself, the one its visitors
// see, so a pond's numbers match the profile's. GitHub's GraphQL API dates some
// contributions differently and can count slightly fewer, so it's the fallback:
// it's used when the profile's calendar can't be read or doesn't add up to the
// total the profile states. The API also says whether a name is a person, an
// organisation or nobody, and gives the person's display name.
import { readFileSync } from 'node:fs';
import { wholeWeeks, type ContributionDay } from '../core/index.ts';
import { FIRST_YEAR } from './years.ts';

export type Profile = { login: string; name: string | null };
export type Lookup =
  | { ok: true; profile: Profile; days: ContributionDay[]; source: 'profile' | 'api'; lastActive?: string; years?: number[] }
  | { ok: false; reason: 'not-found' | 'organisation' | 'rate-limited' | 'unavailable' };
/** A lookup and when its answer came from GitHub (milliseconds since 1970, server time). */
export type Fetched = Lookup & { fetched: number };

const ENDPOINT = 'https://api.github.com/graphql';
const PAGE = 'https://github.com/users/';
const DAY = 86_400_000;

// GitHub answers at most a year per contributions query, and a pond asks for 52
// whole weeks plus this one, so the range is split into two aliased halves. The
// years with contributions, for choosing another year, come with them.
const QUERY = `query ($login: String!, $from1: DateTime!, $to1: DateTime!, $from2: DateTime!, $to2: DateTime!) {
  owner: repositoryOwner(login: $login) { __typename }
  user(login: $login) {
    login
    name
    first: contributionsCollection(from: $from1, to: $to1) { contributionCalendar { weeks { contributionDays { date contributionCount } } } }
    second: contributionsCollection(from: $from2, to: $to2) { contributionCalendar { weeks { contributionDays { date contributionCount } } } }
    years: contributionsCollection { contributionYears }
  }
}`;

type Calendar = { contributionCalendar: { weeks: { contributionDays: { date: string; contributionCount: number }[] }[] } };
type Answer = {
  data?: { owner: { __typename: string } | null; user: (Profile & { first: Calendar; second: Calendar; years?: { contributionYears?: number[] } }) | null };
  errors?: { type?: string; message?: string }[];
};

const iso = (time: number) => new Date(time).toISOString().slice(0, 10);

/**
 * The days a pond covers on `today`: the last year's whole weeks, or a calendar
 * year, which stops at today while it's under way. GitHub's own year view
 * covers 1 January to 31 December, short weeks and all, and so does its pond.
 */
export function spanFor(today: string, year?: number): { from: string; to: string } {
  if (!year) return wholeWeeks(today);
  const end = `${year}-12-31`;
  return { from: `${year}-01-01`, to: end < today ? end : today };
}

/** The two halves of the range `from`–`to`, as GraphQL DateTimes. */
export function halves(from: string, to: string) {
  const start = Date.parse(`${from}T00:00:00Z`);
  const middle = iso(start + Math.floor((Date.parse(`${to}T00:00:00Z`) - start) / DAY / 2) * DAY);
  const next = iso(Date.parse(`${middle}T00:00:00Z`) + DAY);
  return {
    from1: `${from}T00:00:00Z`, to1: `${middle}T23:59:59Z`,
    from2: `${next}T00:00:00Z`, to2: `${to}T23:59:59Z`,
  };
}

/** Joins the halves into one list of days, each date once, within the range asked for. */
export function daysFrom(calendars: Calendar[], from: string, to: string): ContributionDay[] {
  const days = new Map<string, number>();
  for (const calendar of calendars) {
    for (const week of calendar.contributionCalendar.weeks) {
      for (const day of week.contributionDays) {
        if (day.date >= from && day.date <= to) days.set(day.date, day.contributionCount);
      }
    }
  }
  return [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count }));
}

/** Reads an answer from GitHub's GraphQL API into a lookup. */
export function lookupFrom(status: number, answer: Answer | null, from: string, to: string): Lookup {
  if (status === 403 || status === 429 || answer?.errors?.some(error => error.type === 'RATE_LIMITED')) return { ok: false, reason: 'rate-limited' };
  if (status !== 200 || !answer?.data) return { ok: false, reason: 'unavailable' };
  const { owner, user } = answer.data;
  if (owner?.__typename === 'Organization') return { ok: false, reason: 'organisation' };
  if (!user) return { ok: false, reason: 'not-found' };
  const years = (user.years?.contributionYears ?? []).filter(year => Number.isInteger(year) && year >= FIRST_YEAR);
  return { ok: true, profile: { login: user.login, name: user.name }, days: daysFrom([user.first, user.second], from, to), source: 'api', ...(years.length ? { years } : {}) };
}

const attribute = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const amount = (text: string) => text === 'No' ? 0 : Number(text.replace(/,/g, ''));

/**
 * The days a profile's calendar shows, within `from`–`to`. Null unless every
 * day reads clearly, the days add up to the total the page states, and the
 * calendar reaches back to `from`: a half-read page never becomes a pond.
 */
export function daysFromPage(html: string, from: string, to: string): ContributionDay[] | null {
  const dates = new Map<string, string>();
  for (const [tag] of html.matchAll(/<td\b[^>]*\sdata-date="[^"]*"[^>]*>/g)) {
    const date = attribute(tag, 'data-date'), id = attribute(tag, 'id');
    if (date && id && /^\d{4}-\d{2}-\d{2}$/.test(date)) dates.set(id, date);
  }
  const days = new Map<string, number>();
  for (const [, tag, text] of html.matchAll(/(<tool-tip\b[^>]*>)([^<]*)<\/tool-tip>/g)) {
    const date = dates.get(attribute(tag!, 'for') ?? '');
    const count = text!.match(/^\s*(No|[\d,]+) contributions? on /);
    if (date && count) days.set(date, amount(count[1]!));
  }
  const stated = html.match(/([\d,]+|No)\s+contributions?\s+in\s+(?:the\s+last\s+year|\d{4})\b/);
  if (!stated || !dates.size || days.size !== dates.size || !days.has(from)) return null;
  let sum = 0;
  for (const count of days.values()) sum += count;
  if (sum !== amount(stated[1]!)) return null;
  return [...days].filter(([date]) => date >= from && date <= to).sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count }));
}

const token = () => process.env.GITHUB_TOKEN || import.meta.env?.GITHUB_TOKEN;

// For working on the site without a token: a saved calendar, used for any name.
function fixture(login: string, from: string, to: string): Fetched | null {
  const path = import.meta.env?.DEV ? process.env.LILYLOG_CALENDAR_FIXTURE || import.meta.env.LILYLOG_CALENDAR_FIXTURE : undefined;
  if (!path) return null;
  const saved = JSON.parse(readFileSync(path, 'utf8')) as { days: ContributionDay[] };
  return { ok: true, profile: { login, name: null }, days: saved.days.filter(day => day.date >= from && day.date <= to), source: 'profile', fetched: Date.now() };
}

// A warm function keeps recent answers for a few minutes; the CDN does the rest.
// A failure is kept for half a minute, so a busy pond can't send a stream of
// requests to GitHub while it's down or while the token's hourly limit is spent.
const recent = new Map<string, Fetched>();
const KEEP = 5 * 60_000;
const KEEP_FAILURE = 30_000;

async function fromApi(login: string, from: string, to: string): Promise<Lookup> {
  const secret = token();
  if (!secret) {
    console.error('Lilylog: GITHUB_TOKEN is not set');
    return { ok: false, reason: 'unavailable' };
  }
  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/json', 'user-agent': 'lilylog' },
      body: JSON.stringify({ query: QUERY, variables: { login, ...halves(from, to) } }),
      signal: AbortSignal.timeout(8000),
    });
    const answer = await response.json().catch(() => null) as Answer | null;
    return lookupFrom(response.status, answer, from, to);
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

// An empty year: when was the last contribution before it? GitHub lists every
// year since the account began, so one more ask covers up to ten of them.
const YEARS = 'query ($login: String!) { user(login: $login) { contributionsCollection { contributionYears } } }';
const dayBefore = (date: string) => iso(Date.parse(`${date}T00:00:00Z`) - DAY);

async function ask(query: string, variables: Record<string, string>): Promise<Answer['data'] & Record<string, unknown> | null> {
  const secret = token();
  if (!secret) return null;
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/json', 'user-agent': 'lilylog' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return null;
  return ((await response.json().catch(() => null)) as { data?: Answer['data'] & Record<string, unknown> } | null)?.data ?? null;
}

/** The month ('YYYY-MM') of the last contribution before `before`, or undefined if there's none or GitHub can't say. */
export async function lastActive(login: string, before: string): Promise<string | undefined> {
  try {
    const years = ((await ask(YEARS, { login }))?.user as { contributionsCollection?: { contributionYears?: number[] } } | null)?.contributionsCollection?.contributionYears ?? [];
    const end = dayBefore(before);
    const ranges = years.filter(year => Number.isInteger(year) && `${year}-01-01` <= end).sort((a, b) => b - a).slice(0, 10)
      .map(year => ({ year, to: `${year}-12-31` < end ? `${year}-12-31` : end }));
    if (!ranges.length) return undefined;
    const query = `query ($login: String!) { user(login: $login) { ${ranges.map(({ year, to }) =>
      `y${year}: contributionsCollection(from: "${year}-01-01T00:00:00Z", to: "${to}T23:59:59Z") { contributionCalendar { weeks { contributionDays { date contributionCount } } } }`).join(' ')} } }`;
    const user = (await ask(query, { login }))?.user as Record<string, Calendar> | null | undefined;
    if (!user) return undefined;
    let last = '';
    for (const calendar of Object.values(user)) {
      for (const week of calendar?.contributionCalendar?.weeks ?? []) {
        for (const day of week.contributionDays) if (day.contributionCount > 0 && day.date < before && day.date > last) last = day.date;
      }
    }
    return last ? last.slice(0, 7) : undefined;
  } catch {
    return undefined;
  }
}

async function fromPage(login: string, from: string, to: string, year?: number): Promise<ContributionDay[] | null> {
  try {
    // A year's calendar is the one the profile shows when that year is chosen.
    const range = year ? `?from=${year}-01-01&to=${year}-12-31` : '';
    const response = await fetch(PAGE + encodeURIComponent(login) + '/contributions' + range, { headers: { 'user-agent': 'lilylog' }, signal: AbortSignal.timeout(8000) });
    return response.ok ? daysFromPage(await response.text(), from, to) : null;
  } catch {
    return null;
  }
}

const settled = (result: Lookup) => result.ok || result.reason === 'not-found' || result.reason === 'organisation';

/**
 * The calendar for `login`, as its profile shows it: 52 whole weeks and this
 * week so far, or with `year`, that calendar year. `keep` is the oldest
 * answer, in milliseconds, this may reuse.
 */
export async function lookup(login: string, { keep = KEEP, today = iso(Date.now()), year }: { keep?: number; today?: string; year?: number } = {}): Promise<Fetched> {
  const { from, to } = spanFor(today, year);
  const saved = fixture(login, from, to);
  if (saved) return saved;
  const key = `${login.toLowerCase()} ${today} ${year ?? ''}`;
  const hit = recent.get(key);
  if (hit && Date.now() - hit.fetched < (settled(hit) ? keep : Math.min(keep, KEEP_FAILURE))) return hit;
  // Both asked at once, so the fallback costs no extra wait.
  const [api, page] = await Promise.all([fromApi(login, from, to), fromPage(login, from, to, year)]);
  let result: Lookup = api;
  if (api.ok && page) result = { ...api, days: page, source: 'profile' };
  else if (api.ok) console.warn(`Lilylog: ${login}'s profile calendar didn't add up; used the API`);
  // With the API down, a calendar that adds up still makes a pond.
  else if ((api.reason === 'unavailable' || api.reason === 'rate-limited') && page) result = { ok: true, profile: { login, name: null }, days: page, source: 'profile' };
  // A year of still water: say since when, if GitHub knows. A past year
  // has ended, so it's simply still.
  const ongoing = !year || to === today;
  if (ongoing && result.ok && result.days.every(day => day.count === 0)) {
    const since = await lastActive(login, from);
    if (since) result = { ...result, lastActive: since };
  }
  const fetched: Fetched = { ...result, fetched: Date.now() };
  recent.delete(key); // re-added last, so the oldest answers go first
  recent.set(key, fetched);
  if (recent.size > 500) recent.delete(recent.keys().next().value!);
  return fetched;
}
