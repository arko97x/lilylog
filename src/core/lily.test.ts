import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { LEGEND_SHAPE, PITCH, ROW, lilyDots, type Dot } from './lily.ts';
import { PAD_RADIUS, type Level } from './pond.ts';

const shape = { notch: 1.2, phase: .4, seed: 12 };
const LEVELS: Level[] = [1, 2, 3, 4];
const reach = (dots: Dot[]) => Math.max(...dots.map(dot => Math.hypot(dot.x, dot.y)));

describe('lily dots', () => {
  test('open water has no lily', () => {
    assert.deepEqual(lilyDots(0, shape), { pad: [], bloom: [] });
  });

  test('a pad grows with its level and stays inside its radius', () => {
    let previous = 0;
    for (const level of LEVELS) {
      const { pad } = lilyDots(level, shape);
      const r = reach(pad);
      assert.ok(r <= PAD_RADIUS[level]! && r > PAD_RADIUS[level]! - PITCH, `level ${level} reaches ${r}`);
      assert.ok(r > previous);
      previous = r;
    }
  });

  test('a pad is open at its notch', () => {
    const { pad } = lilyDots(4, shape);
    const inNotch = pad.filter(dot => {
      const turn = Math.abs(((Math.atan2(dot.y, dot.x) - shape.notch) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
      return turn < .2 && Math.hypot(dot.x, dot.y) > PITCH;
    });
    assert.deepEqual(inNotch, []);
  });

  test('a pad has no flower; a bud, an opening flower and a full bloom grow larger', () => {
    assert.deepEqual(lilyDots(1, shape).bloom, []);
    const reaches = ([2, 3, 4] as const).map(level => reach(lilyDots(level, shape).bloom));
    assert.ok(reaches[0]! < reaches[1]! && reaches[1]! < reaches[2]!, String(reaches));
  });

  test('every dot sits inside its cell', () => {
    for (const level of LEVELS) {
      const { pad, bloom } = lilyDots(level, shape);
      for (const dot of [...pad, ...bloom]) assert.ok(Math.abs(dot.x) < .5 && Math.abs(dot.y) < .5 && dot.r > 0);
    }
  });

  test('the same week draws the same lily; another week draws its own', () => {
    assert.deepEqual(lilyDots(4, shape), lilyDots(4, { ...shape }));
    assert.notDeepEqual(lilyDots(4, shape).pad, lilyDots(4, { ...shape, seed: 13 }).pad);
  });
});

// The lily as text, one character per dot, flower over pad: geometry changes
// show up in review as a changed picture.
const MARKS: Record<string, string> = {
  '#3d6a2d': 'O', '#b7d291': '-', '#8bb664': '.', '#709e4c': ':', '#5a8a40': '=',
  '#e5b437': '@', '#c4861b': '%',
  '#d8628c': 'b', '#bb3866': 'B', '#eba6bf': 'p', '#f6d6e1': "'", '#d4608b': 'P',
  '#f0bccd': 'w', '#f9e3ea': '`', '#e283a6': 'x', '#c9467a': 'X',
};

function picture(level: Level) {
  const { pad, bloom } = lilyDots(level, LEGEND_SHAPE);
  const grid = new Map<string, string>();
  for (const dot of [...pad, ...bloom]) {
    const row = Math.round((dot.y + .5 - ROW / 2) / ROW);
    const column = Math.round((dot.x + .5 - (row % 2 ? PITCH : PITCH / 2)) / PITCH);
    const mark = MARKS[dot.color];
    assert.ok(mark, `no mark for ${dot.color}`);
    grid.set(`${column},${row}`, mark);
  }
  const lines: string[] = [];
  for (let row = 0; row < Math.ceil(1 / ROW); row++) {
    let line = row % 2 ? ' ' : '';
    for (let column = 0; column < Math.ceil(1 / PITCH); column++) line += `${grid.get(`${column},${row}`) ?? ' '} `;
    if (line.trim()) lines.push(line.trimEnd());
  }
  return `\n${lines.join('\n')}\n`;
}

for (const level of LEVELS) {
  test(`lily picture, level ${level}`, t => {
    t.assert.snapshot(picture(level), { serializers: [(value: unknown) => value] });
  });
}
