import assert from 'node:assert/strict';
import { test } from 'node:test';
import { grain, seeded } from './random.ts';

test('a seed always draws the same sequence', () => {
  const draw = (seed: number) => { const rand = seeded(seed); return Array.from({ length: 5 }, rand); };
  assert.deepEqual(draw(1997), draw(1997));
  assert.notDeepEqual(draw(1997), draw(1998));
  // Pinned: the pond's placement depends on these exact numbers.
  assert.deepEqual(draw(1997).map(n => n.toFixed(6)), ['0.061050', '0.754279', '0.287486', '0.860394', '0.163016']);
});

test('grain is stable, in range and varied', () => {
  const values = Array.from({ length: 400 }, (_, i) => grain(i % 20, Math.floor(i / 20), 3));
  assert.deepEqual(values, Array.from({ length: 400 }, (_, i) => grain(i % 20, Math.floor(i / 20), 3)));
  assert.ok(values.every(v => v >= 0 && v < 1));
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  assert.ok(Math.abs(mean - .5) < .05, `mean ${mean}`);
  assert.notEqual(grain(1, 2, 3), grain(2, 1, 3));
});
