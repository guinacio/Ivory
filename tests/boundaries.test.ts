import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Which folders each folder may import from. */
const ALLOWED: Record<string, string[]> = {
  engine: [],
  ai: ['engine'],
  theme: [],
  audio: [],
  storage: ['engine'],
  i18n: ['engine', 'storage'],
  dice3d: ['engine', 'theme'],
};

const sources = (folder: string) =>
  readdirSync(`src/${folder}`)
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => [name, readFileSync(`src/${folder}/${name}`, 'utf8')] as const);

describe('module boundaries', () => {
  it.each(Object.keys(ALLOWED))('%s imports only what it may', (folder) => {
    for (const [name, text] of sources(folder)) {
      for (const [, from] of text.matchAll(/from '([^']+)'/g)) {
        if (from!.startsWith('./')) continue;
        if (folder === 'dice3d' && from === 'three') continue;
        const target = /^\.\.\/([a-z0-9]+)\//.exec(from!)?.[1];
        expect(ALLOWED[folder], `${folder}/${name} imports ${from}`).toContain(target);
      }
    }
  });

  it('the rules and the computer use no clock, page, storage or Math.random', () => {
    for (const folder of ['engine', 'ai']) {
      for (const [name, text] of sources(folder)) {
        expect(text, name).not.toMatch(/Math\.random|Date\b|performance|document|window|localStorage|crypto/);
      }
    }
  });
});
