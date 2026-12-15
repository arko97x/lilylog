// Turns a contribution calendar into the pond's weeks: one lily per week,
// oldest first. Placement and motion depend only on a week's position, never
// on its count, so a refreshed calendar changes which lilies grow, not where
// they sit or how they sway.
//
// A lily's stage is an amount, not a rank: the week's share of the year's
// scale, in four equal steps. The scale is the busiest week, unless that week
// is a genuine outlier; then the scale stops at the outlier threshold, and
// weeks beyond it bloom and are marked off the scale. Every threshold is published in `Pond.scale`, so a reader can turn
// any lily back into a number.
import { seeded } from './random.ts';

/** One day of a contribution calendar; `date` is `YYYY-MM-DD`. */
export type ContributionDay = { date: string; count: number };

/** Open water, pad, bud, opening flower, full bloom. */
export type Level = 0 | 1 | 2 | 3 | 4;

/**
 * A week's fixed variation. Offsets are fractions of the week's cell; `notch`
 * and `phase` are radians; `lag` is seconds. `seed` textures the lily's dots.
 */
export type Placement = {
  dx: number;
  dy: number;
  scale: number;
  notch: number;
  phase: number;
  amp: number;
  lag: number;
  seed: number;
};

export type Week = {
  /** The Sunday the week starts on, `YYYY-MM-DD`; it may precede the calendar. */
  start: string;
  /** Days of the week inside the calendar: fewer than 7 at either end. */
  days: number;
  /** Contributions per day, Sunday first; null for a day outside the calendar. */
  daily: (number | null)[];
  total: number;
  level: Level;
  /** True for an outlier week: drawn in full bloom, beyond the scale. */
  offScale: boolean;
  label: string;
  placement: Placement;
};

/** Contributions in a week, inclusive, that give each stage from pad to full bloom. */
export type Band = { from: number; to: number };

export type Scale = {
  /** The top of the scale: the busiest week, or the outlier threshold when a week is beyond it. */
  reference: number;
  /** True when the busiest week is beyond the outlier threshold and the scale stops there. */
  capped: boolean;
  /** Pad, bud, opening, full bloom; null where no whole number falls in a step. */
  bands: [Band | null, Band | null, Band | null, Band | null];
};

export type Pond = {
  /** What the calendar covers, after "in": "the last year", or a year such as "2024". */
  span: string;
  total: number;
  countLabel: string;
  /** A one-paragraph text alternative for the whole pond. */
  summary: string;
  weeks: Week[];
  /** Index of the busiest week (the earliest on a tie), or null with no contributions. */
  busiest: number | null;
  /** Null when there are no contributions to scale. */
  scale: Scale | null;
  /** The key, one line per level from open water to full bloom: each stage and its weekly range (`keyFor`). */
  key: string[];
};

/** Pad radius as a fraction of the week's cell, by level. */
export const PAD_RADIUS: readonly number[] = [0, .3, .34, .39, .44];

/** Every pond is drawn from this seed, so it looks the same on every visit. */
export const SEED = 1997;

/** Grid columns: wide containers, then narrow ones. */
export const COLUMNS = { wide: 9, narrow: 7 } as const;

/**
 * Outliers: active weeks above the upper Tukey fence of the log of weekly
 * counts (counts grow by multiples, so the log is their natural scale). With
 * fewer active weeks than this the test is unreliable, and nothing is flagged.
 */
export const OUTLIER_FENCE = 1.5;
export const OUTLIER_MIN_WEEKS = 8;

// Fixed names rather than Intl: runtimes ship different locale data (some
// print "Sept"), and every renderer must print the same label.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = 864e5;

const grouped = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** "No contributions", "1 contribution", "1,234 contributions". */
export const countLabel = (n: number) => n === 0 ? 'No contributions' : `${grouped(n)} contribution${n === 1 ? '' : 's'}`;

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (time: number) => new Date(time).toISOString().slice(0, 10);
const dayMonth = (iso: string) => `${toDate(iso).getUTCDate()} ${MONTHS[toDate(iso).getUTCMonth()]}`;
const sundayOf = (iso: string) => toIso(toDate(iso).getTime() - toDate(iso).getUTCDay() * DAY);
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/**
 * The calendar to ask for on `today` (`YYYY-MM-DD`): the 52 whole weeks before
 * this one, and this week so far. A year counted back from today usually starts
 * mid-week, which would leave the first lily short of days.
 */
export function wholeWeeks(today: string): { from: string; to: string } {
  return { from: toIso(toDate(sundayOf(today)).getTime() - 52 * 7 * DAY), to: today };
}

// Linear interpolation between order statistics (the common "type 7" quantile).
const quantile = (sorted: readonly number[], q: number) => {
  const at = (sorted.length - 1) * q;
  const low = Math.floor(at);
  const high = Math.ceil(at);
  return sorted[low]! + (sorted[high]! - sorted[low]!) * (at - low);
};

/**
 * The scale for a year's weekly totals: the busiest week, capped at the
 * outlier threshold. Weeks above the cap are off the scale. Capping (rather
 * than falling back to the next-busiest week) keeps the scale continuous: one
 * more contribution moves it by at most one, never redraws the whole pond.
 */
export function scaleFor(totals: readonly number[]): { reference: number; capped: boolean } {
  const active = totals.filter(n => n > 0).sort((a, b) => a - b);
  const busiest = active.at(-1) ?? 0;
  if (active.length < OUTLIER_MIN_WEEKS) return { reference: busiest, capped: false };
  const logs = active.map(Math.log);
  const q1 = quantile(logs, .25);
  const q3 = quantile(logs, .75);
  // Counts are whole numbers, so a week is over the fence exactly when it is over its floor.
  const cap = Math.floor(Math.exp(q3 + OUTLIER_FENCE * (q3 - q1)));
  return busiest > cap ? { reference: cap, capped: true } : { reference: busiest, capped: false };
}

/** A week's stage: its share of the reference week, in four equal steps. */
export const levelFor = (total: number, reference: number): Level =>
  total <= 0 ? 0 : total >= reference ? 4 : Math.ceil(4 * total / reference) as Level;

/** The whole-number range of each stage, from pad to full bloom. */
export function bandsFor(reference: number): Scale['bands'] {
  const band = (step: number): Band | null => {
    const from = Math.floor((step - 1) * reference / 4) + 1;
    const to = Math.floor(step * reference / 4);
    return from <= to ? { from, to } : null;
  };
  return [band(1), band(2), band(3), band(4)];
}

const STAGES = ['Pad', 'Bud', 'Opening flower', 'Full bloom'];

/**
 * The weekly contributions a level stands for, as printed under a pond: "0" for
 * open water, then each stage's range, like "1–26". A capped scale's bloom has
 * no top ("79 or more"), so the key never hides a week beyond it. Null where no
 * whole number falls in a stage, or with no scale yet.
 */
export function rangeFor(scale: Scale | null, level: Level): string | null {
  if (level === 0) return '0';
  const band = scale?.bands[level - 1];
  if (!scale || !band) return null;
  if (level === 4 && scale.capped) return `${band.from} or more`;
  return band.from === band.to ? `${band.from}` : `${band.from}–${band.to}`;
}

/**
 * The key for a scale, one line per level from open water to full bloom, each
 * stage with the weekly contributions it stands for (`rangeFor`). With no scale
 * yet, each stage gives its share instead.
 */
export function keyFor(scale: Scale | null): string[] {
  return ['Open water · no contributions', ...STAGES.map((stage, i) => {
    if (!scale) return `${stage} · ${['up to a quarter', 'up to half', 'up to three quarters', 'more than three quarters'][i]} of the busiest week`;
    const range = rangeFor(scale, (i + 1) as Level);
    if (!range) return `${stage} · none at this scale`;
    return `${stage} · ${range === '1' ? '1 contribution' : `${range} contributions`} a week`;
  })];
}

/**
 * The pond for a calendar of days. `span` says what it covers ("the last year",
 * or a year such as "2024"); `ongoing` is false for a calendar that has ended,
 * whose last short week is its final days rather than this week so far.
 */
export function describePond(calendar: readonly ContributionDay[], { span = 'the last year', ongoing = true }: { span?: string; ongoing?: boolean } = {}): Pond {
  const days = [...calendar].sort((a, b) => a.date.localeCompare(b.date));
  const groups: { start: string; days: number; daily: (number | null)[]; total: number }[] = [];
  for (const day of days) {
    const start = sundayOf(day.date);
    let week = groups.at(-1);
    if (!week || week.start !== start) groups.push(week = { start, days: 0, daily: Array<number | null>(7).fill(null), total: 0 });
    week.days += 1;
    week.daily[toDate(day.date).getUTCDay()] = day.count;
    week.total += day.count;
  }

  const { reference, capped } = scaleFor(groups.map(week => week.total));
  const last = groups.length - 1;
  const weekLabel = (i: number) => {
    const week = groups[i]!;
    if (ongoing && i === last && week.days < 7) return 'This week so far';
    const counted = week.days < 7 ? ` (${week.days} day${week.days === 1 ? '' : 's'} counted)` : '';
    return `Week of ${dayMonth(week.start)}${counted}`;
  };

  // The draw order is fixed: changing it moves every lily in every pond.
  const rand = seeded(SEED);
  const between = (min: number, max: number) => min + rand() * (max - min);
  const weeks = groups.map((week, i): Week => {
    const notch = between(0, 2 * Math.PI);
    const phase = between(0, 2 * Math.PI);
    const placement: Placement = {
      dx: between(-.06, .06),
      dy: between(-.06, .06),
      scale: between(.95, 1.05),
      notch,
      phase,
      amp: between(.7, 1.3),
      lag: between(0, .8),
      seed: i,
    };
    const offScale = capped && week.total > reference;
    const label = `${weekLabel(i)} · ${countLabel(week.total)}${offScale ? ' · off the scale' : ''}`;
    return { ...week, level: levelFor(week.total, reference), offScale, label, placement };
  });

  const total = weeks.reduce((sum, week) => sum + week.total, 0);
  const busiest = total === 0 ? null : weeks.reduce((best, week, i) => week.total > weeks[best]!.total ? i : best, 0);
  const scale: Scale | null = reference ? { reference, capped, bands: bandsFor(reference) } : null;

  let summary = `${countLabel(total)} on GitHub in ${span}`;
  if (weeks.length) summary += `, drawn as a pond with one lily for each of ${weeks.length} weeks`;
  summary += '.';
  if (scale && busiest !== null) {
    const outliers = weeks.filter(week => week.offScale).length;
    const setBy = capped ? 'where the scale stops, as busier weeks are outliers' : 'the busiest week';
    summary += ` A quiet week is open water. Otherwise a lily grows with the week's share of ${countLabel(reference).toLowerCase()} (${setBy}), in four equal steps: a pad, a bud, an opening flower and a full bloom.`;
    summary += ` Busiest: ${lowerFirst(weekLabel(busiest))}, with ${lowerFirst(countLabel(weeks[busiest]!.total))}`;
    summary += outliers ? `; ${outliers === 1 ? 'it is' : `${outliers} weeks are`} off the scale and drawn in full bloom.` : '.';
  }
  return { span, total, countLabel: countLabel(total), summary, weeks, busiest, scale, key: keyFor(scale) };
}

/** Rows needed to lay out `weeks` lilies, filled left to right, top to bottom. */
export const rowsFor = (weeks: number, columns: number) => Math.ceil(weeks / columns);

/**
 * Where a week's lily sits, in cell units from the grid's top-left corner:
 * its cell's centre moved by its placement offset. `scale` multiplies the
 * cell size the lily is drawn at.
 */
export function positionOf(index: number, columns: number, placement: Placement) {
  return {
    x: index % columns + .5 + placement.dx,
    y: Math.floor(index / columns) + .5 + placement.dy,
    scale: placement.scale,
  };
}
