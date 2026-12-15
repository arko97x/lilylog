import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describePond, rangeFor, type Level } from '../core/index.ts';
import { sampleYear } from '../lib/sample.ts';
import { cellHtml, periodOf, pondCaption, pondHtml, pondView, recordingData } from './pond-html.ts';

const pond = describePond(sampleYear());
const view = pondView(pond, 'octocat', { fetched: 1_765_000_000_000, source: 'profile' });

test('a pond is its cells: the page and a later update draw the same markup', () => {
  const html = pondHtml(view);
  assert.ok(html.includes(`<ol class="pond__lilies" aria-hidden="true">${view.weeks.map(cellHtml).join('')}</ol>`));
});

test('says when its counts came from GitHub, and only when told', () => {
  assert.equal(view.fetched, 1_765_000_000_000);
  assert.equal(view.source, 'profile');
  assert.equal('fetched' in pondView(pond, 'octocat'), false);
});

test('recording data keeps the key the video prints', () => {
  const data = recordingData(view);
  assert.deepEqual(data.key, ([1, 2, 3, 4] as Level[]).map(level => rangeFor(pond.scale, level)));
  assert.equal(data.weeks.length, pond.weeks.length);
  assert.equal(pondCaption(view), `octocat · ${pond.countLabel.toLowerCase()} in the last year`);
});

test('names whose pond it is and the months it spans', () => {
  const year = describePond(Array.from({ length: 372 }, (_, i) => ({ date: new Date(Date.UTC(2025, 11, 14) + i * 86_400_000).toISOString().slice(0, 10), count: i % 5 })));
  assert.equal(periodOf(year), 'Dec 2025 – Dec 2026');
  assert.ok(pondHtml(pondView(year, 'octocat')).includes('<span class="pond__tag" aria-hidden="true"><span class="pond__login" translate="no">octocat</span><span class="pond__when"> · <span class="pond__period">Dec 2025 – Dec 2026</span></span></span>'));
  assert.equal(periodOf(describePond([])), '');
  assert.match(pondHtml(pondView(describePond([]), 'nobody')), /class="pond__tag" aria-hidden="true" hidden/);
});
