// Each lily is a list of packed dots, so a leaf's veins and a flower's petals
// can read at any size. Coordinates are in cell units centred on the lily
// (-0.5 to 0.5): a renderer multiplies by its cell size and adds the centre.
import { grain } from './random.ts';
import { PAD_RADIUS, type Level, type Placement } from './pond.ts';
import { WATER } from './water.ts';

export type Dot = { x: number; y: number; r: number; color: string };

/**
 * `pad` floats on the water. `bloom` stands above it and sways on its own, so
 * a renderer draws each bloom dot over a water-coloured `BACKING` cell
 * centred on it: the pad must not show between the petals.
 */
export type Lily = { pad: Dot[]; bloom: Dot[] };

/** The parts of a week's placement that shape its lily. */
export type Shape = Pick<Placement, 'notch' | 'phase' | 'seed'>;

/** The shape a lily takes when only its level matters, as in a legend. */
export const LEGEND_SHAPE: Shape = { notch: -Math.PI / 2, phase: 0, seed: 7 };

/** Distance between neighbouring dots; rows are staggered and closer. */
export const PITCH = .038;
export const ROW = PITCH * .87;
/** The water cell behind each bloom dot, overlapping rows to avoid seams. */
export const BACKING = { width: PITCH, height: ROW + PITCH / 2, color: WATER } as const;

/** Half-width of the pad's notch, in radians. */
const NOTCH = .27;
const VEINS = 11;

const COLOR = {
  rim: '#3d6a2d',
  vein: '#b7d291',
  inner: '#8bb664',
  middle: '#709e4c',
  outer: '#5a8a40',
  centre: '#e5b437',
  stamens: '#c4861b',
} as const;

type Layer = { reach: number; petals: number; turn: number; color: string; tip?: string };
const BLOOM: Partial<Record<Level, { centre: number; layers: Layer[] }>> = {
  2: { centre: 0, layers: [
    { reach: .11, petals: 5, turn: 0, color: '#d8628c' },
    { reach: .06, petals: 5, turn: Math.PI / 5, color: '#bb3866' },
  ] },
  3: { centre: .04, layers: [
    { reach: .25, petals: 8, turn: 0, color: '#eba6bf', tip: '#f6d6e1' },
    { reach: .16, petals: 8, turn: Math.PI / 8, color: '#d4608b' },
  ] },
  4: { centre: .065, layers: [
    { reach: .35, petals: 10, turn: 0, color: '#f0bccd', tip: '#f9e3ea' },
    { reach: .26, petals: 10, turn: Math.PI / 10, color: '#e283a6' },
    { reach: .17, petals: 7, turn: .3, color: '#c9467a' },
  ] },
};

/** The angle between two directions, from 0 to π. */
const turnBetween = (a: number, b: number) => Math.abs(((a - b) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);

// Pointed petals: narrow lobes of a rose curve, so neighbouring layers show between them.
const petalReach = (angle: number, layer: Layer, phase: number) =>
  layer.reach * (.3 + .7 * Math.abs(Math.cos(layer.petals * (angle - phase - layer.turn) / 2)) ** 1.6);

type Chooser = (dx: number, dy: number, column: number, row: number) => [color: string, scale: number] | null;

// Dots sit on a staggered grid; `pick` chooses each one's colour and size.
function scatter(pick: Chooser): Dot[] {
  const dots: Dot[] = [];
  for (let row = 0, y = ROW / 2; y < 1; row++, y = ROW / 2 + row * ROW) {
    const first = row % 2 ? PITCH : PITCH / 2;
    for (let column = 0, x = first; x < 1; column++, x = first + column * PITCH) {
      const hit = pick(x - .5, y - .5, column, row);
      if (hit) dots.push({ x: x - .5, y: y - .5, r: PITCH * hit[1], color: hit[0] });
    }
  }
  return dots;
}

export function lilyDots(level: Level, shape: Shape): Lily {
  const radius = PAD_RADIUS[level] ?? 0;
  if (!radius) return { pad: [], bloom: [] };
  const { notch, phase, seed } = shape;

  const pad = scatter((dx, dy, column, row) => {
    const d = Math.hypot(dx, dy);
    if (d > radius) return null;
    const angle = Math.atan2(dy, dx);
    if (turnBetween(angle, notch) < NOTCH && d > PITCH) return null;
    const v = d / radius;
    if (v > .9) return [COLOR.rim, .46];
    // Veins fan out from the stem, starting either side of the notch.
    let vein = Infinity;
    for (let i = 0; i < VEINS; i++) {
      vein = Math.min(vein, turnBetween(angle, notch + NOTCH + .2 + i * ((2 * Math.PI - 2 * NOTCH - .4) / (VEINS - 1))));
    }
    if (v > .14 && vein * d < PITCH * .55) return [COLOR.vein, .3];
    const shade = v + (grain(column, row, seed) - .5) * .1;
    return [shade < .32 ? COLOR.inner : shade < .64 ? COLOR.middle : COLOR.outer, .44];
  });

  const spec = BLOOM[level];
  const bloom = !spec ? [] : scatter((dx, dy) => {
    const d = Math.hypot(dx, dy);
    if (d < spec.centre) return [COLOR.centre, .44];
    if (level === 4 && d < spec.centre + PITCH * 1.4) return [COLOR.stamens, .32];
    const angle = Math.atan2(dy, dx);
    // The innermost layer that reaches this point is the one on top.
    for (let i = spec.layers.length - 1; i >= 0; i--) {
      const layer = spec.layers[i]!;
      const reach = petalReach(angle, layer, phase);
      if (d <= reach) return [layer.tip && d > reach * .78 ? layer.tip : layer.color, .44];
    }
    return null;
  });

  return { pad, bloom };
}
