// What a pond says when its year has no contributions, in place of a key with
// nothing to scale. Shared by the page, the embed, the README image and the
// pictures and videos, so every output says the same.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const monthOf = (since?: string | null) => {
  const match = since?.match(/^(\d{4})-(\d{2})$/);
  const month = match ? MONTHS[Number(match[2]) - 1] : undefined;
  return month ? { month, year: Number(match![1]) } : null;
};

/**
 * `since`: the month of the last contribution before the pond's year, as
 * 'YYYY-MM', when known. `ended`: the year, for a pond of a year that's over,
 * which was simply still.
 */
export function stillLine(since?: string | null, ended?: number) {
  if (ended) return `Still water in ${ended}.`;
  const last = monthOf(since);
  return `Still water${last ? ` since ${last.month} ${last.year}` : ''}.`;
}

/** The same line as HTML, its month linking to that year's pond (`link` gives the address). */
export function stillHtml(since: string | null | undefined, ended: number | undefined, link: (year: number) => string) {
  const last = ended ? null : monthOf(since);
  if (!last) return stillLine(since, ended);
  return `Still water since <a href="${link(last.year).replace(/[&"<>]/g, '')}">${last.month} ${last.year}</a>.`;
}
