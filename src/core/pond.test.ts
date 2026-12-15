import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { COLUMNS, bandsFor, countLabel, describePond, keyFor, levelFor, rangeFor, positionOf, rowsFor, scaleFor, wholeWeeks, type ContributionDay } from './pond.ts';
import { seeded } from './random.ts';

const DAY = 864e5;

/** `length` consecutive days from `first`, counted by `count(dayIndex)`. */
function days(first: string, length: number, count: (i: number) => number): ContributionDay[] {
  const start = Date.parse(`${first}T00:00:00Z`);
  return Array.from({ length }, (_, i) => ({ date: new Date(start + i * DAY).toISOString().slice(0, 10), count: count(i) }));
}

// A synthetic year counted back from a date: it starts on a Wednesday and ends on a
// Thursday, with quiet weeks and a spread of busier ones.
const year = days('2025-12-10', 366, i => (Math.floor(i / 7) % 6 === 2 ? 0 : (i * 7 + Math.floor(i / 7) * 3) % 9));

/** Whole weeks from Sunday 4 January 2026, each week's total on its Sunday. */
const sundays = (totals: number[]) => days('2026-01-04', totals.length * 7, i => i % 7 ? 0 : totals[i / 7]!);

describe('weeks', () => {
  test('group days into weeks starting on Sunday, keeping partial weeks at both ends', () => {
    const { weeks } = describePond(year);
    assert.equal(weeks.length, 53);
    assert.equal(weeks[0]!.start, '2025-12-07');
    assert.equal(weeks[0]!.days, 4);
    assert.equal(weeks.at(-1)!.start, '2026-12-06');
    assert.equal(weeks.at(-1)!.days, 5);
    assert.equal(weeks.reduce((sum, week) => sum + week.days, 0), 366);
  });

  test('keep each day\'s count, Sunday first, with gaps where the calendar has no day', () => {
    const { weeks } = describePond(year);
    assert.deepEqual(weeks[0]!.daily.map(n => n === null), [true, true, true, false, false, false, false]);
    assert.deepEqual(weeks.at(-1)!.daily.map(n => n === null), [false, false, false, false, false, true, true]);
    for (const week of weeks) assert.equal(week.daily.reduce<number>((sum, n) => sum + (n ?? 0), 0), week.total);
  });

  test('a whole-weeks calendar has 52 full weeks and this week so far', () => {
    const range = wholeWeeks('2026-12-10');
    assert.deepEqual(range, { from: '2025-12-07', to: '2026-12-10' });
    const length = (Date.parse(range.to) - Date.parse(range.from)) / DAY + 1;
    const { weeks } = describePond(days(range.from, length, () => 1));
    assert.equal(weeks.length, 53);
    assert.ok(weeks.slice(0, 52).every(week => week.days === 7));
    assert.equal(weeks.at(-1)!.days, 5);
  });

  test('do not depend on the order days arrive in', () => {
    assert.deepEqual(describePond([...year].reverse()), describePond(year));
  });

  test('total each week and the year', () => {
    const pond = describePond(year);
    assert.equal(pond.total, year.reduce((sum, day) => sum + day.count, 0));
    assert.equal(pond.weeks.reduce((sum, week) => sum + week.total, 0), pond.total);
  });
});

describe('levels', () => {
  const pondOf = (totals: number[]) => describePond(sundays(totals));
  const levelsOf = (totals: number[]) => pondOf(totals).weeks.map(week => week.level);

  // Many kinds of year: sparse, steady, spiky and in between.
  const years = Array.from({ length: 60 }, (_, k) => {
    const rand = seeded(k + 1);
    const activity = rand(), spread = 1 + rand() * 40, spike = rand() < .3 ? 50 + rand() * 500 : 0;
    const totals = Array.from({ length: 53 }, () => rand() < activity ? 1 + Math.floor(rand() ** 2 * spread) : 0);
    if (spike) totals[Math.floor(rand() * 53)] = Math.round(spike);
    return totals;
  });

  test('quiet weeks are open water', () => {
    for (const week of describePond(year).weeks) assert.equal(week.level === 0, week.total === 0);
  });

  test('a stage is the week\'s share of the busiest week, in equal quarters', () => {
    assert.deepEqual(levelsOf([0, 1, 2, 3, 4, 5, 6, 7, 8]), [0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });

  test('each step ends exactly at a quarter of the scale', () => {
    const at = [1, 25, 26, 50, 51, 75, 76, 100].map(n => levelFor(n, 100));
    assert.deepEqual(at, [1, 1, 2, 2, 3, 3, 4, 4]);
  });

  test('the published scale gives every whole number exactly one stage, and agrees with it', () => {
    assert.deepEqual(bandsFor(105), [{ from: 1, to: 26 }, { from: 27, to: 52 }, { from: 53, to: 78 }, { from: 79, to: 105 }]);
    assert.deepEqual(bandsFor(2), [null, { from: 1, to: 1 }, null, { from: 2, to: 2 }]);
    for (let reference = 1; reference <= 200; reference++) {
      const bands = bandsFor(reference);
      for (let n = 1; n <= reference; n++) {
        const holding = bands.flatMap((band, step) => band && band.from <= n && n <= band.to ? [step + 1] : []);
        assert.deepEqual(holding, [levelFor(n, reference)], `${n} of ${reference}`);
      }
    }
  });

  test('every lily can be read back as its amount from the published scale', () => {
    for (const totals of years.filter(t => t.some(Boolean))) {
      const pond = pondOf(totals);
      for (const week of pond.weeks) {
        if (week.level === 0) { assert.equal(week.total, 0); continue; }
        if (week.offScale) { assert.ok(week.level === 4 && week.total > pond.scale!.reference); continue; }
        const band = pond.scale!.bands[week.level - 1]!;
        assert.ok(band.from <= week.total && week.total <= band.to, `${week.total} outside ${JSON.stringify(band)}`);
      }
    }
  });

  test('a busier week is never a smaller lily', () => {
    for (const totals of years) {
      const levels = levelsOf(totals);
      for (let a = 0; a < totals.length; a++) {
        for (let b = 0; b < totals.length; b++) {
          if (totals[a]! > totals[b]!) assert.ok(levels[a]! >= levels[b]!, `${totals[a]} below ${totals[b]} in ${totals}`);
        }
      }
    }
  });

  test('the busiest week always blooms', () => {
    for (const totals of years.filter(t => t.some(Boolean))) {
      const levels = levelsOf(totals);
      const top = Math.max(...totals);
      totals.forEach((total, i) => { if (total === top) assert.equal(levels[i], 4); });
    }
  });

  test('a new account\'s best week blooms, and the rest are its share of it', () => {
    assert.deepEqual(levelsOf([0, 0, 1]), [0, 0, 4]);
    assert.deepEqual(levelsOf([2, 7, 3, 12]), [1, 3, 1, 4]);
  });

  test('an even year blooms evenly', () => {
    assert.deepEqual(new Set(levelsOf([9, 10, 11, 10, 9, 11, 10, 11])), new Set([4]));
  });

  test('a genuine spike is off the scale, which stops at the outlier threshold', () => {
    const steady = Array.from({ length: 30 }, (_, i) => 8 + (i * 7) % 18);
    const pond = pondOf([...steady, 300]);
    const { reference, capped } = pond.scale!;
    assert.ok(capped && reference >= 25 && reference < 300);
    assert.deepEqual(pond.weeks.filter(week => week.offScale).map(week => week.total), [300]);
    assert.equal(pond.weeks.at(-1)!.level, 4);
    pond.weeks.slice(0, -1).forEach((week, i) => assert.equal(week.level, levelFor(steady[i]!, reference)));
  });

  test('one more contribution never redraws the pond', () => {
    // Grow the busiest week one contribution at a time, through the outlier threshold.
    const steady = Array.from({ length: 40 }, (_, i) => 8 + (i * 7) % 18);
    let previous = scaleFor([...steady, 26]).reference;
    for (let top = 27; top <= 400; top++) {
      const { reference } = scaleFor([...steady, top]);
      assert.ok(reference >= previous && reference - previous <= 1, `${top}: scale ${previous} to ${reference}`);
      previous = reference;
    }
  });

  test('ordinary busy weeks are not outliers', () => {
    // A skewed but ordinary year: the busiest week is twice the next.
    const pond = pondOf([3, 5, 8, 12, 15, 20, 25, 30, 40, 52, 53, 81, 87, 158]);
    assert.ok(pond.weeks.every(week => !week.offScale));
    assert.equal(pond.scale!.reference, 158);
  });

  test('too few active weeks to call anything an outlier', () => {
    const pond = pondOf([1, 1, 1, 50]);
    assert.ok(pond.weeks.every(week => !week.offScale));
    assert.equal(pond.scale!.reference, 50);
  });

  test('are relative to the year, not absolute', () => {
    assert.deepEqual(levelsOf([1, 2, 3, 4]), levelsOf([100, 200, 300, 400]));
    const spiky = [...Array.from({ length: 12 }, (_, i) => 5 + i), 400];
    assert.deepEqual(levelsOf(spiky), levelsOf(spiky.map(n => n * 10)));
  });
});

describe('labels', () => {
  test('name each week by its Sunday, say when days are missing, and call the last week so far', () => {
    const { weeks } = describePond(year);
    assert.match(weeks[0]!.label, /^Week of 7 Dec \(4 days counted\) · /);
    assert.match(weeks[1]!.label, /^Week of 14 Dec · /);
    assert.match(weeks.at(-1)!.label, /^This week so far · /);
  });

  test('a finished last week keeps its date', () => {
    const full = days('2026-11-29', 14, () => 1);
    assert.equal(describePond(full).weeks.at(-1)!.label, 'Week of 6 Dec · 7 contributions');
  });

  test('mark a week off the scale', () => {
    const pond = describePond(sundays([...Array.from({ length: 20 }, () => 10), 500, 10]));
    assert.equal(pond.weeks[20]!.label, 'Week of 24 May · 500 contributions · off the scale');
  });

  test('use fixed month names, whatever the runtime locale data', () => {
    assert.equal(describePond(days('2026-09-06', 7, () => 2)).weeks[0]!.label, 'Week of 6 Sep · 14 contributions');
  });

  test('count in words and grouped digits', () => {
    assert.equal(countLabel(0), 'No contributions');
    assert.equal(countLabel(1), '1 contribution');
    assert.equal(countLabel(840), '840 contributions');
    assert.equal(countLabel(12345), '12,345 contributions');
  });
});

describe('summary', () => {
  test('states the scale and names the busiest week', () => {
    const pond = describePond(sundays([2, 9, 9, 4]));
    assert.equal(pond.busiest, 1);
    assert.match(pond.summary, /share of 9 contributions \(the busiest week\)/);
    assert.match(pond.summary, /Busiest: week of 11 Jan, with 9 contributions\.$/);
  });

  test('says when a week is off the scale', () => {
    const pond = describePond(sundays([...Array.from({ length: 20 }, () => 10), 500]));
    assert.match(pond.summary, /\(where the scale stops, as busier weeks are outliers\)/);
    assert.match(pond.summary, /with 500 contributions; it is off the scale and drawn in full bloom\.$/);
  });

  test('has no busiest week or scale in a quiet year', () => {
    const pond = describePond(days('2026-01-01', 30, () => 0));
    assert.equal(pond.busiest, null);
    assert.equal(pond.scale, null);
    assert.doesNotMatch(pond.summary, /Busiest/);
  });

  test('a past year says so, and its last short week is its final days', () => {
    const year: ContributionDay[] = Array.from({ length: 366 }, (_, i) => ({ date: new Date(Date.UTC(2024, 0, 1) + i * 86_400_000).toISOString().slice(0, 10), count: i % 3 }));
    const past = describePond(year, { span: '2024', ongoing: false });
    assert.equal(past.span, '2024');
    assert.match(past.summary, /^366 contributions on GitHub in 2024, /);
    assert.equal(past.weeks[0]!.label.split(' · ')[0], 'Week of 31 Dec (6 days counted)');
    assert.equal(past.weeks.at(-1)!.label.split(' · ')[0], 'Week of 29 Dec (3 days counted)');
    assert.equal(describePond(year, { span: '2024' }).weeks.at(-1)!.label.split(' · ')[0], 'This week so far');
    // Only the words change: the same days give the same pond.
    assert.deepEqual(past.weeks.map(week => [week.level, week.placement]), describePond(year).weeks.map(week => [week.level, week.placement]));
  });

  test('survives an empty calendar', () => {
    assert.deepEqual(describePond([]), {
      span: 'the last year',
      total: 0,
      countLabel: 'No contributions',
      summary: 'No contributions on GitHub in the last year.',
      weeks: [],
      busiest: null,
      scale: null,
      key: keyFor(null),
    });
  });
});

describe('key', () => {
  const scale = (reference: number, capped = false) => ({ reference, capped, bands: bandsFor(reference) });

  test('gives each stage its weekly range, from open water up', () => {
    assert.deepEqual(keyFor(scale(105)), [
      'Open water · no contributions',
      'Pad · 1–26 contributions a week',
      'Bud · 27–52 contributions a week',
      'Opening flower · 53–78 contributions a week',
      'Full bloom · 79–105 contributions a week',
    ]);
  });

  test('a capped scale\'s bloom has no top', () => {
    const pond = describePond(sundays([...Array.from({ length: 20 }, () => 10), 500]));
    assert.match(pond.key[4]!, new RegExp(`^Full bloom · ${pond.scale!.bands[3]!.from} or more contributions a week$`));
  });

  test('a small scale names single counts and empty stages', () => {
    assert.deepEqual(keyFor(scale(2)).slice(1), ['Pad · none at this scale', 'Bud · 1 contribution a week', 'Opening flower · none at this scale', 'Full bloom · 2 contributions a week']);
  });

  test('every week\'s count falls in the range its stage gives', () => {
    const range = (line: string) => {
      const [, from, to, more] = line.match(/· (\d+)(?:–(\d+))?( or more)? contributions? a week$/) ?? [];
      return from ? [Number(from), more ? Infinity : Number(to ?? from)] : null;
    };
    let capped = 0;
    for (let k = 1; k <= 60; k++) {
      const rand = seeded(k);
      const base = 1 + (k % 12);
      const totals = Array.from({ length: 53 }, () => rand() < .6 ? base + Math.floor(rand() * base * (1 + k % 4)) : 0);
      if (k % 3 === 0) totals[k % 53] = base * (8 + k); // every third year has a spike, off the scale
      const pond = describePond(sundays(totals));
      if (pond.scale?.capped) capped++;
      for (const week of pond.weeks.filter(w => w.level > 0)) {
        const [from = NaN, to = NaN] = range(pond.key[week.level]!) ?? [];
        assert.ok(from <= week.total && week.total <= to, `${week.total} in "${pond.key[week.level]}"`);
      }
    }
    assert.ok(capped >= 5, `only ${capped} capped years`);
  });

  test('prints each level\'s range short, from the same scale', () => {
    assert.deepEqual(([0, 1, 2, 3, 4] as const).map(level => rangeFor(scale(105), level)), ['0', '1–26', '27–52', '53–78', '79–105']);
    assert.deepEqual(([1, 2, 3, 4] as const).map(level => rangeFor(scale(2), level)), [null, '1', null, '2']);
    assert.equal(rangeFor(scale(48, true), 4), '37 or more');
    assert.equal(rangeFor(null, 2), null);
  });

  test('without contributions, gives each stage its share', () => {
    assert.equal(describePond([]).key[1], 'Pad · up to a quarter of the busiest week');
  });
});

describe('placement', () => {
  test('is the same on every run', () => {
    assert.deepEqual(describePond(year).weeks.map(week => week.placement), describePond(year).weeks.map(week => week.placement));
  });

  test('depends on a week’s position, never its count', () => {
    const busier = year.map(day => ({ ...day, count: day.count * 3 + 1 }));
    assert.deepEqual(describePond(busier).weeks.map(week => week.placement), describePond(year).weeks.map(week => week.placement));
  });

  test('stays within its ranges and varies between weeks', () => {
    const placements = describePond(year).weeks.map(week => week.placement);
    for (const p of placements) {
      assert.ok(Math.abs(p.dx) <= .06 && Math.abs(p.dy) <= .06);
      assert.ok(p.scale >= .95 && p.scale <= 1.05);
      assert.ok(p.amp >= .7 && p.amp <= 1.3);
      assert.ok(p.lag >= 0 && p.lag <= .8);
      assert.ok(p.notch >= 0 && p.notch < 2 * Math.PI && p.phase >= 0 && p.phase < 2 * Math.PI);
    }
    assert.equal(new Set(placements.map(p => p.notch)).size, placements.length);
    assert.deepEqual(placements.map(p => p.seed), placements.map((_, i) => i));
  });
});

describe('grid', () => {
  test('fills rows left to right in both column counts', () => {
    assert.equal(rowsFor(53, COLUMNS.wide), 6);
    assert.equal(rowsFor(53, COLUMNS.narrow), 8);
    const still = { dx: 0, dy: 0, scale: 1, notch: 0, phase: 0, amp: 1, lag: 0, seed: 0 };
    assert.deepEqual(positionOf(10, 9, still), { x: 1.5, y: 1.5, scale: 1 });
    assert.deepEqual(positionOf(10, 7, { ...still, dx: .05, dy: -.05 }), { x: 3.55, y: 1.45, scale: 1 });
  });
});

test('pond snapshot', t => {
  const pond = describePond(year);
  const round = (n: number) => Math.round(n * 1000) / 1000;
  t.assert.snapshot({
    total: pond.total,
    summary: pond.summary,
    scale: pond.scale,
    key: pond.key,
    weeks: pond.weeks.map(({ label, level, placement: p }) =>
      `${level} ${label} | ${[p.dx, p.dy, p.scale, p.notch, p.phase, p.amp, p.lag].map(round).join(' ')}`),
  });
});
