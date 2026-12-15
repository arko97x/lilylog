import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describePond } from '../core/index.ts';
import { isEmpty, pondHtml, pondView, recordingData } from './pond-html.ts';
import { pondSvg } from './svg.ts';
import { stillLine } from './still.ts';

const quiet = describePond(Array.from({ length: 371 }, (_, i) => ({ date: new Date(Date.UTC(2025, 11, 7) + i * 86_400_000).toISOString().slice(0, 10), count: 0 })));

test('says since when the water has been still, when that’s known', () => {
  assert.equal(stillLine('2024-04'), 'Still water since April 2024.');
  assert.equal(stillLine(), 'Still water.');
  assert.equal(stillLine('2024-13'), 'Still water.');
  assert.equal(stillLine('soon'), 'Still water.');
});

test('an empty pond shows the line instead of a key, on the page and in every picture', () => {
  const view = pondView(quiet, 'quiet', { lastActive: '2024-04' });
  assert.equal(isEmpty(view), true);
  const html = pondHtml(view);
  assert.match(html, /<div class="pond__water"[^>]* data-empty>/);
  assert.match(html, /<figcaption class="pond__caption" data-empty>/);
  assert.ok(html.includes('<p class="pond__still">Still water since April 2024.</p>'));
  assert.equal(recordingData(view).still, stillLine('2024-04'));
  const svg = pondSvg(quiet, { animated: false, since: '2024-04' });
  assert.ok(svg.includes(stillLine('2024-04')));
  assert.ok(!svg.includes('/week'));
});

test('a pond with lilies keeps its key', () => {
  const busy = describePond([{ date: '2026-01-01', count: 3 }]);
  const view = pondView(busy, 'busy');
  assert.equal(isEmpty(view), false);
  assert.doesNotMatch(pondHtml(view), /data-empty/);
  assert.equal(recordingData(view).still, null);
  assert.ok(!pondSvg(busy, { animated: false }).includes('Still water'));
});
