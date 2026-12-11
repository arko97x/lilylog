import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describePond, positionOf, type ContributionDay } from '../core/index.ts';
import { FORMATS, FOOT, mediaLayout, mediaSize } from './formats.ts';

const DAY = 864e5;
const yearOf = (days: number): ContributionDay[] => Array.from({ length: days }, (_, i) => ({
  date: new Date(Date.UTC(2025, 11, 7) + i * DAY).toISOString().slice(0, 10),
  count: (i * 5) % 7,
}));
// A full year with this week begun, a year of whole weeks, and a short year.
const ponds = [371, 364, 120].map(days => describePond(yearOf(days)));

test('every size is the pixels it promises, and even, as video encoders need', () => {
  for (const pond of ponds) for (const format of FORMATS) {
    const { width, height } = mediaSize(pond.weeks.length, format);
    assert.equal(width, format.width, format.id);
    if (format.height) assert.equal(height, format.height, format.id);
    assert.equal(width % 2, 0, `${format.id} width`);
    assert.equal(height % 2, 0, `${format.id} height ${height}`);
  }
});

// A lily is drawn in a box `size` across around its centre (off-scale weeks a little larger), nudged off its cell as on the page.
test('every lily is drawn on the water, clear of a story’s controls', () => {
  for (const pond of ponds) for (const format of FORMATS) {
    const { width, water, columns, cell, left, top } = mediaLayout(pond.weeks.length, format);
    const safe = format.safe ?? 0;
    pond.weeks.forEach((week, i) => {
      const p = positionOf(i, columns, week.placement);
      const x = left + p.x * cell, y = top + p.y * cell, half = cell * p.scale * (week.offScale ? 1.16 : 1) / 2;
      const name = `${format.id}, week ${i}`;
      assert.ok(x - half >= 0 && x + half <= width, `${name} across`);
      assert.ok(y - half >= safe && y + half <= water, `${name} down`);
    });
  }
});

test('the caption and key always have their strip below the water', () => {
  for (const format of FORMATS) {
    const { height, water } = mediaLayout(53, format);
    assert.ok(height - water >= FOOT - .5, format.id); // the original rounds to whole pixels
  }
});
