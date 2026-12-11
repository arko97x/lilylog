// The breeze: a gust arrives, eases off, then a weaker counter-swell, never a
// metronome. Kept as data so CSS keyframes, SVG animation and a terminal loop
// all move a lily the same way.

/** A moment in the sway; offsets in pixels and degrees, before `amp` scales them. */
export type SwayFrame = { at: number; x: number; y: number; rotate: number };

/** One full sway, in seconds, eased in and out between frames. */
export const SWAY_PERIOD = 9;
/** The gust takes this long, in seconds, to cross the pond from left to right. */
export const GUST_CROSSING = 2.4;
/** The flower answers the gust a little after its pad, in seconds. */
export const BLOOM_LAG = .35;

/** The pad's sway. */
export const PAD_SWAY: readonly SwayFrame[] = [
  { at: 0, x: 0, y: 0, rotate: 0 },
  { at: .22, x: 3, y: -.8, rotate: 2.4 },
  { at: .48, x: 1.2, y: 1.4, rotate: .4 },
  { at: .74, x: -1.8, y: .5, rotate: -1.8 },
  { at: 1, x: 0, y: 0, rotate: 0 },
];

/** Added to the pad's sway: the flower stands above the water, so it leans further. */
export const BLOOM_SWAY: readonly SwayFrame[] = [
  { at: 0, x: 0, y: 0, rotate: 0 },
  { at: .22, x: 2.6, y: -1, rotate: 0 },
  { at: .48, x: .6, y: 1.6, rotate: 0 },
  { at: .74, x: -2, y: .4, rotate: 0 },
  { at: 1, x: 0, y: 0, rotate: 0 },
];

/**
 * When a lily's sway starts, in seconds: the gust reaches it by its measured
 * horizontal position `x` (0 at the left edge, 1 at the right), plus its lag.
 */
export const swayDelay = (x: number, lag: number) => x * GUST_CROSSING + lag;
