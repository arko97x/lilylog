// What people paste: "octocat", "@octocat", "github.com/octocat", a full profile
// URL, or a link to one of their repositories. GitHub usernames are letters,
// digits and single hyphens, up to 39 characters, never starting or ending
// with a hyphen.
const NAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

/** The GitHub username in what was typed, or null when there isn't a valid one. */
export function usernameFrom(input: string): string | null {
  const path = input.trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^(?:www\.)?github\.com\//i, '')
    .replace(/^@/, '');
  const name = path.split(/[/?#\s]/)[0] ?? '';
  return NAME.test(name) ? name : null;
}
