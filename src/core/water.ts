// The water: a field of characters whose density follows slow, warped waves.
// Positions are in pixels of the water surface and time in milliseconds, so
// the same field drives a canvas, an animated SVG or a terminal frame.

export const WATER = '#e7f1ef';
/** From calm to churned; index 0 is blank water. */
export const WATER_GLYPHS = ' .,:;ox%#@';
export const WATER_COLORS: readonly string[] = ['#c7e0e0', '#b4d5d8', '#98c3cc', '#79adbc', '#5e97aa', '#4f879d', '#447c93', '#39728b', '#326980', '#2c617a'];
/** Character grid spacing and glyph size, in pixels. */
export const WATER_SPACING = { x: 4.1, y: 6.8 } as const;
export const WATER_GLYPH_SIZE = 6;
/** The water redraws at this rate; smoother looks mechanical. */
export const WATER_FPS = 24;
/** Still water kept around each pad, past its radius, so its outline stays crisp. */
export const PAD_CLEARANCE = 5;

/**
 * A ring spreading from a point. A `stone` is a visitor's tap: wide and
 * fast. A `breath` is the small ring an empty week sends out on its own beat.
 */
export type Ripple = { x: number; y: number; started: number; kind: 'stone' | 'breath' };

/** How long a stone's ring stays visible, in milliseconds. */
export const STONE_LIFETIME = 4500;
const BREATH_PERIOD = 5200;
const BREATH_LENGTH = 2600;

// Each wave train drifts on its own slow oscillator, so the surface keeps
// turning between left-to-right and right-to-left instead of one heading.
const current = (seconds: number, speed: number, period: number, start: number) =>
  speed * period / (2 * Math.PI) * Math.sin(seconds * 2 * Math.PI / period + start);

/**
 * The water at one moment: returns each point's value in [0, 0.999].
 * Built once per frame, then asked for every character.
 */
export function waterAt(time: number, ripples: readonly Ripple[] = []): (x: number, y: number) => number {
  const seconds = time / 1000;
  const a = current(seconds, .42, 83, 0);
  const b = current(seconds, .29, 61, 2.1);
  const c = current(seconds, .32, 97, 4.2);
  const sway = current(seconds, .22, 71, 1.3);
  // A ring is felt only near its front: past these distances its term is
  // under 0.002, so those points skip it. Per-ring constants are worked out once.
  const rings = ripples.flatMap(ripple => {
    const age = (time - ripple.started) / 1000;
    if (age < 0) return [];
    const breath = ripple.kind === 'breath';
    const travel = age * (breath ? 30 : 105), tail = breath ? 68 : 157;
    const reach = travel + tail, inner = Math.max(0, travel - tail);
    return [{
      x: ripple.x, y: ripple.y, travel, reach, reach2: reach * reach, inner2: inner * inner,
      wave: breath ? .24 : .13, width: breath ? 10 : 24,
      strength: Math.exp(-age * (breath ? .9 : .42)) * (breath ? 1.9 : 1.4),
    }];
  });
  return (x, y) => {
    const driftX = x + 18 * Math.sin(y * .014 + sway);
    const driftY = y + 16 * Math.sin(x * .012 - seconds * .19);
    const surface = Math.sin(driftX * .034 + driftY * .027 - a)
      + .72 * Math.sin(driftY * .053 - driftX * .018 + b)
      + .35 * Math.sin(driftX * .072 + driftY * .038 - c);
    let displacement = 0;
    for (const ring of rings) {
      const dx = x - ring.x, dy = y - ring.y;
      if (dx > ring.reach || dx < -ring.reach || dy > ring.reach || dy < -ring.reach) continue;
      const d2 = dx * dx + dy * dy;
      if (d2 > ring.reach2 || d2 < ring.inner2) continue;
      const front = Math.sqrt(d2) - ring.travel;
      displacement += Math.cos(front * ring.wave) * Math.exp(-Math.abs(front) / ring.width) * ring.strength;
    }
    return Math.max(0, Math.min(.999, .44 + surface * .16 + displacement * .22));
  };
}

/** The glyph index for a water value; 0 means draw nothing. */
export const glyphIndex = (value: number) => Math.floor(value * WATER_GLYPHS.length);

/**
 * The rings empty weeks are sending out at `time`. Each spot breathes for half
 * of every 5.2 seconds; golden-ratio offsets keep neighbours out of step.
 */
export function breaths(spots: readonly { x: number; y: number }[], time: number): Ripple[] {
  const ripples: Ripple[] = [];
  spots.forEach((spot, i) => {
    const offset = (i * .618 % 1) * BREATH_PERIOD;
    const age = ((time - offset) % BREATH_PERIOD + BREATH_PERIOD) % BREATH_PERIOD;
    if (age < BREATH_LENGTH) ripples.push({ x: spot.x, y: spot.y, started: time - age, kind: 'breath' });
  });
  return ripples;
}
