// <lily-log user="name">: a GitHub profile's pond on any web page; with
// year="2024", that calendar year's. Served as one
// script at /embed.js (bundled by pages/embed.js.ts). It fetches the pond, ready
// to draw, from /{user}.json and draws it exactly as the pond page does: the same
// markup, styles and script, inside a shadow root so neither page's styles leak
// into the other. It fills its container's width; text takes the page's font and
// colour, while the water keeps its own. Once drawn, it keeps itself current
// (scripts/fresh.ts), as the pond page does.
import { pondHtml, type PondView } from '../render/pond-html.ts';
import { growPond, type GrownPond } from '../scripts/pond.ts';
import { keepFresh } from '../scripts/fresh.ts';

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
  --ease: cubic-bezier(.22, 1, .36, 1); }
:host([hidden]) { display: none; }
*, *::before, *::after { box-sizing: border-box; }
canvas { display: block; max-width: 100%; }
.pond { margin: 0; }
.pond__caption { font-size: .9375rem; }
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
    const page = `${ORIGIN}/${result.login}${result.year ? `/${result.year}` : ''}`;
    const note = ` · <a href="${page}" target="_blank" rel="noopener">Lilylog<span class="pond__hidden"> (opens in a new tab)</span></a>`;
    this.#root.innerHTML = `<style>${STYLE}</style><figure class="pond">${pondHtml(result, { label: label(result), note })}</figure>`;
    this.#pond = { grown: growPond(this.#root.querySelector<HTMLElement>('.pond')!), view: result };
    if (this.isConnected) this.#watch();
  }
}

if (!customElements.get('lily-log')) customElements.define('lily-log', LilyLog);
