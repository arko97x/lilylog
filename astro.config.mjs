// Pages are prerendered unless they opt out; the pond routes run as Netlify
// functions and are cached at its CDN, so GitHub is asked rarely.
import { defineConfig } from 'astro/config';
import netlify from '@astrojs/netlify';

export default defineConfig({
  // Netlify sets URL to the site's primary domain during builds. Every page
  // uses it for its canonical and share links, and pond pages for the snippets
  // they hand out, whichever address a visitor came in by.
  site: process.env.URL || 'https://lilylog.arccc.co',
  // The PNG renderer reads these at runtime, so the function must carry them.
  adapter: netlify({ includeFiles: ['./src/render/fonts/IBMPlexMono-Regular.ttf', './src/render/fonts/IBMPlexSans-Regular.ttf'] }),
  trailingSlash: 'never',
  build: { format: 'file' },
  devToolbar: { enabled: false },
});
