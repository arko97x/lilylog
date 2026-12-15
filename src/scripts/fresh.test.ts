import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describePond } from '../core/index.ts';
import { sampleYear } from '../lib/sample.ts';
import { pondView } from '../render/pond-html.ts';
import { CACHE, FRESH_KEEP } from '../lib/cache.ts';
import { isNewer, isView, worthAsking } from './fresh.ts';

const at = 1_765_000_000_000;
const view = (fetched: number, source: 'profile' | 'api' = 'profile') => JSON.parse(JSON.stringify(pondView(describePond(sampleYear()), 'octocat', { fetched, source })));

test('takes a pond only when it is newer', () => {
  assert.equal(isNewer({ fetched: at, source: 'profile' }, view(at + 1)), true);
  assert.equal(isNewer({ fetched: at, source: 'profile' }, view(at)), false);
  assert.equal(isNewer({ fetched: at, source: 'profile' }, view(at - 60_000)), false, 'an older copy never replaces a newer one');
  assert.equal(isNewer({ fetched: Number.NaN }, view(at)), true, 'a pond with no time is caught up');
});

test('never trades a profile’s own count for the API’s', () => {
  assert.equal(isNewer({ fetched: at, source: 'profile' }, view(at + 1, 'api')), false);
  assert.equal(isNewer({ fetched: at, source: 'api' }, view(at + 1, 'profile')), true);
  assert.equal(isNewer({ fetched: at, source: 'api' }, view(at + 1, 'api')), true);
});

test('ignores anything that isn’t a pond to draw', () => {
  const good = view(at + 1);
  assert.equal(isView(good), true);
  for (const bad of [null, 'pond', { error: 'unavailable' }, { ...good, weeks: [] }, { ...good, ranges: [] },
    { ...good, weeks: [{ ...good.weeks[0], level: 7 }] }, { ...good, weeks: [{ ...good.weeks[0], placement: { dx: 0 } }] }]) {
    assert.equal(isView(bad), false);
    assert.equal(isNewer({ fetched: at }, bad), false);
  }
});

test('a fresh pond is never served stale, and is at most 90 seconds old', () => {
  const cdn = CACHE.fresh['netlify-cdn-cache-control'];
  assert.doesNotMatch(cdn, /stale-while-revalidate/);
  assert.match(CACHE.fresh['cache-control'], /no-store/);
  const seconds = Number(cdn.match(/s-maxage=(\d+)/)?.[1]);
  assert.ok(seconds * 1000 + FRESH_KEEP <= 90_000);
});

test('doesn’t ask about a pond fetched in the last two minutes, unless the clock is off', () => {
  assert.equal(worthAsking({ fetched: at }, at + 60_000), false);
  assert.equal(worthAsking({ fetched: at }, at + 3 * 60_000), true);
  assert.equal(worthAsking({ fetched: at }, at - 30_000), false, 'a clock a little behind');
  assert.equal(worthAsking({ fetched: at }, at - 10 * 60_000), true, 'a clock far behind');
  assert.equal(worthAsking({ fetched: Number.NaN }, at), true);
});
