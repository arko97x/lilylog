// Draws a pond on its own canvas, in any of the media formats, frame by frame
// from the core: the same water, lilies and breeze as the page. A picture is one
// still frame as a PNG; a video records one full sway (nine seconds, so it
// loops), as MP4 where the browser can encode it, WebM otherwise. Nothing leaves
// the device.
import {
  LEGEND_SHAPE, BLOOM_LAG, BLOOM_SWAY, PAD_CLEARANCE, PAD_RADIUS, PAD_SWAY, SWAY_PERIOD,
  breaths, lilyDots, positionOf, swayDelay, waterAt, type Level, type Placement, type SwayFrame,
} from '../core/index.ts';
import { EDGE, mediaLayout, mediaSize, type MediaFormat } from '../render/formats.ts';
import { paintDots } from './paint.ts';
import { drawWater, waterSurface } from './water.ts';

export type Recording = { login: string; caption: string; key: (string | null)[]; still?: string | null; weeks: { level: Level; offScale: boolean; placement: Placement }[] };

const OFF_SCALE_SIZE = 1.16;
const FPS = 30;
/** Signs every picture and video, under the pond. */
const MARK = 'lilylog.arccc.co';
/** The moment of the water in still pictures, as in the server's. */
const STILL_TIME = 120_000;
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

function sprite(dots: ReturnType<typeof lilyDots>['pad'], size: number, scale: number, backing = false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.ceil(size * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  paintDots(ctx, dots, size, size / 2, size / 2, backing);
  return canvas;
}

/** A canvas in the format's size, and a function that draws the pond on it at a moment of its sway. */
function pondCanvas(data: Recording, format: MediaFormat) {
  const { scale, width, height, water, columns, cell, left, top } = mediaLayout(data.weeks.length, format);
  const canvas = document.createElement('canvas');
  ({ width: canvas.width, height: canvas.height } = mediaSize(data.weeks.length, format));
  const ctx = canvas.getContext('2d', { alpha: false })!;

  const lilies = data.weeks.map((week, i) => {
    const p = positionOf(i, columns, week.placement);
    const x = left + p.x * cell, y = top + p.y * cell;
    const size = cell * p.scale * (week.offScale ? OFF_SCALE_SIZE : 1);
    if (!week.level) return { x, y, size, level: 0 as Level };
    const lily = lilyDots(week.level, { notch: week.placement.notch, phase: week.placement.phase, seed: i });
    return {
      x, y, size, level: week.level, amp: week.placement.amp, delay: swayDelay(x / width, week.placement.lag) - SWAY_PERIOD,
      pad: sprite(lily.pad, size, scale), bloom: lily.bloom.length ? sprite(lily.bloom, size, scale, true) : null,
    };
  });
  // The printed scale, as under every pond: a small lily and its weekly range per stage.
  const keyIcons = ([1, 2, 3, 4] as Level[]).map(level => { const lily = lilyDots(level, LEGEND_SHAPE); return sprite([...lily.pad, ...lily.bloom], 14, scale); });
  const open = lilies.filter(l => !l.level).map(({ x, y }) => ({ x, y }));
  const clearings = lilies.filter(l => l.level).map(l => ({ x: l.x, y: l.y, r: PAD_RADIUS[l.level]! * l.size + PAD_CLEARANCE }));
  const surface = waterSurface(width, water, clearings);
  const parted = new Uint8Array(clearings.length).fill(1);

  /** Draws the pond `seconds` into its sway, with the water at `clock`; a still frame leaves the lilies at rest. */
  const frame = (seconds: number, clock: number, still = false) => {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    drawWater(ctx, surface, waterAt(clock, breaths(open, clock)), parted);
    ctx.letterSpacing = '0px';
    for (const l of lilies) {
      if (!l.level || !('pad' in l)) continue;
      const s = still ? { x: 0, y: 0, rotate: 0 } : sway(PAD_SWAY, phaseAt(seconds, l.delay!));
      ctx.save();
      ctx.translate(l.x + s.x * l.amp!, l.y + s.y * l.amp!);
      ctx.rotate(s.rotate * l.amp! * Math.PI / 180);
      ctx.drawImage(l.pad!, -l.size / 2, -l.size / 2, l.size, l.size);
      if (l.bloom) {
        const b = still ? { x: 0, y: 0 } : sway(BLOOM_SWAY, phaseAt(seconds, l.delay! + BLOOM_LAG));
        ctx.drawImage(l.bloom, -l.size / 2 + b.x * l.amp!, -l.size / 2 + b.y * l.amp!, l.size, l.size);
      }
      ctx.restore();
    }
    ctx.textBaseline = 'middle';
    ctx.font = '400 13px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#17201c';
    ctx.fillText(data.caption, EDGE, water + 22);
    // Where the pond came from, at the caption's end; on the key's line if a long caption leaves no room.
    const captionEnd = EDGE + ctx.measureText(data.caption).width;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#5f6b65';
    const markRow = captionEnd + 16 + ctx.measureText(MARK).width <= width - EDGE ? water + 22 : water + 46;
    ctx.fillText(MARK, width - EDGE, markRow);
    ctx.textAlign = 'left';
    ctx.font = '400 11px "IBM Plex Mono", monospace';
    let x = EDGE;
    const row = water + 46;
    // A year with no contributions has nothing to scale: it says so instead.
    if (data.still) {
      ctx.font = '400 11px "IBM Plex Sans", sans-serif';
      ctx.fillStyle = '#47534d';
      ctx.fillText(data.still, EDGE, row);
      return;
    }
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
  return { canvas, frame };
}

// The caption and key's fonts, loaded before drawing: a canvas doesn't wait for them.
const fontsReady = () => Promise.all(['400 13px "IBM Plex Sans"', '400 11px "IBM Plex Mono"'].map(font => document.fonts.load(font))).catch(() => {});

/** A still picture of the pond in `format`, as a PNG: the video's frame, with the lilies at rest. */
export async function pondPicture(data: Recording, format: MediaFormat): Promise<Blob> {
  await fontsReady();
  const { canvas, frame } = pondCanvas(data, format);
  frame(0, STILL_TIME, true);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('No picture')), 'image/png'));
}

/** Records the pond in `format`; `progress` hears from 0 to 1. */
export async function recordPond(data: Recording, format: MediaFormat, progress: (done: number) => void) {
  const type = recordingType();
  if (!type) throw new Error('This browser cannot record video');
  await fontsReady();
  const { canvas, frame } = pondCanvas(data, format);
  const start = Math.random() * 300_000;
  frame(0, start);
  const stream = canvas.captureStream(FPS);
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
  const stopped = new Promise<void>(resolve => { recorder.onstop = () => resolve(); });
  recorder.start(500);
  const began = performance.now();
  await new Promise<void>(resolve => {
    const step = (now: number) => {
      const seconds = Math.min((now - began) / 1000, SWAY_PERIOD);
      frame(seconds, start + seconds * 1000);
      progress(seconds / SWAY_PERIOD);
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
