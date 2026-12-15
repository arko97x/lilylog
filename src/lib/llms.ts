// /llms.txt: Lilylog explained for language models and coding assistants, in the
// llms.txt format (https://llmstxt.org). The snippets come from lib/snippets.ts,
// the same code that writes them on pond pages.
import { embedSnippet, readmeSnippet } from './snippets.ts';

const NAME = '<username>';

export function llmsText(origin: string) {
  return `# Lilylog

> Lilylog turns a GitHub profile's last year of contributions into an animated lily pond, a "pondtribution graph": one lily per week, from open water to full bloom. It's free, needs no account, and works for any public GitHub profile that belongs to a person (organisations have no contribution calendar).

Every address below takes a GitHub username in place of \`${NAME}\`. An unknown user or an organisation gets a 404.

## Reading a pond

- One lily per week, read like a page: the oldest week at the top left, this week at the bottom right. 52 whole weeks, Sunday to Saturday, plus this week so far.
- A lily grows with its week's share of that person's busiest week, in four equal steps: open water (no contributions), pad (up to a quarter), bud (up to half), opening flower (up to three quarters), full bloom (more).
- The scale is the person's own, printed under every pond, so any lily reads back as a number. To compare people, compare the totals.
- With at least eight active weeks, the scale stops at Tukey's outlier fence on the logarithm of weekly counts. Weeks past it bloom, drawn a little larger, and the key's last step reads "or more".
- Counts are exactly what GitHub counts on the profile, dated as GitHub dates them. Private contributions appear only if the profile shows them, and only as numbers.
- Any finished year from 2008 has a pond too, covering 1 January to 31 December as the profile shows it when that year is chosen. Each year is scaled to its own busiest week. This year's address leads to the last year's pond until the year is over.
- A pond page or embed shows the last pond made, then checks for newer counts and again every 15 minutes while open. The README image and picture are remade about once an hour; a year that's over, about once a week. GitHub can take up to a day to count some contributions.

## Putting a pond somewhere

README image (Markdown), for a GitHub profile or any Markdown that shows images. The lilies sway:

\`\`\`md
${readmeSnippet(origin, NAME)}
\`\`\`

Embed (HTML), a web component for any website. It fills the width it's given and takes the page's font and text colour. Visitors can choose another year in its caption without leaving the page; add \`year="2024"\` to start on that year. Load the script once, however many ponds a page shows:

\`\`\`html
${embedSnippet(origin, NAME)}
\`\`\`

- React and Next.js render \`<lily-log user="${NAME}">\` as it is. In Next.js, load the script with \`next/script\`. With TypeScript, declare the element once: \`declare module 'react' { namespace JSX { interface IntrinsicElements { 'lily-log': { user: string; year?: string } } } }\`.
- Vue: mark it as a custom element, with \`isCustomElement: tag => tag === 'lily-log'\` in the compiler options.
- Angular: add \`CUSTOM_ELEMENTS_SCHEMA\` to the component's schemas.
- Plain HTML, Astro, Svelte, Hugo, Jekyll, Eleventy and WordPress Custom HTML blocks need nothing more.
- Places that don't run scripts (Notion, Medium, GitHub itself) can use the README image or a link instead.

## Addresses

- [Pond page](${origin}/${NAME}): the pond, its scale, and every way to take it with you, including pictures and videos sized for X, LinkedIn, Instagram, stories and square feeds, made in the visitor's browser.
- [README image](${origin}/${NAME}.svg): the pond as an SVG whose lilies sway.
- [Still picture](${origin}/${NAME}.png): the pond and its key as a PNG, 1,792 pixels wide. Add \`?download\` to download it.
- [A year's pond](${origin}/${NAME}/<year>): that calendar year's pond page. \`/${NAME}/<year>.svg\`, \`.png\` and \`.json\` work as they do for the last year.
- [Embed script](${origin}/embed.js): defines \`<lily-log>\`.

## More

- [How it works](${origin}/how-it-works): the full rules, in prose.
- [About](${origin}/about): who makes Lilylog, and credits.
- [Source code](https://github.com/arko97x/lilylog): MIT licensed.
`;
}
