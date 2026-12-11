import type { APIRoute } from 'astro';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';

// The <lily-log> embed as one classic script, bundled from src/embed/lily-log.ts
// when the site builds, so it is a plain static file with a fixed address.
// Classic rather than a module, so a cross-origin <script src> needs no CORS.
export const prerender = true;

export const GET: APIRoute = async () => {
  // Builds run from the project root; this file's own URL points into the build output.
  const root = process.cwd();
  const css = await readFile(resolve(root, 'src/styles/pond.css'), 'utf8');
  const result = await build({
    entryPoints: [resolve(root, 'src/embed/lily-log.ts')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'es2022',
    write: false,
    legalComments: 'none',
    define: { __POND_CSS__: JSON.stringify(css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ')) },
    banner: { js: '/* Lilylog embed · MIT · https://github.com/arko97x/lilylog */' },
  });
  return new Response(result.outputFiles[0]!.text, { headers: { 'content-type': 'text/javascript; charset=utf-8' } });
};
