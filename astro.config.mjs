// Pages are prerendered unless they opt out; the pond routes run on Vercel and
// are cached at its CDN, so GitHub is asked rarely.
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

export default defineConfig({
  adapter: vercel({ includeFiles: ['./src/render/fonts/IBMPlexMono-Regular.ttf', './src/render/fonts/IBMPlexSans-Regular.ttf'] }),
  trailingSlash: 'never',
  build: { format: 'file' },
  devToolbar: { enabled: false },
});
