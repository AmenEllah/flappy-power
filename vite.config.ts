/// <reference types="vitest/config" />
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vitest/config';

/** Drops the redirect that only the unbuilt source needs. */
const stripSourceOnly: Plugin = {
  name: 'strip-source-only',
  apply: 'build',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace(/\s*<!--source-only-->[\s\S]*?<!--\/source-only-->/, '') },
};

/** The one-file version has no other files to point at. */
const dropLinks: Plugin = {
  name: 'drop-links',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace(/\s*<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, '') },
};

/** Writes the service worker with the exact list of files in this build. */
const offline: Plugin = {
  name: 'offline',
  apply: 'build',
  generateBundle: {
    order: 'post',
    handler(_, bundle) {
      const files = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', ...Object.keys(bundle).filter((f) => f.startsWith('assets/')).map((f) => `./${f}`)];
      const html = bundle['index.html'];
      const version = createHash('sha256').update(files.join()).update(html && 'source' in html ? html.source : '').digest('hex').slice(0, 10);
      this.emitFile({
        type: 'asset',
        fileName: 'service-worker.js',
        source: readFileSync('src/service-worker.js', 'utf8').replace('__FILES__))', `${JSON.stringify(files)}))`).replace('${__VERSION__}', version).replace(/^\/\*.*\*\/\n/, ''),
      });
    },
  },
};

export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    base: './',
    publicDir: single ? false : 'public',
    plugins: single ? [stripSourceOnly, dropLinks, viteSingleFile()] : [stripSourceOnly, offline],
    build: { outDir: single ? 'dist-single' : 'dist', target: 'es2022', chunkSizeWarningLimit: 900 },
    test: { include: ['tests/**/*.test.ts'] },
  };
});
