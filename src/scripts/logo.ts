// The mark grows once per page, the way the pond's lilies surface: its pad,
// then its flower opening on it. Then it rests in full bloom. With reduced
// motion, or before this runs, it is the still bloom.
import { LEGEND_SHAPE, lilyDots } from '../core/index.ts';
import { paintDots, prepare } from './paint.ts';

const EASE = 'cubic-bezier(.22, 1, .36, 1)';
const lily = lilyDots(4, LEGEND_SHAPE);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function grow(mark: HTMLElement) {
  const [pad, bloom] = mark.querySelectorAll('canvas');
  if (!pad || !bloom) return;
  const size = mark.getBoundingClientRect().width;
  for (const [canvas, dots] of [[pad, lily.pad], [bloom, lily.bloom]] as const) {
    const ctx = prepare(canvas, size);
    if (ctx) paintDots(ctx, dots, size, size / 2, size / 2);
  }
  mark.classList.add('is-drawn');
  if (reduced) return;
  // The same entrance as a lily in the pond.
  pad.animate([{ opacity: 0, scale: .55 }, { opacity: 1, scale: 1 }], { duration: 520, delay: 150, easing: EASE, fill: 'backwards' });
  bloom.animate([{ opacity: 0, scale: .4 }, { opacity: 1, scale: 1 }], { duration: 480, delay: 670, easing: EASE, fill: 'backwards' });
}

// A page opened in a background tab blooms when it's first seen.
const start = () => document.querySelectorAll<HTMLElement>('.brand__mark').forEach(grow);
if (document.hidden) document.addEventListener('visibilitychange', start, { once: true });
else start();
