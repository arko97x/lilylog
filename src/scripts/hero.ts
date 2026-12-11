// The landing page's pond: a made-up year spread across the first screen, with
// the headline on the water. The three o's in the headline are lilies, a pad,
// an opening flower and a full bloom, drawn under the words where the letters
// would be. Lilies keep clear of the words and the form, and the water calms
// under the words so they stay readable. Taps drop stones. Animation pauses
// offscreen and in hidden tabs; reduced motion gets a still frame; without
// JavaScript the headline keeps its letters.
import { PAD_CLEARANCE, PAD_RADIUS, STONE_LIFETIME, WATER_FPS, breaths, describePond, lilyDots, waterAt, type Level, type Ripple, type Shape } from '../core/index.ts';
import { sampleYear } from '../lib/sample.ts';
import { paintDots, prepare } from './paint.ts';
import { drawWater, waterSurface, type Box, type Clearing, type Surface } from './water.ts';

const EASE = 'cubic-bezier(.22, 1, .36, 1)';
/** When the pond's lilies start to surface, after the words and the o's. */
const POND_START = 480;
const OFF_SCALE_SIZE = 1.16;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const weeks = describePond(sampleYear()).weeks;

// The o's, in reading order: Y-o-ur is an opening flower, then bl-o-o-m a pad
// and a full bloom. Their notches open up and to the right, so each still reads as a letter.
const LETTERS: { level: Level; shape: Shape }[] = [
  { level: 3, shape: { notch: -Math.PI / 4, phase: 1.1, seed: 11 } },
  { level: 1, shape: { notch: -Math.PI / 4, phase: .4, seed: 3 } },
  { level: 4, shape: { notch: -Math.PI / 4, phase: 2.3, seed: 19 } },
];

// `at`: when the lily has surfaced enough to part the water (performance.now() time).
type Lily = Clearing & { el: HTMLElement | null; at: number };
// `delay` and `bloom`: when the pad surfaces and its flower opens, in ms from the start of the entrance.
type Plan = Lily & { delay: number; bloom: number; make: () => HTMLElement };

const grow = (box: Box, by: number): Box => ({ left: box.left - by, top: box.top - by, right: box.right + by, bottom: box.bottom + by });
const distance = (box: Box, x: number, y: number) => Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom));

function lilyElement(level: Level, shape: Shape, size: number, x: number, y: number, amp: number, lag: number, across: number) {
  const el = document.createElement('div');
  el.className = 'hero-lily';
  el.style.cssText = `left:${(x - size / 2).toFixed(1)}px;top:${(y - size / 2).toFixed(1)}px;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;--amp:${amp.toFixed(2)};--lag:${lag.toFixed(2)}s;--x:${across.toFixed(3)}`;
  const sway = document.createElement('div');
  sway.className = 'hero-lily__sway';
  const dots = lilyDots(level, shape);
  const pad = document.createElement('canvas');
  const padContext = prepare(pad, size);
  if (padContext) paintDots(padContext, dots.pad, size, size / 2, size / 2);
  sway.append(pad);
  if (dots.bloom.length) {
    const bloom = document.createElement('canvas');
    bloom.className = 'hero-lily__bloom';
    const bloomContext = prepare(bloom, size);
    if (bloomContext) paintDots(bloomContext, dots.bloom, size, size / 2, size / 2, true);
    sway.append(bloom);
  }
  el.append(sway);
  return el;
}

function hero(section: HTMLElement) {
  const canvas = section.querySelector<HTMLCanvasElement>('.hero__water')!;
  const layer = section.querySelector<HTMLElement>('.hero__lilies')!;
  const words = section.querySelector<HTMLElement>('.hero__words')!;
  const title = section.querySelector<HTMLElement>('.hero__title')!;
  const lede = section.querySelector<HTMLElement>('.hero__lede')!;
  const panel = section.querySelector<HTMLElement>('.hero__panel')!;
  const letters = [...section.querySelectorAll<HTMLElement>('.hero__o')];
  const context = canvas.getContext('2d', { alpha: false })!;
  const measure = document.createElement('canvas').getContext('2d')!;

  let width = 0, height = 0;
  let lilies: Lily[] = [];
  let open: { x: number; y: number }[] = [];
  let surface: Surface | null = null, parted = new Uint8Array(0);
  const taps: Ripple[] = [];
  let clock = Math.random() * 300_000; // each visit starts somewhere different in the currents
  let previous = 0, lastDraw = 0, frame = 0, growing = 0, visible = false, entered = false, spent = 0;
  let entrance = { start: 0, end: 0 }, laidOut = '';

  // Full strength a little away from the words; thin, light glyphs right under them.
  const FADE = 56;

  const draw = () => {
    if (!surface || !width || !height) return;
    // During the entrance a pad parts the water only once its lily has surfaced.
    const started = performance.now();
    lilies.forEach((lily, i) => { parted[i] = lily.at <= started ? 1 : 0; });
    drawWater(context, surface, waterAt(clock, [...taps, ...breaths(open, clock)]), parted);
    // A device that takes long over the water gets fewer frames of it, never a stalled page.
    spent = spent * .8 + (performance.now() - started) * .2;
  };

  const stop = () => { cancelAnimationFrame(frame); frame = 0; previous = 0; };
  const tick = (now: number) => {
    if (!visible || document.hidden || reduced.matches) { stop(); return; }
    if (previous) clock += Math.min(now - previous, 50);
    previous = now;
    if (now - lastDraw >= Math.max(1000 / WATER_FPS, spent * 3)) {
      while (taps.length && clock - taps[0]!.started > STONE_LIFETIME) taps.shift();
      draw();
      lastDraw = now;
    }
    frame = requestAnimationFrame(tick);
  };
  const sync = () => {
    section.classList.toggle('is-still', !visible || reduced.matches);
    if (visible && !document.hidden && !reduced.matches) { if (!frame) frame = requestAnimationFrame(tick); }
    else { stop(); draw(); }
  };

  const layout = () => {
    const box = section.getBoundingClientRect();
    width = box.width; height = box.height;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    const local = (r: DOMRect): Box => ({ left: r.left - box.left, top: r.top - box.top, right: r.right - box.left, bottom: r.bottom - box.top });

    // Each line of words, as the browser set them.
    const range = document.createRange();
    const lines = (el: HTMLElement) => { range.selectNodeContents(el); return [...range.getClientRects()].filter(r => r.width && r.height).map(local); };
    const calmBoxes = [...lines(words), ...lines(lede)].map(line => grow(line, 6));
    const calmBounds = calmBoxes.length ? grow(calmBoxes.reduce((a, b) => ({ left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) })), FADE) : null;
    const calm = (x: number, y: number) => {
      if (!calmBounds || x < calmBounds.left || x > calmBounds.right || y < calmBounds.top || y > calmBounds.bottom) return 1;
      let near = FADE;
      for (const line of calmBoxes) near = Math.min(near, distance(line, x, y));
      return .2 + .8 * near / FADE;
    };
    const panelBox = local(panel.getBoundingClientRect());
    const keepClear = [...calmBoxes.map(line => grow(line, 10)), grow(panelBox, 16)];

    cancelAnimationFrame(growing);
    layer.replaceChildren();
    open = [];

    // The o's: lilies the size of the letters, centred on each letter's ink.
    const style = getComputedStyle(title);
    measure.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const o = measure.measureText('o');
    const ink = Math.max(o.actualBoundingBoxLeft + o.actualBoundingBoxRight, o.actualBoundingBoxAscent + o.actualBoundingBoxDescent);
    const letterPlans: Plan[] = letters.map((letter, i) => {
      const { level, shape } = LETTERS[i] ?? LETTERS[0]!;
      const glyph = local(letter.getBoundingClientRect());
      const baseline = local(letter.querySelector('.hero__base')!.getBoundingClientRect()).bottom;
      const x = glyph.left + (o.actualBoundingBoxRight - o.actualBoundingBoxLeft) / 2;
      const y = baseline - (o.actualBoundingBoxAscent - o.actualBoundingBoxDescent) / 2;
      const size = ink * 1.12 / (2 * PAD_RADIUS[level]!);
      return { el: null, x, y, r: PAD_RADIUS[level]! * size + PAD_CLEARANCE / 2, at: Infinity, delay: 320 + i * 120, bloom: 680 + i * 120, make: () => lilyElement(level, shape, size, x, y, .5, i * .2, x / width) };
    });

    // The pond: one lily per week of the made-up year, a grid wide enough to fill the screen.
    const cell = Math.round(Math.min(84, Math.max(56, width / 18)));
    const columns = Math.ceil(width / cell), rows = Math.ceil(height / cell);
    const left = (width - columns * cell) / 2, top = (height - rows * cell) / 2;
    const pond: Plan[] = [];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const index = row * columns + column;
        const week = weeks[index % weeks.length]!;
        const p = week.placement;
        const x = left + (column + .5 + p.dx) * cell, y = top + (row + .5 + p.dy) * cell;
        const size = cell * p.scale * (week.offScale ? OFF_SCALE_SIZE : 1);
        if (keepClear.some(clear => distance(clear, x, y) < size * .48)) continue;
        const level = week.level;
        if (!level) { open.push({ x, y }); continue; }
        pond.push({ el: null, x, y, r: PAD_RADIUS[level]! * size + PAD_CLEARANCE, at: Infinity, delay: 0, bloom: 0, make: () => lilyElement(level, { notch: p.notch, phase: p.phase, seed: index }, size, x, y, p.amp, p.lag, x / width) });
      }
    }
    // The o's surface first, as their lines of the headline settle. Then the pond grows with a
    // generated pond's rhythm (scripts/pond.ts), a pad every 16ms and the
    // flowers opening from 520ms, 12ms apart (never before their own pad), but
    // in a random order, different on each visit: this pond is no one's year.
    for (let i = pond.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pond[i], pond[j]] = [pond[j]!, pond[i]!];
    }
    pond.forEach((lily, i) => {
      lily.delay = POND_START + i * 16;
      lily.bloom = Math.max(POND_START + 520 + i * 12, lily.delay + 360);
    });
    const plans = [...letterPlans, ...pond];
    lilies = plans;
    surface = waterSurface(width, height, lilies, { calm, hidden: grow(panelBox, -2) });
    parted = new Uint8Array(lilies.length);

    // Painting every lily at once would stall the first frames, so lilies are
    // made a few milliseconds' worth per frame, in the order they surface, each
    // well before its turn. Without the entrance (resize, reduced motion) they're
    // all made at once, in place.
    // A rebuild during the entrance (a late font, a resize) keeps the entrance's
    // clock: lilies yet to come keep their turn, ones already up stay up.
    const now = performance.now();
    if (!entered) entrance = { start: now, end: now + Math.max(...plans.map(lily => lily.bloom)) + 480 };
    const entering = !reduced.matches && now < entrance.end, start = entrance.start;
    let next = 0;
    const make = () => {
      const budget = performance.now() + 6;
      while (next < plans.length && (!entering || next < letterPlans.length || performance.now() < budget)) {
        const lily = plans[next++]!;
        const el = lily.make();
        lily.el = el;
        layer.append(el);
        const at = performance.now(), padIn = start + lily.delay - at, bloomIn = start + lily.bloom - at;
        // Up already: no entrance (the first layout always plays its whole entrance).
        if (!entering || (entered && padIn < 0)) { lily.at = 0; }
        else {
          // The entrance curve is past .4 opacity about 80ms in, when a pad parts the water.
          lily.at = at + Math.max(0, padIn) + 80;
          el.animate([{ opacity: 0, scale: .55 }, { opacity: 1, scale: 1 }], { duration: 520, delay: Math.max(0, padIn), easing: EASE, fill: 'backwards' });
        }
        if (entering && !(entered && bloomIn < 0)) el.querySelector('.hero-lily__bloom')?.animate([{ opacity: 0, scale: .4 }, { opacity: 1, scale: 1 }], { duration: 480, delay: Math.max(0, bloomIn), easing: EASE, fill: 'backwards' });
      }
      if (next < plans.length) growing = requestAnimationFrame(make);
    };
    make();
    entered = true;
    laidOut = `${Math.round(width)}×${Math.round(height)}`;
    draw();
  };
  // Only the first layout surfaces; resizing redraws the pond in place.

  // A tap away from the form drops a stone: the surface rings and nearby lilies rock away.
  section.addEventListener('click', event => {
    if (reduced.matches || (event.target as Element).closest('.hero__panel')) return;
    const box = section.getBoundingClientRect();
    const x = event.clientX - box.left, y = event.clientY - box.top;
    taps.push({ x, y, started: clock, kind: 'stone' });
    if (taps.length > 5) taps.shift();
    const reach = 220;
    for (const lily of lilies) {
      const dx = lily.x - x, dy = lily.y - y, d = Math.hypot(dx, dy);
      if (d > reach || !lily.el) continue;
      const push = (1 - d / reach) ** 2 * 7 / Math.max(d, 1);
      lily.el.animate([
        { transform: 'none' },
        { transform: `translate(${(dx * push).toFixed(2)}px, ${(dy * push).toFixed(2)}px)`, offset: .2 },
        { transform: `translate(${(-dx * push * .25).toFixed(2)}px, ${(-dy * push * .25).toFixed(2)}px)`, offset: .55 },
        { transform: 'none' },
      ], { duration: 1600, delay: d * 1.6, easing: 'cubic-bezier(.3, .6, .4, 1)', composite: 'add' });
    }
  });

  let resizing = 0;
  new ResizeObserver(() => {
    if (!entered) return;
    clearTimeout(resizing);
    // Lay out again only when the pond's size really changed.
    resizing = window.setTimeout(() => { const box = section.getBoundingClientRect(); if (`${Math.round(box.width)}×${Math.round(box.height)}` !== laidOut) layout(); }, 120);
  }).observe(section);
  new IntersectionObserver(([entry]) => { visible = !!entry?.isIntersecting; sync(); }, { threshold: .05 }).observe(section);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  // The o's are placed by the headline's real letters, so wait for its font,
  // and for the rest of the page's text, which sets the hero's height.
  const size = getComputedStyle(title).fontSize;
  Promise.all([document.fonts.load(`${size} "Redaction 50"`), document.fonts.load('6px "IBM Plex Mono"'), document.fonts.load('16px "IBM Plex Sans"'), document.fonts.ready]).catch(() => {}).then(() => {
    layout();
    // The words rise in one after another, the headline's lines, the lede, then
    // the form; each o's lily surfaces as its line settles, then the pond grows.
    // Only opacity and a small lift: the lilies are placed where the words end up.
    if (!reduced.matches) section.querySelectorAll<HTMLElement>('.hero__rise').forEach((el, i) => {
      el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: i * 90, easing: EASE, fill: 'backwards' });
    });
    section.classList.add('is-in');
    sync();
  });
}

document.querySelectorAll<HTMLElement>('[data-hero]').forEach(hero);
