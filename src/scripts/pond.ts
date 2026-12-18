// Brings each pond on the page to life: the core's water field in ASCII, the
// dot lilies, their entrance, week labels and stones dropped by a tap.
// Animation pauses offscreen and in hidden tabs; reduced motion gets a still frame.
import { LEGEND_SHAPE, PAD_CLEARANCE, PAD_RADIUS, STONE_LIFETIME, WATER_FPS, breaths, lilyDots, waterAt, type Level, type Ripple } from '../core/index.ts';
import { cellHtml, isEmpty, stillText, type PondView } from '../render/pond-html.ts';
import { paintDots, prepare } from './paint.ts';
import { drawWater, waterSurface, type Surface } from './water.ts';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const EASE = 'cubic-bezier(.22, 1, .36, 1)';

function drawLily(holder: HTMLElement, level: Level, size: number) {
  const [pad, bloom] = holder.querySelectorAll('canvas');
  const lily = lilyDots(level, { notch: Number(holder.dataset.notch), phase: Number(holder.dataset.phase), seed: Number(holder.dataset.seed) });
  const padContext = pad && prepare(pad, size);
  if (padContext) paintDots(padContext, lily.pad, size, size / 2, size / 2);
  const bloomContext = bloom && prepare(bloom, size);
  if (bloomContext) paintDots(bloomContext, lily.bloom, size, size / 2, size / 2, true);
}

export type GrownPond = {
  /** Redraws the pond for newer counts: only the weeks that changed regrow. `label` names the water, as in pondHtml. */
  update(view: PondView, label?: string): void;
  /**
   * Shows the pond waiting for another: the lilies dim and breathe, and the
   * count's figure scrambles. Returns settle: given the new count, the figure
   * resolves into it, left to right; given nothing, the pond returns as it was.
   */
  wait(): (count?: string) => Promise<void>;
  /** Fades the lilies out, ahead of another pond. */
  fade(): Promise<void>;
  /** Replaces the whole pond with another, such as another year's: every lily regrows in date order. */
  switchTo(view: PondView, label?: string): void;
};

// A cell shows the same lily when its level, label and size match; where it
// sits comes from its position, so that never changes.
const sameCell = (a: HTMLElement, b: HTMLElement) => a.dataset.level === b.dataset.level && a.dataset.label === b.dataset.label
  && a.style.getPropertyValue('--size') === b.style.getPropertyValue('--size');

/** Draws the pond in a `.pond` figure rendered by render/pond-html.ts. */
export function growPond(figure: HTMLElement): GrownPond {
  const water = figure.querySelector<HTMLElement>('.pond__water')!;
  const canvas = water.querySelector('canvas')!;
  const context = canvas.getContext('2d', { alpha: false })!;
  const tip = figure.querySelector<HTMLElement>('.pond__tip')!;
  const tipText = tip.querySelector<HTMLElement>('.bubble__text')!;
  const list = water.querySelector<HTMLElement>('.pond__lilies')!;
  let cells = [...list.querySelectorAll<HTMLElement>('.pond__cell')];

  figure.querySelectorAll<HTMLCanvasElement>('.pond__key-lily').forEach(key => {
    const ctx = prepare(key, 22);
    const lily = lilyDots(Number(key.dataset.level) as Level, LEGEND_SHAPE);
    if (ctx) { paintDots(ctx, lily.pad, 22, 11, 11); paintDots(ctx, lily.bloom, 22, 11, 11); }
  });

  let width = 0, height = 0;
  let open: { x: number; y: number }[] = [];
  // `at`: when a pad's lily has surfaced enough to part the water (performance.now() time).
  let pads: { x: number; y: number; r: number; lily: HTMLElement; at: number }[] = [];
  let surface: Surface | null = null, parted = new Uint8Array(0);
  const taps: Ripple[] = [];
  let clock = Math.random() * 300_000; // each visit starts somewhere different in the currents
  let previous = 0, lastDraw = 0, frame = 0, visible = false, entered = false;
  let settled = 0; // when the entrance ends (performance.now() time)

  const draw = () => {
    if (!surface || !width || !height) return;
    // During the entrance a pad parts the water only once its lily has surfaced.
    const now = performance.now();
    pads.forEach((pad, i) => { parted[i] = pad.at <= now ? 1 : 0; });
    drawWater(context, surface, waterAt(clock, [...taps, ...breaths(open, clock)]), parted);
  };

  const stop = () => { cancelAnimationFrame(frame); frame = 0; previous = 0; };
  const tick = (now: number) => {
    if (!visible || document.hidden || reduced.matches) { stop(); return; }
    if (previous) clock += Math.min(now - previous, 50);
    previous = now;
    if (now - lastDraw >= 1000 / WATER_FPS) {
      while (taps.length && clock - taps[0]!.started > STONE_LIFETIME) taps.shift();
      draw();
      lastDraw = now;
    }
    frame = requestAnimationFrame(tick);
  };
  const sync = () => {
    const still = !visible || reduced.matches;
    water.classList.toggle('is-still', still);
    if (!still && !document.hidden) { if (!frame) frame = requestAnimationFrame(tick); }
    else { stop(); draw(); }
  };

  const place = () => {
    const box = water.getBoundingClientRect();
    width = box.width; height = box.height;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    const before = pads;
    open = []; pads = [];
    for (const cell of cells) {
      const rect = cell.getBoundingClientRect();
      const x = rect.left + rect.width / 2 - box.left, y = rect.top + rect.height / 2 - box.top;
      // The breeze reaches each lily by where it actually sits.
      cell.style.setProperty('--x', (x / box.width).toFixed(3));
      const level = Number(cell.dataset.level) as Level;
      const lily = cell.querySelector<HTMLElement>('.pond__lily');
      if (!lily) { open.push({ x, y }); continue; }
      if (entered) drawLily(lily, level, cell.offsetWidth);
      pads.push({ x, y, r: PAD_RADIUS[level]! * rect.width + PAD_CLEARANCE, lily, at: before.find(pad => pad.lily === lily)?.at ?? Infinity });
    }
    surface = waterSurface(width, height, pads);
    parted = new Uint8Array(pads.length);
    draw();
  };

  // Lilies surface in date order, pads first, then their flowers open.
  const grow = (growing: HTMLElement[]) => {
    let order = 0;
    const now = performance.now();
    for (const cell of growing) {
      const lily = cell.querySelector<HTMLElement>('.pond__lily');
      if (!lily) continue;
      drawLily(lily, Number(cell.dataset.level) as Level, cell.offsetWidth);
      const pad = pads.find(pad => pad.lily === lily);
      // The entrance curve is past .4 opacity about 80ms in.
      if (pad) pad.at = reduced.matches ? 0 : now + order * 16 + 80;
      if (reduced.matches) continue;
      lily.animate([{ opacity: 0, scale: .55 }, { opacity: 1, scale: 1 }], { duration: 520, delay: order * 16, easing: EASE, fill: 'backwards' });
      lily.querySelector('.pond__bloom')?.animate([{ opacity: 0, scale: .4 }, { opacity: 1, scale: 1 }], { duration: 480, delay: 520 + order * 12, easing: EASE, fill: 'backwards' });
      settled = Math.max(settled, now + 520 + order * 16, now + 1000 + order * 12);
      order++;
    }
    draw();
  };
  const enter = () => { entered = true; grow(cells); offerHint(); };

  // An empty pond's invitation to drop a stone: it fades in once the pond is in
  // view and fades for good at the first one. Not with reduced motion, where a
  // tap makes no ripple.
  let hinted = false;
  const offerHint = () => {
    if (hinted || reduced.matches || !water.hasAttribute('data-empty')) return;
    hinted = true;
    water.dataset.hint = 'ready';
    setTimeout(() => { if (water.dataset.hint === 'ready') water.dataset.hint = 'shown'; }, 600);
  };
  const dropHint = () => {
    if (!water.dataset.hint || water.dataset.hint === 'gone') return;
    water.dataset.hint = 'gone';
    setTimeout(() => { if (water.dataset.hint === 'gone') water.removeAttribute('data-hint'); }, 450);
  };

  new ResizeObserver(place).observe(water);
  new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    if (visible && !entered) enter();
    sync();
  }, { threshold: .15 }).observe(water);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', () => { if (reduced.matches) dropHint(); sync(); });
  document.fonts.ready.then(draw);

  // Week labels: the bubble rises in, then glides between lilies.
  let shown: HTMLElement | null = null;
  const show = (cell: HTMLElement) => {
    if (shown === cell) return;
    shown = cell;
    const wasOpen = tip.hasAttribute('data-open');
    const label = cell.dataset.label ?? '';
    const changed = tipText.textContent !== label;
    tipText.textContent = label;
    const box = water.getBoundingClientRect(), rect = cell.getBoundingClientRect();
    // The bubble stays inside the water; its pointer stays over the lily, sliding
    // along the bubble's edge (short of its rounded corners) near the sides.
    const half = tip.offsetWidth / 2 + 6;
    const centre = rect.left + rect.width / 2 - box.left;
    const x = Math.min(box.width - half, Math.max(half, centre));
    const reach = tip.offsetWidth / 2 - 14;
    const arrow = Math.max(-reach, Math.min(reach, centre - x));
    const above = rect.top - box.top > tip.offsetHeight + 10;
    const y = above ? rect.top - box.top + rect.height * .1 - 5 : rect.bottom - box.top - rect.height * .1 + 5;
    tip.toggleAttribute('data-glide', wasOpen);
    tip.style.setProperty('--tip-x', `${x.toFixed(1)}px`);
    tip.style.setProperty('--tip-y', `${y.toFixed(1)}px`);
    tip.style.setProperty('--bubble-arrow', `${arrow.toFixed(1)}px`);
    tip.dataset.side = above ? 'above' : 'below';
    tip.toggleAttribute('data-open', true);
    if (wasOpen && changed && !reduced.matches) tipText.animate([{ transform: 'translate3d(0, 110%, 0)' }, { transform: 'none' }], { duration: 320, easing: EASE });
  };
  const hide = () => { shown = null; tip.removeAttribute('data-open'); tip.removeAttribute('data-glide'); };
  const cellAt = (event: Event) => (event.target as Element | null)?.closest<HTMLElement>('.pond__cell') ?? null;
  water.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    const cell = cellAt(event);
    if (cell) show(cell); else hide();
  });
  water.addEventListener('pointerleave', hide);

  // A tap shows the week and drops a stone: the surface rings and nearby lilies rock away.
  water.addEventListener('click', event => {
    dropHint();
    const cell = cellAt(event);
    if (cell) { shown = null; show(cell); }
    if (reduced.matches) return;
    const box = water.getBoundingClientRect();
    const x = event.clientX - box.left, y = event.clientY - box.top;
    taps.push({ x, y, started: clock, kind: 'stone' });
    if (taps.length > 5) taps.shift();
    const reach = (cells[0]?.offsetWidth ?? 60) * 2.2;
    for (const other of cells) {
      if (other.dataset.level === '0') continue;
      const rect = other.getBoundingClientRect();
      const dx = rect.left + rect.width / 2 - box.left - x, dy = rect.top + rect.height / 2 - box.top - y;
      const distance = Math.hypot(dx, dy);
      if (distance > reach) continue;
      const push = (1 - distance / reach) ** 2 * 7 / Math.max(distance, 1);
      other.animate([
        { transform: 'none' },
        { transform: `translate(${(dx * push).toFixed(2)}px, ${(dy * push).toFixed(2)}px)`, offset: .2 },
        { transform: `translate(${(-dx * push * .25).toFixed(2)}px, ${(-dy * push * .25).toFixed(2)}px)`, offset: .55 },
        { transform: 'none' },
      ], { duration: 1600, delay: distance * 1.6, easing: 'cubic-bezier(.3, .6, .4, 1)', composite: 'add' });
    }
  });


  // Newer counts: the cells that changed are replaced and regrow, the rest stay as
  // they are. Before the entrance, the entrance shows the new pond; during it, the
  // update waits for it to finish, so no lily is swapped while it's still growing.
  let waiting = 0;
  // While another pond is on its way (wait), newer counts for this one are
  // dropped: this pond is about to go, and they'd overwrite the loading count.
  let leaving = false;
  const update = (view: PondView, label = view.summary) => {
    clearTimeout(waiting);
    if (leaving) return;
    const wait = entered ? settled - performance.now() : 0;
    if (wait > 0) { waiting = window.setTimeout(() => update(view, label), wait + 50); return; }
    apply(view, label, false);
  };
  // Another pond doesn't wait for this one's entrance: it replaces every cell.
  const switchTo = (view: PondView, label = view.summary) => {
    clearTimeout(waiting);
    apply(view, label, true);
  };
  // Waiting lilies breathe between full and dim; with reduced motion they're only dim.
  let dims: Animation[] = [];
  const breathe = () => {
    dims = [...list.querySelectorAll<HTMLElement>('.pond__lily')].map(lily => reduced.matches
      ? lily.animate([{ opacity: .5 }, { opacity: .5 }], { duration: 1, fill: 'forwards' })
      : lily.animate([{ opacity: 1 }, { opacity: .45 }], { duration: 1100, easing: 'ease-in-out', direction: 'alternate', iterations: Infinity }));
  };
  // Stops the breathing, returning each lily's opacity at that moment, so what follows starts there.
  const exhale = () => {
    const at = new Map(dims.map(dim => {
      const lily = (dim.effect as KeyframeEffect | null)?.target as HTMLElement | null;
      return [lily, lily ? Number(getComputedStyle(lily).opacity) : 1] as const;
    }));
    dims.forEach(dim => dim.cancel());
    dims = [];
    return (lily: HTMLElement) => at.get(lily) ?? 1;
  };

  // Mostly digits, with a letter now and then. Each place is one digit wide
  // (.pond__glyph), so a letter never moves the words beside it; M and W, wider
  // than a digit, are left out.
  const DIGITS = '0123456789';
  const LETTERS = 'ABCDEFGHJKLNPQRSTUVXYZabdeghknopqrsuxyz';
  const glyph = () => Math.random() < .3 ? LETTERS[Math.floor(Math.random() * LETTERS.length)]! : DIGITS[Math.floor(Math.random() * 10)]!;
  const isPlace = (c: string) => /[0-9a-z]/i.test(c);
  const wait = () => {
    leaving = true;
    hide();
    breathe();
    const count = figure.querySelector<HTMLElement>('.pond__count');
    const before = count?.textContent ?? '';
    const figureOf = (text: string) => text.split(' ')[0] ?? '';
    // As many places as the figure on show: three for 900, two for No. Commas stay put.
    let chars = [...figureOf(before)];
    let locked = chars.map(c => !isPlace(c));
    let glyphs: HTMLElement | null = null;
    let timer = 0;
    const scramble = () => {
      if (glyphs) glyphs.innerHTML = chars.map((c, i) => isPlace(c) ? `<span class="pond__glyph">${locked[i] ? c : glyph()}</span>` : c).join('');
    };
    if (count) {
      // Screen readers hear "Loading contributions"; the scramble is for the eye.
      count.innerHTML = '<span aria-hidden="true"></span><span class="pond__hidden">Loading</span>';
      count.append(before.slice(figureOf(before).length));
      glyphs = count.firstElementChild as HTMLElement;
      if (reduced.matches) { glyphs.textContent = figureOf(before); count.style.opacity = '.5'; }
      else { scramble(); timer = window.setInterval(scramble, 60); }
    }
    return (text?: string) => new Promise<void>(resolve => {
      const done = () => {
        clearInterval(timer);
        leaving = false;
        if (count) { count.textContent = text ?? before; count.style.opacity = ''; }
        resolve();
      };
      if (text === undefined) {
        // Nothing came: the lilies return to full.
        const from = exhale();
        if (!reduced.matches) list.querySelectorAll<HTMLElement>('.pond__lily').forEach(lily => lily.animate([{ opacity: from(lily) }, { opacity: 1 }], { duration: 180, easing: EASE }));
      }
      if (!count || reduced.matches) { done(); return; }
      chars = [...figureOf(text ?? before)];
      locked = chars.map(c => !isPlace(c));
      scramble();
      let next = 0;
      const lock = window.setInterval(() => {
        while (next < chars.length && locked[next]) next++;
        if (next >= chars.length) { clearInterval(lock); window.setTimeout(done, 60); return; }
        locked[next] = true;
        next++;
        scramble();
      }, 45);
    });
  };

  const fade = async () => {
    hide();
    const from = exhale();
    if (reduced.matches) return;
    await Promise.all([...list.querySelectorAll<HTMLElement>('.pond__lily')]
      .map(lily => lily.animate([{ opacity: from(lily), scale: 1 }, { opacity: 0, scale: .85 }], { duration: 180, easing: EASE, fill: 'forwards' }).finished.catch(() => {})));
  };
  const apply = (view: PondView, label: string, all: boolean) => {
    water.setAttribute('aria-label', label);
    const count = figure.querySelector('.pond__count');
    if (count) count.textContent = view.countLabel;
    const empty = isEmpty(view);
    water.toggleAttribute('data-empty', empty);
    figure.querySelector('.pond__caption')?.toggleAttribute('data-empty', empty);
    const period = figure.querySelector('.pond__period');
    if (period && view.period) period.textContent = view.period;
    // Unchanged words keep their markup, such as the page's link to the last active year.
    const still = figure.querySelector('.pond__still');
    if (still && still.textContent !== stillText(view)) still.textContent = stillText(view);
    if (!empty) dropHint(); else if (entered) offerHint();
    figure.querySelectorAll<HTMLElement>('.pond__key > li').forEach((item, level) => {
      const range = view.ranges[level] ?? null;
      item.classList.toggle('is-empty', range === null);
      // The range's own text comes first; the top one also holds its unit.
      const text = item.querySelector('.pond__range')?.firstChild;
      if (text) text.textContent = range ?? '–';
    });
    const template = document.createElement('template');
    template.innerHTML = view.weeks.map(cellHtml).join('');
    const next = [...template.content.children] as HTMLElement[];
    let changed: HTMLElement[];
    if (all || next.length !== cells.length) {
      list.replaceChildren(...next);
      changed = next;
    } else {
      changed = [];
      next.forEach((cell, i) => {
        if (sameCell(cells[i]!, cell)) return;
        cells[i]!.replaceWith(cell);
        changed.push(cell);
      });
    }
    if (!changed.length) return;
    cells = [...list.querySelectorAll<HTMLElement>('.pond__cell')];
    if (shown && !shown.isConnected) hide();
    place();
    if (entered) grow(changed);
  };

  return { update, wait, fade, switchTo };
}

