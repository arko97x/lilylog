// Brings each pond on the page to life: the core's water field in ASCII, the
// dot lilies, their entrance, week labels and stones dropped by a tap.
// Animation pauses offscreen and in hidden tabs; reduced motion gets a still frame.
import {
  LEGEND_SHAPE, PAD_CLEARANCE, PAD_RADIUS, STONE_LIFETIME, WATER, WATER_COLORS, WATER_FPS, WATER_GLYPHS, WATER_GLYPH_SIZE, WATER_SPACING,
  breaths, glyphIndex, lilyDots, waterAt, type Level, type Ripple,
} from '../core/index.ts';
import { paintDots, prepare } from './paint.ts';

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

function pond(figure: HTMLElement) {
  const water = figure.querySelector<HTMLElement>('.pond__water')!;
  const canvas = water.querySelector('canvas')!;
  const context = canvas.getContext('2d', { alpha: false })!;
  const tip = figure.querySelector<HTMLElement>('.pond__tip')!;
  const tipText = tip.querySelector<HTMLElement>('.bubble__text')!;
  const cells = [...water.querySelectorAll<HTMLElement>('.pond__cell')];

  figure.querySelectorAll<HTMLCanvasElement>('.pond__key-lily').forEach(key => {
    const ctx = prepare(key, 22);
    const lily = lilyDots(Number(key.dataset.level) as Level, LEGEND_SHAPE);
    if (ctx) { paintDots(ctx, lily.pad, 22, 11, 11); paintDots(ctx, lily.bloom, 22, 11, 11); }
  });

  let width = 0, height = 0;
  let open: { x: number; y: number }[] = [];
  let pads: { x: number; y: number; r: number; lily: HTMLElement; shown: boolean }[] = [];
  const taps: Ripple[] = [];
  let clock = Math.random() * 300_000; // each visit starts somewhere different in the currents
  let previous = 0, lastDraw = 0, frame = 0, visible = false, entered = false;

  const draw = () => {
    if (!width || !height) return;
    context.fillStyle = WATER;
    context.fillRect(0, 0, width, height);
    context.font = `${WATER_GLYPH_SIZE}px "IBM Plex Mono", monospace`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    // During the entrance a pad parts the water only once its lily has surfaced.
    if (entered) for (const pad of pads) if (!pad.shown && Number(getComputedStyle(pad.lily).opacity) > .4) pad.shown = true;
    const standing = pads.filter(pad => pad.shown);
    const field = waterAt(clock, [...taps, ...breaths(open, clock)]);
    for (let y = WATER_SPACING.y / 2; y < height; y += WATER_SPACING.y) {
      for (let x = WATER_SPACING.x / 2; x < width; x += WATER_SPACING.x) {
        let clear = false;
        for (const pad of standing) if (Math.abs(x - pad.x) < pad.r && Math.abs(y - pad.y) < pad.r && Math.hypot(x - pad.x, y - pad.y) < pad.r) { clear = true; break; }
        if (clear) continue;
        const index = glyphIndex(field(x, y));
        if (!index) continue;
        context.fillStyle = WATER_COLORS[index]!;
        context.fillText(WATER_GLYPHS[index]!, x, y);
      }
    }
  };

  const stop = () => { cancelAnimationFrame(frame); frame = 0; previous = 0; };
  const tick = (now: number) => {
    if (!visible || document.hidden || reduced.matches || paused) { stop(); return; }
    if (previous) clock += Math.min(now - previous, 50);
    previous = now;
    if (now - lastDraw >= 1000 / WATER_FPS) {
      while (taps.length && clock - taps[0]!.started > STONE_LIFETIME) taps.shift();
      draw();
      lastDraw = now;
    }
    frame = requestAnimationFrame(tick);
  };
  // Visitors can stop the motion; it stays stopped until they start it again.
  let paused = false;
  const pause = figure.querySelector<HTMLButtonElement>('[data-pause]');
  pause?.addEventListener('click', () => {
    paused = !paused;
    pause.textContent = paused ? 'Play' : 'Pause';
    pause.setAttribute('aria-pressed', String(paused));
    sync();
  });
  const sync = () => {
    const still = !visible || reduced.matches || paused;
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
      pads.push({ x, y, r: PAD_RADIUS[level]! * rect.width + PAD_CLEARANCE, lily, shown: before.find(pad => pad.lily === lily)?.shown ?? false });
    }
    draw();
  };

  // Lilies surface in date order, pads first, then their flowers open.
  const enter = () => {
    entered = true;
    let order = 0;
    for (const cell of cells) {
      const lily = cell.querySelector<HTMLElement>('.pond__lily');
      if (!lily) continue;
      drawLily(lily, Number(cell.dataset.level) as Level, cell.offsetWidth);
      if (reduced.matches) continue;
      lily.animate([{ opacity: 0, scale: .55 }, { opacity: 1, scale: 1 }], { duration: 520, delay: order * 16, easing: EASE, fill: 'backwards' });
      lily.querySelector('.pond__bloom')?.animate([{ opacity: 0, scale: .4 }, { opacity: 1, scale: 1 }], { duration: 480, delay: 520 + order * 12, easing: EASE, fill: 'backwards' });
      order++;
    }
    for (const pad of pads) pad.shown = reduced.matches;
  };

  new ResizeObserver(place).observe(water);
  new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    if (visible && !entered) enter();
    sync();
  }, { threshold: .15 }).observe(water);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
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
    const half = tip.offsetWidth / 2 + 6;
    const x = Math.min(box.width - half, Math.max(half, rect.left + rect.width / 2 - box.left));
    const above = rect.top - box.top > tip.offsetHeight + 10;
    const y = above ? rect.top - box.top + rect.height * .1 - 5 : rect.bottom - box.top - rect.height * .1 + 5;
    tip.toggleAttribute('data-glide', wasOpen);
    tip.style.setProperty('--tip-x', `${x.toFixed(1)}px`);
    tip.style.setProperty('--tip-y', `${y.toFixed(1)}px`);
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
}

document.querySelectorAll<HTMLElement>('[data-pond]').forEach(pond);
