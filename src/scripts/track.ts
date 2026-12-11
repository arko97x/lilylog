// Counts a click or choice as an Umami event, when analytics are running (see
// layouts/Base.astro). Buttons with a fixed name use data-umami-event instead.
type Umami = { track: (event: string, data?: Record<string, string>) => void };

export function track(event: string, data?: Record<string, string>) {
  try { (window as unknown as { umami?: Umami }).umami?.track(event, data); } catch { /* analytics never get in the way */ }
}
