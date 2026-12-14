# Lilylog

Your GitHub contribution graph, grown into a lily pond.

Lilylog turns a GitHub profile's last year of contributions into an animated lily pond: a *pondtribution graph*. Each week is a lily. Quiet weeks are open water; busier weeks grow from a pad to a full bloom.

**[lilylog.arccc.co](https://lilylog.arccc.co)** · any public profile is at `lilylog.arccc.co/<username>`

[![A pondtribution graph: a lily pond with one lily for each week of a year, from open water to full bloom](https://lilylog.arccc.co/og.png)](https://lilylog.arccc.co)

## Reading a pond

The pond reads like a page: the oldest week at the top left, this week at the bottom right. It covers 52 whole weeks, Sunday to Saturday, plus this week so far.

A lily grows with its week's share of your busiest week, in four equal steps:

| Stage | Week's contributions |
| --- | --- |
| Open water | none |
| Pad | up to a quarter of your busiest week |
| Bud | up to half |
| Opening flower | up to three quarters |
| Full bloom | more |

Every pond prints its scale underneath, so any lily reads back as a number. The scale is yours alone: a pond compares your weeks with each other, and the total under it is the number to compare between people.

One huge week, like importing an old project, would shrink every other week to a pad. So when a year has at least eight active weeks, the scale stops at Tukey's outlier fence on the logarithm of weekly counts. Weeks past it bloom, drawn a little larger than their cell, and the key's last step reads "or more".

Lilylog counts exactly what GitHub counts on your profile, dated the way GitHub dates it. Private contributions show only if your profile shows them, and then only as numbers. The full rules are on the site's [How it works](https://lilylog.arccc.co/how-it-works) page.

## Taking it with you

Every pond page has three tabs:

- **README image.** An SVG whose lilies sway, for a GitHub profile:

  ```md
  [![<username>’s pondtribution graph](https://lilylog.arccc.co/<username>.svg)](https://lilylog.arccc.co/<username>)
  ```

- **Embed.** A web component for any website. It fills the width it's given and takes the page's font and text colour:

  ```html
  <script src="https://lilylog.arccc.co/embed.js" defer></script>
  <lily-log user="<username>"></lily-log>
  ```

  It works in plain HTML and anything that outputs it. Vue, Angular, and React with TypeScript need a line of setup, listed on [How it works](https://lilylog.arccc.co/how-it-works#embed).

- **Media.** A still picture (PNG) or a nine-second video that loops (MP4, or WebM where a browser can't make MP4). Each comes in the pond's own shape or sized for X, LinkedIn, Instagram, stories and square feeds. Both are made in the browser; nothing is uploaded.

For coding assistants, [lilylog.arccc.co/llms.txt](https://lilylog.arccc.co/llms.txt) explains all of this in one file.

## How it works

One dependency-free TypeScript core (`src/core`) turns a contribution calendar into a pond: the weeks, their growth stages, where each lily sits, the water, and every lily as a list of dots. Each output is a thin renderer over that core, so the lily on the page, in the embed, in the README image and in a video is the same lily.

A week's place in the pond comes from its position and a fixed seed, never from its count, so a pond looks the same on every visit; only the growth changes as the year moves on.

The data is each profile's own contribution calendar, the one anyone can see, used only when its days add up to the total it states. GitHub's GraphQL API checks that the name belongs to a person rather than an organisation, supplies the display name, and is the fallback. There are no accounts and no database: Netlify's CDN caches each pond for about an hour and serves the last one while a new one is made. Visits and button clicks are counted with a self-hosted, cookieless [Umami](https://umami.is), and only on the live site.

| Folder | What's in it |
| --- | --- |
| `src/core` | The pond itself: weeks, levels, placement, water, lilies. No dependencies. |
| `src/render` | The README SVG, PNGs (through resvg), the shared pond markup, and the media sizes. |
| `src/scripts` | The browser side: water, lilies, tabs, pictures and video recording. |
| `src/embed` | The `<lily-log>` web component, bundled into `/embed.js` when the site builds. |
| `src/pages` | The site, and the endpoints for each pond's page, SVG, PNG and data. |
| `src/lib` | Looking up a profile on GitHub, and caching. |

The site is built with [Astro](https://astro.build) and hosted on [Netlify](https://www.netlify.com). Its runtime dependencies are `astro`, `@astrojs/netlify` and `@resvg/resvg-js`.

## Running it locally

You need Node 22.18 or later.

```sh
npm install
npm run dev
```

Ponds work without a GitHub token, from the public calendars alone. To check names and display names as the live site does, copy `.env.example` to `.env.local` and add a fine-grained token with read-only access to public repositories and no other permissions.

```sh
npm test         # the core's determinism, levels and output snapshots
npm run check    # types
npm run build    # the production site
```

The project's rules for contributors, including how to keep secrets and personal details out of this public repository, are in [AGENTS.md](AGENTS.md). Enable its pre-commit hook once per clone (it needs [gitleaks](https://github.com/gitleaks/gitleaks)):

```sh
git config core.hooksPath .githooks
```

## Credits

The water began as an [ASCII water study](https://www.arccc.co/work/#ascii-water). Type is Redaction 50 by the Redaction Project Authors, IBM Plex Sans and Mono by IBM, and Geist Pixel by the Geist Project Authors, all under the SIL Open Font License.

Lilylog isn't affiliated with or endorsed by GitHub.

Made by [Arko](https://www.arccc.co), assisted by Claude Code and OpenAI Codex. If you'd like to support it, you can [buy him a coffee](https://buymeacoffee.com/arccc_co).

## License

[MIT](LICENSE)
