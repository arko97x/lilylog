// The year picker in a pond's caption (render/pond-html.ts, yearPicker).
// Choosing a year fades the lilies, and the year's pond grows in date order, as
// on arrival. Shared by the pond page, whose address follows the year, and the
// embed, which leaves its host page's address alone.
import type { PondView } from '../render/pond-html.ts';
import type { GrownPond } from './pond.ts';

type Options = {
  /** A year's pond, or null if it can't be had. Undefined is the last year. */
  load: (year?: number) => Promise<PondView | null>;
  /** Once the pond shows the year; chosen is false when Back or Forward asked. */
  switched: (view: PondView, year: number | undefined, chosen: boolean) => void;
  /** The year's pond couldn't be had, and the lilies have faded. */
  failed: (year?: number) => void;
  /** A year picked in the list, as it's picked. */
  chosen?: (year?: number) => void;
  /** The pond's accessible name, for a renderer that sets its own. */
  label?: (view: PondView) => string;
};

export function pickYears(figure: HTMLElement, pond: GrownPond, options: Options) {
  const select = figure.querySelector<HTMLSelectElement>('[data-years]');
  if (!select) return null;
  const words = select.parentElement?.querySelector('.years__shown');
  const yearOf = (value: string | undefined) => Number(value) || undefined;
  const say = () => { if (words) words.textContent = select.selectedOptions[0]?.textContent ?? ''; };
  // The words and the list show the year on screen.
  const show = () => { select.value = select.dataset.current ?? ''; say(); };
  const showYear = (year: number | undefined) => { select.dataset.current = year ? String(year) : ''; show(); };

  let turn = 0;
  const go = async (next: number | undefined, chosen: boolean) => {
    const mine = ++turn;
    figure.setAttribute('aria-busy', 'true');
    const [view] = await Promise.all([options.load(next), pond.fade()]);
    if (mine !== turn) return; // another year was chosen meanwhile
    figure.removeAttribute('aria-busy');
    if (!view) { options.failed(next); return; }
    showYear(next);
    pond.switchTo(view, options.label?.(view));
    options.switched(view, next, chosen);
  };

  select.addEventListener('change', () => {
    const next = yearOf(select.value);
    say();
    options.chosen?.(next);
    go(next, true);
  });
  return { go, show };
}
