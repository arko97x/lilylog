// Which year a pond address asks for. /{user} is the last year, counted back
// from today; /{user}/2024 is that calendar year, as the profile shows it when
// the year is chosen there.
import { describePond, type ContributionDay } from '../core/index.ts';

/** The first year GitHub has contributions for. */
export const FIRST_YEAR = 2008;

export const today = () => new Date().toISOString().slice(0, 10);
export const yearOf = (date: string) => Number(date.slice(0, 4));

/**
 * The year asked for: undefined for the last year, null for one there's no
 * pond for. This year is the last year until it's over, as on GitHub, so it
 * never stands beside it as a near-copy.
 */
export function yearFrom(param: string | undefined, on = today()): number | null | undefined {
  if (param === undefined || param === '') return undefined;
  if (!/^\d{4}$/.test(param)) return null;
  const year = Number(param);
  if (year === yearOf(on)) return undefined;
  return year >= FIRST_YEAR && year < yearOf(on) ? year : null;
}

/** True when an address names this year, which is shown as the last year. */
export const isThisYear = (param: string | undefined, on = today()) => param === String(yearOf(on));

/** True for a year that's over, whose pond won't change. */
export const isPast = (year: number | null | undefined, on = today()) => !!year && year < yearOf(on);

/** A pond's path: its user, then its year when it has one. */
export const pondPath = (login: string, year?: number | null) => `${login}${year ? `/${year}` : ''}`;

/** The pond for a calendar: the last year, or a year, which says so. */
export const pondFor = (days: readonly ContributionDay[], year?: number | null, on = today()) =>
  describePond(days, year ? { span: String(year), ongoing: !isPast(year, on) } : {});

/**
 * The years to offer after the last year, newest first: those GitHub lists
 * that are over. This year joins once it ends; until then it's the last year.
 * A year asked for by its address is offered too, so the picker can show it.
 */
export function yearsToOffer(listed: readonly number[] | undefined, shown?: number, on = today()) {
  const years = new Set((listed ?? []).filter(year => year >= FIRST_YEAR && year < yearOf(on)));
  if (shown) years.add(shown);
  return [...years].sort((a, b) => b - a);
}
