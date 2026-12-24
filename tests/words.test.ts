import { readFileSync, readdirSync } from 'node:fs';
import { parseAst } from 'vite';
import { describe, expect, it } from 'vitest';

/**
 * Every word a player can see or hear lives in src/i18n, in both languages.
 * This reads the code that draws the screens and says what to them, and fails on
 * any text written there directly, so a new string cannot skip translation.
 */
const FOLDERS = ['src/ui', 'src/app'];
const FILES = ['src/main.tsx'];

/** Attributes that are shown or read out. Any text in them must come from the dictionary. */
const SPOKEN = new Set(['aria-label', 'aria-description', 'aria-roledescription', 'aria-valuetext', 'title', 'alt', 'placeholder', 'label', 'value']);
/** Attributes of page elements that hold code, never words: class names, ids, types and so on. */
const CODE = new Set(['class', 'className', 'style', 'key', 'type', 'name', 'role', 'id', 'for', 'autocomplete', 'lang', 'href', 'src', 'rel', 'inputmode', 'viewBox', 'd', 'fill']);
/** Calls whose text is for the browser, not for people. */
const FOR_THE_BROWSER = new Set(['querySelector', 'querySelectorAll', 'closest', 'matchMedia', 'addEventListener', 'removeEventListener', 'startsWith', 'register', 'getElementById']);
/** Looks like words: a word with a space next to it (" is next."), or a capitalised word ("Rolling"). */
const prose = (text: string) => (/\s/.test(text) && /\p{L}{2,}/u.test(text)) || /^\s*\p{Lu}\p{Ll}{2,}/u.test(text);

type Node = { type: string; start: number; [key: string]: unknown };

function* walk(node: unknown, parents: Node[] = []): Generator<[Node, Node[]]> {
  if (Array.isArray(node)) {
    for (const item of node) yield* walk(item, parents);
    return;
  }
  if (typeof node !== 'object' || node === null || typeof (node as Node).type !== 'string') return;
  const current = node as Node;
  yield [current, parents];
  for (const [key, value] of Object.entries(current)) {
    if (key !== 'type' && typeof value === 'object') yield* walk(value, [...parents, current]);
  }
}

const calleeName = (call: Node): string | undefined => {
  const callee = call.callee as Node;
  if (callee.type === 'Identifier') return callee.name as string;
  if (callee.type === 'MemberExpression') return ((callee.property as Node).name as string) ?? undefined;
  return undefined;
};

/** Text written in this source that a player would see or hear. */
export function hardCodedText(source: string, lang: 'ts' | 'tsx'): string[] {
  const found: string[] = [];
  for (const [node, parents] of walk(parseAst(source, { lang }))) {
    const attribute = parents.findLast((p) => p.type === 'JSXAttribute');
    const attributeName = attribute && ((attribute.name as Node).name as string);
    if (node.type === 'JSXText') {
      const text = (node.value as string).trim();
      if (/\p{L}/u.test(text)) found.push(text);
      continue;
    }
    const text =
      node.type === 'Literal' && typeof node.value === 'string'
        ? (node.value as string)
        : node.type === 'TemplateElement'
          ? ((node.value as { cooked: string }).cooked ?? '')
          : null;
    if (text === null || !/\p{L}/u.test(text)) continue;
    if (attribute) {
      const element = parents.findLast((p) => p.type === 'JSXOpeningElement')!;
      const tag = (element.name as Node).name as string | undefined;
      const component = typeof tag === 'string' && /^[A-Z]/.test(tag);
      // Text in a spoken attribute is always the dictionary's job.
      if (SPOKEN.has(attributeName!)) {
        found.push(text);
        continue;
      }
      // Class names, ids and the like are code; a component's props and event handlers are checked like any code.
      if (!component && (CODE.has(attributeName!) || attributeName!.startsWith('data-'))) continue;
    }
    const parent = parents.at(-1)!;
    // The module named by an import or export.
    if (/^(Import|Export)/.test(parent.type)) continue;
    const skipped = parents.some(
      (p) =>
        p.type === 'TSLiteralType' ||
        (p.type === 'NewExpression' && ((p.callee as Node).name as string)?.endsWith('Error')) ||
        (p.type === 'BinaryExpression' && /^[!=]==?$/.test(p.operator as string)) ||
        (p.type === 'CallExpression' && FOR_THE_BROWSER.has(calleeName(p) ?? '')),
    );
    if (!skipped && prose(text)) found.push(text);
  }
  return found;
}

const sources = () => [
  ...FOLDERS.flatMap((folder) =>
    readdirSync(folder, { recursive: true, encoding: 'utf8' })
      .filter((name) => /\.tsx?$/.test(name))
      .map((name) => `${folder}/${name}`),
  ),
  ...FILES,
];

describe('words in the code', () => {
  it('finds text written straight into a component', () => {
    const sample = `
      export function Bad({ n, key }: { n: number; key: string }) {
        const label = n === 1 ? 'Roll 1 die' : 'Rolling';
        const ok = document.querySelector('dialog[open]') && key === 'ArrowDown' ? 'x' : '';
        el.setAttribute('aria-label', 'Roll dice');
        return (
          <div class="row live" aria-label="Dice" title={\`\${n} dice left\`}>
            Hello {label}
            <span>{ok}</span>
            <Choice legend="New game" name="mode" options={[{ id: 'solo', name: 'Solo' }]} />
            <button type="button" onClick={() => alert('Game saved')} />
          </div>
        );
      }`;
    expect(hardCodedText(sample, 'tsx')).toEqual([
      'Roll 1 die', 'Rolling', 'Roll dice', 'Dice', ' dice left', 'Hello', 'New game', 'Solo', 'Game saved',
    ]);
  });

  it.each(sources())('%s takes every word from the dictionary', (file) => {
    const found = hardCodedText(readFileSync(file, 'utf8'), file.endsWith('.tsx') ? 'tsx' : 'ts');
    expect(found, `Move these to src/i18n (en.ts and pt-BR.ts): ${JSON.stringify(found)}`).toEqual([]);
  });

  it('the old home of the names is gone', () => {
    expect(readdirSync('src/app')).not.toContain('words.ts');
  });
});
