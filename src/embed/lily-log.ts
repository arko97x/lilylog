// <lily-log user="name">: a GitHub profile's pond on any web page; with
// year="2024", that calendar year's. Visitors can choose another year in its
// caption; the pond switches in place, and the page's address stays. Served as one
// script at /embed.js (bundled by pages/embed.js.ts). It fetches the pond, ready
// to draw, from /{user}.json and draws it exactly as the pond page does: the same
// markup, styles and script, inside a shadow root so neither page's styles leak
// into the other. It fills its container's width; text takes the page's font and
// colour, while the water keeps its own. Once drawn, it keeps itself current
// (scripts/fresh.ts), as the pond page does.
import { pondHtml, yearPicker, type PondView } from '../render/pond-html.ts';
import { growPond, type GrownPond } from '../scripts/pond.ts';
import { isView, keepFresh } from '../scripts/fresh.ts';
import { pickYears } from '../scripts/years.ts';

/** styles/pond.css, inlined at bundle time. */
declare const __POND_CSS__: string;

const FALLBACK = 'https://lilylog.arccc.co';
const script = document.currentScript as HTMLScriptElement | null;
const ORIGIN = script?.src ? new URL(script.src).origin : FALLBACK;

const STYLE = `
:host { display: block; container-type: inline-size;
  --water: #e7f1ef; --ink: currentColor;
  --ink-2: color-mix(in srgb, currentColor 80%, transparent); --ink-3: color-mix(in srgb, currentColor 66%, transparent);
  --sans: system-ui, -apple-system, 'Segoe UI', sans-serif; --mono: 'IBM Plex Mono', 'Lilylog Mono', ui-monospace, monospace;
  --line-strong: color-mix(in srgb, currentColor 35%, transparent); --accent: currentColor;
  --ease: cubic-bezier(.22, 1, .36, 1); --quick: 150ms; }
:host([hidden]) { display: none; }
*, *::before, *::after { box-sizing: border-box; }
canvas { display: block; max-width: 100%; }
.pond { margin: 0; }
.pond__caption a { color: inherit; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .2em; text-decoration-color: color-mix(in srgb, currentColor 35%, transparent); }
.pond__caption a:hover { text-decoration-color: currentColor; }
.pond__caption a:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; border-radius: 2px; }
.waiting { display: grid; place-items: center; aspect-ratio: 3 / 2; padding: 16px; border-radius: 2px; background: var(--water); color: #47534d; font: 400 .9375rem/1.4 var(--sans); text-align: center; }
.waiting.is-problem { aspect-ratio: auto; min-height: 96px; }
/* On any page colour, the key's lilies sit on water, as its open-water mark does. */
.pond__key-lily { border-radius: 50%; background: var(--water); }
${__POND_CSS__}`;

// The water's glyphs, from Lilylog, under a name of their own so a page's own fonts are untouched.
let fontAdded = false;
const loadFont = () => {
  if (fontAdded) return;
  fontAdded = true;
  const face = new FontFace('Lilylog Mono', `url(${ORIGIN}/fonts/plex-mono-400.woff2)`);
  document.fonts.add(face);
  face.load().catch(() => {}); // without it, the water falls back to the page's monospace
};

// One request per profile, however many times it appears on the page.
const ponds = new Map<string, Promise<PondView | { error: string }>>();
const fetchPond = (user: string, year: string) => {
  const key = `${user.toLowerCase()} ${year}`;
  if (!ponds.has(key)) ponds.set(key, fetch(`${ORIGIN}/${encodeURIComponent(user)}${year ? `/${encodeURIComponent(year)}` : ''}.json`).then(r => r.json()).catch(() => ({ error: 'unavailable' })));
  return ponds.get(key)!;
};

const PROBLEMS: Record<string, (user: string, year: string) => string> = {
  'not-found': user => `Lilylog: GitHub has no profile called ${user}.`,
  organisation: user => `Lilylog: ${user} is an organisation; only people have contribution years.`,
  'no-year': () => `Lilylog: use a year from 2008 to ${new Date().getFullYear()}, as in year="2024".`,
};

const label = (view: PondView) => `${view.login}’s ${view.year ? `${view.year} ` : ''}pondtribution graph. ${view.summary}`;

class LilyLog extends HTMLElement {
  static observedAttributes = ['user', 'year'];
  #root = this.attachShadow({ mode: 'open' });
  #drawn = '';
  #pond: { grown: GrownPond; view: PondView } | null = null;
  #stop: (() => void) | null = null;

  connectedCallback() {
    // Moved within a page: the pond is still drawn, so only the checking resumes.
    if (this.#pond && this.#drawn === this.#key()) this.#watch();
    else this.#render();
  }
  disconnectedCallback() { this.#stop?.(); this.#stop = null; }
  attributeChangedCallback() { if (this.isConnected) this.#render(); }

  #user() { return (this.getAttribute('user') ?? '').trim().replace(/^@/, ''); }
  #year() { return (this.getAttribute('year') ?? '').trim(); }
  #key() { return `${this.#user()} ${this.#year()}`; }

  #watch() {
    this.#stop?.();
    const pond = this.#pond;
    if (!pond || pond.view.fetched === undefined || pond.view.ended) { this.#stop = null; return; }
    this.#stop = keepFresh(pond.view.login, { fetched: pond.view.fetched, source: pond.view.source }, view => {
      if (this.#pond !== pond) return;
      pond.view = view;
      pond.grown.update(view, label(view));
    }, ORIGIN, pond.view.year);
  }

  async #render() {
    const user = this.#user(), year = this.#year(), key = this.#key();
    if (key === this.#drawn) return;
    this.#drawn = key;
    this.#stop?.();
    this.#stop = null;
    this.#pond = null;
    const waiting = (text = '') => {
      this.#root.innerHTML = `<style>${STYLE}</style><div class="waiting${text ? ' is-problem' : ''}" role="status"></div>`;
      this.#root.querySelector('.waiting')!.textContent = text;
    };
    if (!user) { waiting('Lilylog: add a GitHub username, as in <lily-log user="name">.'); return; }
    waiting();
    loadFont();
    const result = await fetchPond(user, year);
    if (this.#drawn !== key) return; // the user or year changed while this one loaded
    if ('error' in result) { waiting((PROBLEMS[result.error] ?? (() => 'Lilylog: GitHub isn’t answering; try again soon.'))(user, year)); return; }
    const page = (view: PondView) => `${ORIGIN}/${view.login}${view.year ? `/${view.year}` : ''}`;
    const note = ` · <a href="${page(result)}" target="_blank" rel="noopener">Lilylog<span class="pond__hidden"> (opens in a new tab)</span></a>`;
    const when = yearPicker(result, result.years ?? []);
    this.#root.innerHTML = `<style>${STYLE}</style><figure class="pond">${pondHtml(result, { label: label(result), note, ...(when ? { when } : {}) })}</figure>`;
    const figure = this.#root.querySelector<HTMLElement>('.pond')!;
    const pond = { grown: growPond(figure), view: result };
    this.#pond = pond;
    if (this.isConnected) this.#watch();

    // Another year, in place: the host page's address and history stay as they are.
    const picker = pickYears(figure, pond.grown, {
      load: async next => {
        const view = await fetchPond(user, next ? String(next) : '');
        if (isView(view)) return view;
        ponds.delete(`${user.toLowerCase()} ${next ?? ''}`); // asked again next time
        return null;
      },
      label,
      switched: view => {
        if (this.#pond !== pond) return;
        pond.view = view;
        figure.querySelector<HTMLAnchorElement>('.pond__caption a[target]')?.setAttribute('href', page(view));
        this.#watch();
      },
      // Couldn't fetch it: the year on show grows back.
      failed: () => { picker?.show(); pond.grown.switchTo(pond.view, label(pond.view)); },
    });
  }
}

if (!customElements.get('lily-log')) customElements.define('lily-log', LilyLog);
