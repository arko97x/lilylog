// A made-up year for the landing page's pond: frozen in time, and nobody's data.
// It's seeded, so the pond is the same on every visit.
import { seeded, type ContributionDay } from '../core/index.ts';

const FIRST = Date.UTC(2025, 0, 5); // a Sunday
const DAY = 86_400_000;

export function sampleYear(): ContributionDay[] {
  const rand = seeded(2026);
  const days: ContributionDay[] = [];
  for (let week = 0; week < 53; week++) {
    // Quiet weeks, ordinary ones and a few busy stretches, as a real year has.
    const mood = rand();
    const pace = mood < .32 ? 0 : mood < .62 ? 1 : mood < .85 ? 2.4 : 4.5;
    for (let day = 0; day < 7; day++) {
      const count = Math.max(0, Math.round(pace * (rand() * 3 - .7)));
      days.push({ date: new Date(FIRST + (week * 7 + day) * DAY).toISOString().slice(0, 10), count });
    }
  }
  return days;
}
