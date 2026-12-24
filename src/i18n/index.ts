import { MAX_PLAYERS, type Player } from '../engine/index.ts';
import { LANGUAGES, type Language } from '../storage/index.ts';
import type { Dictionary, Translation } from './dictionary.ts';
import { en } from './en.ts';
import { createFormat, type Format } from './format.ts';
import { ptBR } from './pt-BR.ts';

export type { Dictionary, Entry, MenuMode, NotedCategory } from './dictionary.ts';
export { createFormat, type Format, type Forms } from './format.ts';
export { LANGUAGES, type Language };

/** The words of one language, with its number rules. */
export type Words = Dictionary & { readonly language: Language; readonly format: Format };

const TRANSLATIONS: Readonly<Record<Language, Translation>> = { en, 'pt-BR': ptBR };
const made = new Map<Language, Words>();

export function wordsFor(language: Language): Words {
  let words = made.get(language);
  if (!words) {
    const format = createFormat(language);
    words = { ...TRANSLATIONS[language](format), language, format };
    made.set(language, words);
  }
  return words;
}

/**
 * The language of a first visit: Portuguese if the browser lists any kind of it
 * (pt, pt-BR, pt-PT), otherwise English. The player can switch at any time.
 */
export const detectLanguage = (preferred: readonly string[]): Language =>
  preferred.some((tag) => /^pt(?:$|[-_])/i.test(tag)) ? 'pt-BR' : 'en';

/**
 * A name as shown: a default name such as "Player 2" or "Jogador 2", kept in a saved game
 * or a high score, is said in the language shown. A typed name stays as it was.
 */
export function shownName(words: Words, name: string): string {
  for (const language of LANGUAGES) {
    for (let place = 1; place <= MAX_PLAYERS; place++) {
      if (name === wordsFor(language).player(place)) return words.player(place);
    }
  }
  return name;
}

/** The computer is named in the language shown, whatever was saved with the game. */
export const playerName = (words: Words, player: Player): string =>
  player.kind === 'computer' ? words.computer : shownName(words, player.name);
