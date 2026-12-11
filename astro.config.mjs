// Pages are prerendered unless they opt out; the pond routes run as Netlify
// functions and are cached at its CDN, so GitHub is asked rarely.
import { defineConfig } from 'astro/config';
import netlify from '@astrojs/netlify';

export default defineConfig({
  // Netlify sets URL to the site's main address during builds; prerendered
  // pages use it for their canonical and share links.
  site: process.env.URL || 'https://lilylog.netlify.app',
  // The PNG renderer reads these at runtime, so the function must carry them.
  adapter: netlify({ includeFiles: ['./src/render/fonts/IBMPlexMono-Regular.ttf', './src/render/fonts/IBMPlexSans-Regular.ttf'] }),
  trailingSlash: 'never',
  build: { format: 'file' },
  devToolbar: { enabled: false },
});
