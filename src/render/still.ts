// What a pond says when its year has no contributions, in place of a key with
// nothing to scale. Shared by the page, the embed, the README image and the
// pictures and videos, so every output says the same.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** `since`: the month of the last contribution before the pond's year, as 'YYYY-MM', when known. */
export function stillLine(since?: string | null) {
  const match = since?.match(/^(\d{4})-(\d{2})$/);
  const month = match ? MONTHS[Number(match[2]) - 1] : undefined;
  return `Still water${month ? ` since ${month} ${match![1]}` : ''}.`;
}
