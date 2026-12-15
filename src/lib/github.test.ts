import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysFrom, daysFromPage, halves, lookup, lookupFrom, spanFor } from './github.ts';
import { FRESH_KEEP } from './cache.ts';

const calendar = (days: [string, number][]) => ({ contributionCalendar: { weeks: [{ contributionDays: days.map(([date, contributionCount]) => ({ date, contributionCount })) }] } });

test('asks for two halves that cover the whole weeks, each under a year', () => {
  const { from, to } = spanFor('2026-12-10');
  const h = halves(from, to);
  assert.equal(h.from1, '2025-12-07T00:00:00Z');
  assert.equal(h.to2, '2026-12-10T23:59:59Z');
  assert.equal(Date.parse(h.from2) - Date.parse(h.to1), 1000);
  for (const [from, to] of [[h.from1, h.to1], [h.from2, h.to2]] as const) assert.ok(Date.parse(to) - Date.parse(from) < 366 * 86_400_000);
});

test('a year covers 1 January to 31 December, or to today while it’s under way', () => {
  assert.deepEqual(spanFor('2026-12-10', 2024), { from: '2024-01-01', to: '2024-12-31' });
  assert.deepEqual(spanFor('2026-12-10', 2026), { from: '2026-01-01', to: '2026-12-10' });
  const h = halves('2024-01-01', '2024-12-31');
  assert.equal(h.from1, '2024-01-01T00:00:00Z');
  assert.equal(h.to2, '2024-12-31T23:59:59Z');
});

test('joins the halves, keeping each day once and only the days asked for', () => {
  const days = daysFrom([calendar([['2025-12-06', 9], ['2025-12-07', 1], ['2026-06-08', 2]]), calendar([['2026-06-08', 2], ['2026-06-09', 3]])], '2025-12-07', '2026-12-10');
  assert.deepEqual(days, [{ date: '2025-12-07', count: 1 }, { date: '2026-06-08', count: 2 }, { date: '2026-06-09', count: 3 }]);
});

test('reads people, organisations, missing names and failures', () => {
  const user = { login: 'Octocat', name: 'The Octocat', first: calendar([['2026-01-01', 4]]), second: calendar([]) };
  assert.deepEqual(lookupFrom(200, { data: { owner: { __typename: 'User' }, user } }, '2025-12-07', '2026-12-10'),
    { ok: true, profile: { login: 'Octocat', name: 'The Octocat' }, days: [{ date: '2026-01-01', count: 4 }], source: 'api' });
  // The years to choose from come with the calendar.
  const years = lookupFrom(200, { data: { owner: { __typename: 'User' }, user: { ...user, years: { contributionYears: [2026, 2025, 1999] } } } }, '2025-12-07', '2026-12-10');
  assert.deepEqual(years.ok && years.years, [2026, 2025]);
  assert.deepEqual(lookupFrom(200, { data: { owner: { __typename: 'Organization' }, user: null } }, '', ''), { ok: false, reason: 'organisation' });
  assert.deepEqual(lookupFrom(200, { data: { owner: null, user: null }, errors: [{ type: 'NOT_FOUND' }] }, '', ''), { ok: false, reason: 'not-found' });
  assert.deepEqual(lookupFrom(200, { errors: [{ type: 'RATE_LIMITED' }] }, '', ''), { ok: false, reason: 'rate-limited' });
  assert.deepEqual(lookupFrom(401, null, '', ''), { ok: false, reason: 'unavailable' });
});

// A profile calendar in the shape GitHub serves it: cells by date, tooltips by cell id.
const page = (days: [string, string][], stated: string, span = 'the last year') =>
  `<h2 class="f4 text-normal mb-2">\n      ${stated}\n      contributions\n        in ${span}\n</h2><table>` +
  days.map(([date], i) => `<td tabindex="0" data-ix="0" aria-describedby="legend" data-date="${date}" id="day-${i}" data-level="1"></td>`).join('') +
  '</table>' + days.map(([, text], i) => `<tool-tip id="tip-${i}" for="day-${i}" popover="manual">${text}</tool-tip>`).join('') +
  '<tool-tip for="legend">Less</tool-tip>';

test('reads a profile calendar only when its days add up to the total it states', () => {
  const days: [string, string][] = [['2025-12-07', 'No contributions on December 7th.'], ['2025-12-08', '1 contribution on December 8th.'], ['2025-12-09', '1,204 contributions on December 9th.']];
  assert.deepEqual(daysFromPage(page(days, '1,205'), '2025-12-07', '2026-12-10'),
    [{ date: '2025-12-07', count: 0 }, { date: '2025-12-08', count: 1 }, { date: '2025-12-09', count: 1204 }]);
  // Keeps only the days asked for.
  assert.deepEqual(daysFromPage(page(days, '1,205'), '2025-12-07', '2025-12-08')?.length, 2);
  // A total that doesn't add up, a day that can't be read, a calendar that starts late, or no calendar: none of them make a pond.
  assert.equal(daysFromPage(page(days, '1,206'), '2025-12-07', '2026-12-10'), null);
  assert.equal(daysFromPage(page([...days, ['2025-12-10', 'Something new on December 10th.']], '1,205'), '2025-12-07', '2026-12-10'), null);
  assert.equal(daysFromPage(page(days.slice(1), '1,205'), '2025-12-07', '2026-12-10'), null);
  assert.equal(daysFromPage('<html></html>', '2025-12-07', '2026-12-10'), null);
  // A year's calendar states its total for that year.
  assert.equal(daysFromPage(page(days, '1,205', '2025'), '2025-12-07', '2025-12-31')?.length, 3);
  assert.equal(daysFromPage(page(days, '1,205', 'a while'), '2025-12-07', '2025-12-31'), null);
});

// lookup() with GitHub stood in for: counts the requests it would have sent.
const stubGitHub = (t: import('node:test').TestContext, answer: (body: string) => Response) => {
  const asked: string[] = [];
  process.env.GITHUB_TOKEN = 'test-token';
  t.mock.method(globalThis, 'fetch', async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    asked.push(url);
    return url.includes('graphql') ? answer(String(JSON.parse(String(init?.body ?? '{}')).query ?? '')) : new Response('', { status: 404 });
  });
  t.mock.method(console, 'warn', () => {});
  t.mock.method(console, 'error', () => {});
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-14T12:00:00Z') });
  return asked;
};
const person = (login: string) => () => Response.json({ data: { owner: { __typename: 'User' }, user: { login, name: null, first: calendar([['2026-01-01', 4]]), second: calendar([]) } } });

test('reuses a recent answer, and a fresh ask only a very recent one', async t => {
  const asked = stubGitHub(t, person('reuse'));
  const first = await lookup('reuse');
  assert.equal(first.ok, true);
  assert.equal(first.fetched, Date.parse('2026-12-14T12:00:00Z'));
  const sent = asked.length;
  t.mock.timers.tick(61_000);
  const again = await lookup('reuse');
  assert.equal(asked.length, sent, 'a five-minute-old answer is reused');
  assert.equal(again.fetched, first.fetched, 'and says when it came from GitHub');
  const fresh = await lookup('reuse', { keep: FRESH_KEEP });
  assert.ok(asked.length > sent, 'a fresh ask goes back to GitHub');
  assert.equal(fresh.fetched, first.fetched + 61_000);
});

test('holds a failure back for half a minute, then asks again', async t => {
  const asked = stubGitHub(t, () => new Response('', { status: 502 }));
  assert.deepEqual(await lookup('failing'), { ok: false, reason: 'unavailable', fetched: Date.parse('2026-12-14T12:00:00Z') });
  const sent = asked.length;
  t.mock.timers.tick(29_000);
  await lookup('failing');
  assert.equal(asked.length, sent, 'GitHub isn’t asked again straight away');
  t.mock.timers.tick(2_000);
  await lookup('failing');
  assert.ok(asked.length > sent);
});

test('an empty year says when the last contribution was, from up to ten earlier years', async t => {
  const asked = stubGitHub(t, body => {
    if (body.includes('contributionYears') && !body.includes('owner')) return Response.json({ data: { user: { contributionsCollection: { contributionYears: [2026, 2025, 2024] } } } });
    if (body.includes('y2024')) {
      assert.match(body, /y2025: contributionsCollection\(from: "2025-01-01T00:00:00Z", to: "2025-12-13T23:59:59Z"\)/, 'stops the day before the pond begins');
      assert.doesNotMatch(body, /y2026/);
      return Response.json({ data: { user: { y2025: calendar([['2025-06-01', 0]]), y2024: calendar([['2024-04-02', 1], ['2024-01-05', 3]]) } } });
    }
    return Response.json({ data: { owner: { __typename: 'User' }, user: { login: 'quiet', name: null, first: calendar([['2026-01-01', 0]]), second: calendar([]) } } });
  });
  const result = await lookup('quiet');
  assert.equal(result.ok && result.lastActive, '2024-04');
  assert.equal(asked.filter(url => url.includes('graphql')).length, 3);
});

test('a busy year doesn’t ask about earlier ones', async t => {
  const asked = stubGitHub(t, person('busy'));
  const result = await lookup('busy');
  assert.equal(result.ok && result.lastActive, undefined);
  assert.equal(asked.filter(url => url.includes('graphql')).length, 1);
});
