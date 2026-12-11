import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { test } from 'node:test';
import { describePond, rangeFor, type ContributionDay, type Level } from '../core/index.ts';
import { pondSvg } from './svg.ts';

const DAY = 864e5;
const year: ContributionDay[] = Array.from({ length: 371 }, (_, i) => ({
  date: new Date(Date.UTC(2025, 11, 7) + i * DAY).toISOString().slice(0, 10),
  count: Math.floor(i / 7) % 6 === 2 ? 0 : (i * 7 + Math.floor(i / 7) * 3) % 9,
}));
const pond = describePond(year);

test('the README pond is the same every time, and small enough to send', () => {
  const svg = pondSvg(pond, { animated: true });
  assert.equal(svg, pondSvg(describePond(year), { animated: true }));
  assert.ok(svg.startsWith('<svg'));
  assert.ok(gzipSync(svg).length < 40_000, `gzipped ${gzipSync(svg).length} bytes`);
});

test('it prints the same scale as the pond', () => {
  const svg = pondSvg(pond, { animated: false });
  for (const level of [1, 2, 3, 4] as Level[]) {
    const range = rangeFor(pond.scale, level);
    if (range) assert.ok(svg.includes(`>${range}`), `missing ${range}`);
  }
  assert.ok(svg.includes(pond.countLabel));
});

test('one lily for each week that has contributions', () => {
  const svg = pondSvg(pond, { animated: false });
  const lilies = svg.match(/<use href="#p[1-4]" transform="rotate/g)?.length ?? 0;
  assert.equal(lilies, pond.weeks.filter(week => week.level > 0).length);
});

test('a still pond has no animation, and a moving one stops for reduced motion', () => {
  assert.ok(!pondSvg(pond, { animated: false }).includes('@keyframes'));
  const moving = pondSvg(pond, { animated: true });
  assert.ok(moving.includes('@keyframes') && moving.includes('prefers-reduced-motion'));
});
