import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Writes sw.js with the list of built files, so the game works offline after the first visit. */
function offline(): Plugin {
  return {
    name: 'ivory-offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const files = [...Object.keys(bundle).filter((name) => name !== 'index.html'), ...readdirSync('public')];
      const hash = createHash('sha256');
      for (const name of readdirSync('public')) hash.update(readFileSync(`public/${name}`));
      for (const item of Object.values(bundle)) hash.update(item.type === 'chunk' ? item.code : item.source);
      const source = readFileSync('src/offline/sw.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('[/* files */]', JSON.stringify(['./', ...files.map((name) => `./${name}`)]));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [offline()],
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: { target: 'es2023', chunkSizeWarningLimit: 700 },
  test: { include: ['tests/**/*.test.ts'], pool: 'threads', maxWorkers: 1 },
});
