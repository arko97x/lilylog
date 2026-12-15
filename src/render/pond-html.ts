// A pond's markup for the browser: water, one cell per week, the week label and
// the printed key. The pond page renders it on the server; the <lily-log> embed
// renders the same string from /{user}.json. scripts/pond.ts then draws the
// water and lilies into it. Styles live in styles/pond.css.
import { rangeFor, type Level, type Placement, type Pond } from '../core/index.ts';
import { OFF_SCALE_SIZE } from './svg.ts';
import { stillHtml, stillLine } from './still.ts';

/** What a browser needs to draw a pond: no daily counts, nothing to compute. */
export type PondView = {
  login: string;
  countLabel: string;
  summary: string;
  /** Each stage's weekly range, open water first; null where no whole number falls in a step. */
  ranges: (string | null)[];
  weeks: { level: Level; offScale: boolean; label: string; placement: Placement }[];
  /** When GitHub gave these counts (milliseconds since 1970, server time), and from where. */
  fetched?: number;
  source?: 'profile' | 'api';
  /** For a year with no contributions: the month of the last one before it ('YYYY-MM'), if any. */
  lastActive?: string;
  /** The months the pond spans, as "Dec 2025 – Dec 2026", or its year; empty with no weeks. */
  period?: string;
  /** What the pond covers, after "in": "the last year" or a year. */
  span?: string;
  /** A calendar year's pond, and whether that year is over (its pond won't change). */
  year?: number;
  ended?: boolean;
  /** Earlier years to offer in the caption, newest first (the embed's data; the page passes its own). */
  years?: number[];
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthYear = (date: string) => `${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;

/** From the first week's Sunday to the last day counted. */
export function periodOf(pond: Pick<Pond, 'weeks'>) {
  const first = pond.weeks[0], last = pond.weeks.at(-1);
  if (!first || !last) return '';
  const end = new Date(Date.parse(`${last.start}T00:00:00Z`) + (last.days - 1) * 86_400_000).toISOString().slice(0, 10);
  return `${monthYear(first.start)} – ${monthYear(end)}`;
}

/** A year with no contributions: the key gives way to a line about the still water. */
export const isEmpty = (view: Pick<PondView, 'weeks'>) => view.weeks.every(week => week.level === 0);
/** That line, for this pond. */
export const stillText = (view: Pick<PondView, 'lastActive' | 'year' | 'ended'>) => stillLine(view.lastActive, view.ended ? view.year : undefined);

const STAGES = ['Open water', 'Pad', 'Bud', 'Opening flower', 'Full bloom'];
const LEVELS: Level[] = [0, 1, 2, 3, 4];

export function pondView(pond: Pond, login: string, from: { fetched?: number; source?: 'profile' | 'api'; lastActive?: string; year?: number; ended?: boolean } = {}): PondView {
  return {
    login,
    countLabel: pond.countLabel,
    summary: pond.summary,
    ranges: LEVELS.map(level => rangeFor(pond.scale, level)),
    weeks: pond.weeks.map(({ level, offScale, label, placement }) => ({ level, offScale, label, placement })),
    period: from.year ? String(from.year) : periodOf(pond),
    span: pond.span,
    ...(from.year ? { year: from.year } : {}),
    ...(from.year && from.ended ? { ended: true } : {}),
    ...(from.fetched === undefined ? {} : { fetched: from.fetched }),
    ...(from.source === undefined ? {} : { source: from.source }),
    ...(from.lastActive === undefined ? {} : { lastActive: from.lastActive }),
  };
}

/** What the pond page's video and pictures redraw (scripts/media.ts). */
export const recordingData = (view: PondView) => ({
  login: view.login,
  key: view.ranges.slice(1),
  still: isEmpty(view) ? stillText(view) : null,
  weeks: view.weeks.map(({ level, offScale, placement }) => ({ level, offScale, placement })),
});

/** The line under a downloaded picture or video. */
export const pondCaption = (view: Pick<PondView, 'login' | 'countLabel' | 'span'>) => `${view.login} · ${view.countLabel.toLowerCase()} in ${view.span ?? 'the last year'}`;

const escape = (text: string) => text.replace(/[&<>"']/g, c => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot', "'": '#39' }[c]};`);

/** One week's cell: where its lily sits comes from its position, never its count. */
export function cellHtml(week: PondView['weeks'][number], i: number) {
  const p = week.placement;
  const style = `--jx:${(p.dx * 100).toFixed(1)}%;--jy:${(p.dy * 100).toFixed(1)}%;--size:${(p.scale * (week.offScale ? OFF_SCALE_SIZE : 1)).toFixed(2)};--amp:${p.amp.toFixed(2)};--lag:${p.lag.toFixed(2)}s`;
  const lily = week.level > 0
    ? `<div class="pond__lily" data-notch="${p.notch.toFixed(3)}" data-phase="${p.phase.toFixed(3)}" data-seed="${i}"><canvas class="pond__pad"></canvas>${week.level > 1 ? '<canvas class="pond__bloom"></canvas>' : ''}</div>`
    : '';
  return `<li class="pond__cell" data-level="${week.level}" data-label="${escape(week.label)}" style="${style}">${lily}</li>`;
}

/**
 * The inside of a `<figure class="pond">`. `label` is the water's accessible
 * name (the summary by default); `note` is trusted HTML added to the caption line.
 */
/**
 * `when` replaces the words after the count (" in the last year") with markup,
 * such as the pond page's year picker; `yearLink` links an empty pond's last
 * active month to that year's pond.
 */
const CHEVRON = '<svg class="years__chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>';

/**
 * The year picker, read as part of the caption: " in the last year ⌄", with a
 * native select laid invisibly over its words (scripts/years.ts switches the
 * pond). The pond page names a form, so without scripts a Go button opens the
 * year chosen. No years to offer, no picker.
 */
export function yearPicker(view: Pick<PondView, 'login' | 'span' | 'year'>, years: readonly number[], form?: string) {
  if (!years.length) return undefined;
  const current = view.year ? String(view.year) : '';
  const options = [['', 'the last year'], ...years.map(year => [String(year), String(year)])]
    .map(([value, text]) => `<option value="${value}"${value === current ? ' selected' : ''}>${text}</option>`).join('');
  const owner = form ? ` form="${form}"` : '';
  return ` in <span class="years"><span class="years__shown" aria-hidden="true">${view.span ?? 'the last year'}</span>${CHEVRON}`
    + `<select class="years__select" name="year"${owner} aria-label="Year" data-years="/${view.login}" data-current="${current}">${options}</select>`
    + (form ? `<button class="years__go" type="submit"${owner}>Go</button>` : '') + '</span>';
}

export function pondHtml(view: PondView, options: { label?: string; note?: string; when?: string; yearLink?: (year: number) => string } = {}) {
  const cells = view.weeks.map(cellHtml).join('');
  const key = LEVELS.map(level => {
    const range = view.ranges[level] ?? null;
    const mark = level === 0
      ? '<span class="pond__key-water" aria-hidden="true">~</span>'
      : `<canvas class="pond__key-lily" data-level="${level}" aria-hidden="true"></canvas>`;
    return `<li${range === null ? ' class="is-empty"' : ''}>${mark}<span class="pond__hidden">${STAGES[level]}: </span><span class="pond__range">${escape(range ?? '–')}${level === 4 ? '<span class="pond__key-unit">/week</span>' : ''}</span></li>`;
  }).join('');
  // Both the key and the still-water line are always there, so a pond that gains
  // or loses its only contributions (scripts/pond.ts update) just swaps them.
  const empty = isEmpty(view) ? ' data-empty' : '';
  return `<div class="pond__water" role="img" aria-label="${escape(options.label ?? view.summary)}"${empty}>`
    + '<canvas class="pond__canvas" aria-hidden="true"></canvas>'
    + `<ol class="pond__lilies" aria-hidden="true">${cells}</ol>`
    + '<span class="bubble pond__tip" data-side="above" aria-hidden="true"><span class="bubble__window"><span class="bubble__text"></span></span></span>'
    + `<span class="pond__tag" aria-hidden="true"${view.period ? '' : ' hidden'}><span class="pond__login" translate="no">${escape(view.login)}</span><span class="pond__when"> · <span class="pond__period">${escape(view.period ?? '')}</span></span></span>`
    + '<span class="pond__hint" aria-hidden="true"><span class="pond__hint-touch">Tap</span><span class="pond__hint-mouse">Click</span> to drop a stone</span>'
    + '</div>'
    + `<figcaption class="pond__caption"${empty}>`
    + `<p><span class="pond__count">${escape(view.countLabel)}</span>${options.when ?? ` in ${escape(view.span ?? 'the last year')}`}${options.note ?? ''}</p>`
    + `<ul class="pond__key" aria-label="Contributions a week, by stage">${key}</ul>`
    + `<p class="pond__still">${options.yearLink ? stillHtml(view.lastActive, view.ended ? view.year : undefined, options.yearLink) : escape(stillText(view))}</p>`
    + '</figcaption>';
}
