import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { STONE_LIFETIME, WATER_COLORS, WATER_GLYPHS, breaths, glyphIndex, waterAt, type Ripple } from './water.ts';

/** Sample a 300×200 pixel patch of water on the character grid. */
function sample(field: (x: number, y: number) => number) {
  const values: number[] = [];
  for (let y = 3.4; y < 200; y += 6.8) for (let x = 2.05; x < 300; x += 4.1) values.push(field(x, y));
  return values;
}

describe('water', () => {
  test('stays within the glyph range at any moment', () => {
    for (const time of [0, 1234, 60_000, 299_999]) {
      for (const value of sample(waterAt(time))) {
        assert.ok(value >= 0 && value <= .999);
        assert.ok(glyphIndex(value) < WATER_GLYPHS.length);
      }
    }
    assert.equal(WATER_COLORS.length, WATER_GLYPHS.length);
  });

  test('is the same field for the same moment', () => {
    assert.deepEqual(sample(waterAt(42_000)), sample(waterAt(42_000)));
  });

  test('moves over time', () => {
    assert.notDeepEqual(sample(waterAt(0)), sample(waterAt(500)));
  });

  test('a stone ripples the water, then settles', () => {
    const stone: Ripple = { x: 150, y: 100, started: 10_000, kind: 'stone' };
    const difference = (time: number) => {
      const calm = sample(waterAt(time));
      const rippled = sample(waterAt(time, [stone]));
      return Math.max(...calm.map((value, i) => Math.abs(value - rippled[i]!)));
    };
    assert.ok(difference(10_300) > .2);
    assert.ok(difference(10_000 + STONE_LIFETIME) < .05);
    assert.equal(difference(9_000), 0, 'a stone not yet thrown changes nothing');
  });

  test('a ring is felt only near its front, and nowhere else changes', () => {
    // The field as it was before rings were cut off past their front.
    const uncut = (time: number, ripples: Ripple[]) => {
      const calm = waterAt(time);
      return (x: number, y: number) => {
        let displacement = 0;
        for (const ripple of ripples) {
          const age = (time - ripple.started) / 1000;
          if (age < 0) continue;
          const distance = Math.hypot(x - ripple.x, y - ripple.y);
          const front = distance - age * (ripple.kind === 'breath' ? 30 : 105);
          displacement += ripple.kind === 'breath'
            ? Math.cos(front * .24) * Math.exp(-Math.abs(front) / 10) * Math.exp(-age * .9) * 1.9
            : Math.cos(front * .13) * Math.exp(-Math.abs(front) / 24) * Math.exp(-age * .42) * 1.4;
        }
        const base = (calm(x, y) - .44) / .16;
        return Math.max(0, Math.min(.999, .44 + base * .16 + displacement * .22));
      };
    };
    const ripples: Ripple[] = [{ x: 150, y: 100, started: 9_200, kind: 'stone' }, { x: 40, y: 60, started: 9_000, kind: 'breath' }, { x: 260, y: 30, started: 8_000, kind: 'breath' }];
    for (const time of [9_300, 10_000, 11_500]) {
      const cut = sample(waterAt(time, ripples)), full = sample(uncut(time, ripples));
      assert.ok(Math.max(...cut.map((value, i) => Math.abs(value - full[i]!))) < .001);
    }
  });
});

describe('breaths', () => {
  const spots = Array.from({ length: 12 }, (_, i) => ({ x: i * 20, y: 10 }));

  test('each empty week breathes for half of every 5.2 seconds', () => {
    let breathing = 0;
    for (let time = 0; time < 5200; time += 100) breathing += breaths(spots.slice(0, 1), time).length;
    assert.equal(breathing, 26);
  });

  test('neighbours breathe out of step', () => {
    const counts = Array.from({ length: 52 }, (_, i) => breaths(spots, i * 100).length);
    assert.ok(Math.min(...counts) > 0 && Math.max(...counts) < spots.length, String(counts));
  });

  test('a ring starts where its week is and is never in the future', () => {
    for (const ripple of breaths(spots, 7777)) {
      assert.equal(ripple.kind, 'breath');
      assert.ok(ripple.started <= 7777 && 7777 - ripple.started < 2600);
      assert.ok(spots.some(spot => spot.x === ripple.x && spot.y === ripple.y));
    }
  });
});
