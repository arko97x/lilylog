// Keeps a drawn pond current. The CDN may hand out a pond made up to a day ago
// (it serves the last copy while it makes a new one, so nobody waits on GitHub),
// so once a pond is drawn, this asks for /{user}.json?fresh, which is never more
// than 90 seconds old, and hands back anything newer. It asks again when the
// tab comes back into view and every 15 minutes while it's open. A failed ask
// changes nothing: the pond on screen stays as it is.
import type { PondView } from '../render/pond-html.ts';

export type Shown = { fetched: number; source?: string };

const EVERY = 15 * 60_000;
const YOUNG = 2 * 60_000;

/**
 * Whether to ask at all: not for a pond fetched in the last two minutes, which
 * is most first visits. Each ask can wake a function, and the free plan counts
 * them. A pond dated in the future means this device's clock is off, so it asks.
 */
export function worthAsking(shown: Shown, now = Date.now()) {
  const age = now - (shown.fetched || 0);
  return !(age >= -60_000 && age < YOUNG);
}

/** True when `view` is a pond to draw that is newer than the one shown, and no less accurate. */
export function isNewer(shown: Shown, view: unknown): view is PondView & { fetched: number } {
  if (!isView(view) || typeof view.fetched !== 'number' || !(view.fetched > (shown.fetched || 0))) return false;
  // A profile's own calendar is the accurate one; the API's fallback can count fewer.
  return !(shown.source === 'profile' && view.source !== 'profile');
}

/** A pond the browser can draw: anything else from the network is ignored. */
export function isView(view: unknown): view is PondView {
  const v = view as PondView | null;
  return !!v && typeof v === 'object' && typeof v.login === 'string' && typeof v.countLabel === 'string' && typeof v.summary === 'string'
    && Array.isArray(v.ranges) && v.ranges.length === 5 && v.ranges.every(range => range === null || typeof range === 'string')
    && Array.isArray(v.weeks) && v.weeks.length > 0 && v.weeks.every(week => !!week && typeof week === 'object'
      && Number.isInteger(week.level) && week.level >= 0 && week.level <= 4 && typeof week.offScale === 'boolean' && typeof week.label === 'string'
      && !!week.placement && ['dx', 'dy', 'scale', 'amp', 'lag', 'notch', 'phase'].every(key => Number.isFinite((week.placement as Record<string, number>)[key])));
}

// One ask per profile at a time, however many ponds of it a page shows.
const asking = new Map<string, Promise<unknown>>();
const ask = (origin: string, login: string, year?: number) => {
  const url = `${origin}/${encodeURIComponent(login)}${year ? `/${year}` : ''}.json?fresh`;
  let pending = asking.get(url);
  if (!pending) {
    pending = fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(15_000) })
      .then(response => response.ok ? response.json() : null)
      .catch(() => null)
      .finally(() => asking.delete(url));
    asking.set(url, pending);
  }
  return pending;
};

/**
 * Asks for `login`'s latest pond (of `year`, when it's a year's) now and every
 * few minutes while the page is visible, calling `apply` with each one newer
 * than `shown`. Returns a stop function. A year that's over isn't watched.
 */
export function keepFresh(login: string, shown: Shown, apply: (view: PondView) => void, origin = '', year?: number): () => void {
  let current = shown, last = -Infinity, stopped = false;
  const check = async () => {
    if (stopped || document.hidden) return;
    last = performance.now();
    if (!worthAsking(current)) return;
    const view = await ask(origin, login, year);
    if (stopped || !isNewer(current, view)) return;
    current = { fetched: view.fetched, source: view.source };
    try { apply(view); } catch (error) { console.error('Lilylog: couldn’t update the pond', error); }
  };
  const due = () => { if (!document.hidden && performance.now() - last >= EVERY) check(); };
  document.addEventListener('visibilitychange', due);
  const timer = setInterval(due, 60_000);
  check(); // in a background tab, this waits until the tab is shown
  return () => { stopped = true; clearInterval(timer); document.removeEventListener('visibilitychange', due); };
}
