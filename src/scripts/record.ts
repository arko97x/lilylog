// Records one full sway of a pond (nine seconds, so it loops) on its own canvas,
// frame by frame from the core: the same water, lilies and breeze as the page.
// MP4 where the browser can encode it, WebM otherwise. Nothing leaves the device.
import {
  LEGEND_SHAPE, BLOOM_LAG, BLOOM_SWAY, PAD_CLEARANCE, PAD_RADIUS, PAD_SWAY, SWAY_PERIOD, WATER, WATER_COLORS, WATER_GLYPHS, WATER_GLYPH_SIZE,
  WATER_SPACING, breaths, glyphIndex, lilyDots, positionOf, rowsFor, swayDelay, waterAt, type Level, type Placement, type SwayFrame,
} from '../core/index.ts';
import { paintDots } from './paint.ts';

export type Recording = { login: string; caption: string; key: (string | null)[]; weeks: { level: Level; offScale: boolean; placement: Placement }[] };

const OFF_SCALE_SIZE = 1.16;
const WIDTH = 540, SCALE = 2, EDGE = 14, FOOT = 64, FPS = 30;
const TYPES = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];

export const recordingType = () => typeof MediaRecorder === 'undefined' ? null : TYPES.find(type => MediaRecorder.isTypeSupported(type)) ?? null;

// CSS's ease-in-out between keyframes, so the video sways exactly as the page does.
function easeInOut(t: number) {
  let lo = 0, hi = 1, s = t;
  for (let i = 0; i < 14; i++) { s = (lo + hi) / 2; const x = 3 * .42 * s * (1 - s) ** 2 + 3 * .58 * s * s * (1 - s) + s ** 3; if (x < t) lo = s; else hi = s; }
  return 3 * s * s * (1 - s) + s ** 3;
}
function sway(frames: readonly SwayFrame[], phase: number) {
  let i = 0;
  while (i < frames.length - 2 && phase > frames[i + 1]!.at) i++;
  const a = frames[i]!, b = frames[i + 1]!;
  const k = easeInOut((phase - a.at) / (b.at - a.at));
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, rotate: a.rotate + (b.rotate - a.rotate) * k };
}
const phaseAt = (seconds: number, delay: number) => ((((seconds - delay) % SWAY_PERIOD) + SWAY_PERIOD) % SWAY_PERIOD) / SWAY_PERIOD;

function sprite(dots: ReturnType<typeof lilyDots>['pad'], size: number, backing = false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.ceil(size * SCALE);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(SCALE, SCALE);
  paintDots(ctx, dots, size, size / 2, size / 2, backing);
  return canvas;
}

/** Records the pond; `progress` hears from 0 to 1. */
export async function recordPond(data: Recording, progress: (done: number) => void) {
  const type = recordingType();
  if (!type) throw new Error('This browser cannot record video');
  await document.fonts.ready;
  const columns = 9;
  const cell = (WIDTH - 2 * EDGE) / columns;
  const pondHeight = rowsFor(data.weeks.length, columns) * cell + 2 * EDGE;
  const height = Math.round(pondHeight + FOOT);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * SCALE;
  canvas.height = height * SCALE;
  const ctx = canvas.getContext('2d', { alpha: false })!;

  const lilies = data.weeks.map((week, i) => {
    const p = positionOf(i, columns, week.placement);
    const x = EDGE + p.x * cell, y = EDGE + p.y * cell;
    const size = cell * p.scale * (week.offScale ? OFF_SCALE_SIZE : 1);
    if (!week.level) return { x, y, size, level: 0 as Level };
    const lily = lilyDots(week.level, { notch: week.placement.notch, phase: week.placement.phase, seed: i });
    return {
      x, y, size, level: week.level, amp: week.placement.amp, delay: swayDelay(x / WIDTH, week.placement.lag) - SWAY_PERIOD,
      pad: sprite(lily.pad, size), bloom: lily.bloom.length ? sprite(lily.bloom, size, true) : null,
    };
  });
  // The printed scale, as under every pond: a small lily and its weekly range per stage.
  const keyIcons = ([1, 2, 3, 4] as Level[]).map(level => { const lily = lilyDots(level, LEGEND_SHAPE); const icon = sprite([...lily.pad, ...lily.bloom], 14); return icon; });
  const open = lilies.filter(l => !l.level).map(({ x, y }) => ({ x, y }));
  const clear = lilies.filter(l => l.level).map(l => ({ x: l.x, y: l.y, r: PAD_RADIUS[l.level]! * l.size + PAD_CLEARANCE }));
  const start = Math.random() * 300_000;

  const frame = (seconds: number) => {
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, WIDTH, height);
    ctx.fillStyle = WATER;
    ctx.fillRect(0, 0, WIDTH, pondHeight);
    const clock = start + seconds * 1000;
    const field = waterAt(clock, breaths(open, clock));
    ctx.font = `${WATER_GLYPH_SIZE}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let y = WATER_SPACING.y / 2; y < pondHeight; y += WATER_SPACING.y) {
      for (let x = WATER_SPACING.x / 2; x < WIDTH; x += WATER_SPACING.x) {
        if (clear.some(c => Math.abs(x - c.x) < c.r && Math.abs(y - c.y) < c.r && Math.hypot(x - c.x, y - c.y) < c.r)) continue;
        const g = glyphIndex(field(x, y));
        if (!g) continue;
        ctx.fillStyle = WATER_COLORS[g]!;
        ctx.fillText(WATER_GLYPHS[g]!, x, y);
      }
    }
    for (const l of lilies) {
      if (!l.level || !('pad' in l)) continue;
      const s = sway(PAD_SWAY, phaseAt(seconds, l.delay!));
      ctx.save();
      ctx.translate(l.x + s.x * l.amp!, l.y + s.y * l.amp!);
      ctx.rotate(s.rotate * l.amp! * Math.PI / 180);
      ctx.drawImage(l.pad!, -l.size / 2, -l.size / 2, l.size, l.size);
      if (l.bloom) {
        const b = sway(BLOOM_SWAY, phaseAt(seconds, l.delay! + BLOOM_LAG));
        ctx.drawImage(l.bloom, -l.size / 2 + b.x * l.amp!, -l.size / 2 + b.y * l.amp!, l.size, l.size);
      }
      ctx.restore();
    }
    ctx.font = '400 13px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#17201c';
    ctx.fillText(data.caption, EDGE, pondHeight + 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#5f6b65';
    ctx.fillText('lilylog', WIDTH - EDGE, pondHeight + 22);
    ctx.textAlign = 'left';
    ctx.font = '400 11px "IBM Plex Mono", monospace';
    let x = EDGE;
    const row = pondHeight + 46;
    data.key.forEach((range, i) => {
      ctx.drawImage(keyIcons[i]!, x, row - 7, 14, 14);
      x += 19;
      ctx.fillStyle = range ? '#47534d' : '#8a958f';
      const text = range ?? '–';
      ctx.fillText(text, x, row);
      x += ctx.measureText(text).width + 14;
    });
    ctx.font = '400 11px "IBM Plex Sans", sans-serif';
    ctx.fillStyle = '#5f6b65';
    ctx.fillText('/week', x - 13, row); // straight after the top range, as on the page
  };

  frame(0);
  const stream = canvas.captureStream(FPS);
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
  const stopped = new Promise<void>(resolve => { recorder.onstop = () => resolve(); });
  recorder.start(500);
  const began = performance.now();
  await new Promise<void>(resolve => {
    const step = (now: number) => {
      const seconds = (now - began) / 1000;
      frame(Math.min(seconds, SWAY_PERIOD));
      progress(Math.min(1, seconds / SWAY_PERIOD));
      if (seconds >= SWAY_PERIOD) { resolve(); return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  recorder.stop();
  await stopped;
  stream.getTracks().forEach(track => track.stop());
  const base = type.split(';')[0]!;
  return { blob: new Blob(chunks, { type: base }), extension: base === 'video/mp4' ? 'mp4' : 'webm' };
}
