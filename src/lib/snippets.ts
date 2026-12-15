// What a pond page hands out to paste elsewhere, and what llms.txt teaches. One
// source, so the two can't drift apart.
import { pondPath } from './years.ts';

/** Markdown for a GitHub README: the pond's image, linking to its page. */
export const readmeSnippet = (origin: string, name: string, year?: number) =>
  `[![${name}’s ${year ? `${year} ` : ''}pondtribution graph](${origin}/${pondPath(name, year)}.svg)](${origin}/${pondPath(name, year)})`;

/** HTML for any website: the embed script and its element. */
export const embedSnippet = (origin: string, name: string, year?: number) =>
  `<script src="${origin}/embed.js" defer></script>\n<lily-log user="${name}"${year ? ` year="${year}"` : ''}></lily-log>`;

/**
 * The site's address for links and snippets: its primary domain (`site` in
 * astro.config.mjs), however a page was reached; in development, the dev server's.
 */
export const siteOrigin = (site: URL | undefined, url: URL) => (import.meta.env?.DEV || !site ? url.origin : site.origin);
