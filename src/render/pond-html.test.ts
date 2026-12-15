import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describePond, rangeFor, type Level } from '../core/index.ts';
import { sampleYear } from '../lib/sample.ts';
import { cellHtml, pondCaption, pondHtml, pondView, recordingData } from './pond-html.ts';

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
