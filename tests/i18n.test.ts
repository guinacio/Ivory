import { signal } from '@preact/signals';
import { describe, expect, it, vi } from 'vitest';
import { createController } from '../src/app/controller.ts';
import type { Sounds } from '../src/audio/sounds.ts';
import { LANGUAGES, detectLanguage, playerName, shownName, wordsFor, type Language, type Words } from '../src/i18n/index.ts';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '../src/storage/index.ts';
import { HUMAN, SEED, memoryStore } from './helpers.ts';

const en = wordsFor('en');
const pt = wordsFor('pt-BR');

/** Arguments that every function in the dictionaries accepts. */
const SAMPLES: Record<string, unknown[]> = {
  player: [2],
  points: [5],
  round: [3, 13],
  resumeDetail: [8, 13, ['Ana', 'Léo']],
  turnOf: ['Ana'],
  roundAndTurn: [3, 13, 'x'],
  roll: [5],
  rollsLeft: [2, 4],
  die: [1, true, 'x'],
  take: ['x'],
  best: [245],
  rolled: ['Ana', ['x', 'y'], 2],
  scored: ['Ana', 25, 'x'],
  next: ['Ana'],
  solo: [245],
  tie: [200],
  computerWins: [12],
  youWin: [12],
  playerWins: ['Ana', 12],
  clear: [3],
  placeValue: [1],
  dateValue: ['2026-12-01T10:00'],
};

/** Every text in a dictionary, by its path; functions are called with the samples above. */
function leaves(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value === 'function') {
    const key = path.split('.').at(-1)!;
    const args = SAMPLES[key];
    if (!args) throw new Error(`No sample arguments for ${path}`);
    return leaves((value as (...a: unknown[]) => unknown)(...args), `${path}()`);
  }
  if (Array.isArray(value)) return value.flatMap((item, i) => leaves(item, `${path}[${i}]`));
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value).flatMap(([key, item]) => leaves(item, path ? `${path}.${key}` : key));
  }
  return [];
}

const textOf = (words: Words) => {
  const { language: _language, format: _format, ...dictionary } = words;
  return leaves(dictionary);
};

/** Words that are the same in both languages on purpose. */
const SAME_IN_BOTH = new Set([
  'brand',
  'categories.fullHouse',
  'categories.ivory',
  'categories.chance',
  'tools.menu',
  'gameMenu.title',
  'settings.volume',
  'rules.categories[3].term',
  'rules.categories[6].term',
  'rules.categories[7].term',
  'rules.keys[3].term',
  'rules.keys[4].term',
  'game.rollsLeft()[1]',
  'game.roundAndTurn()[1]',
]);

describe('the dictionaries', () => {
  it('have the same words, and none of them is empty', () => {
    const paths = (words: Words) => textOf(words).map(([path]) => path);
    expect(paths(pt)).toEqual(paths(en));
    for (const words of [en, pt]) {
      for (const [path, text] of textOf(words)) {
        if (path === 'game.rollsLeft()[1]') continue;
        expect(text.trim(), path).not.toBe('');
        expect(text, path).not.toMatch(/undefined|null|NaN|#/);
      }
    }
  });

  it('are both written: Portuguese differs from English except for names kept on purpose', () => {
    const english = new Map(textOf(en));
    const same = textOf(pt)
      .filter(([path, text]) => english.get(path) === text)
      .map(([path]) => path);
    expect(same.filter((path) => !SAME_IN_BOTH.has(path))).toEqual([]);
  });

  it('name each language in itself', () => {
    expect(LANGUAGES.map((language) => wordsFor(language).name)).toEqual(['English', 'Português']);
  });
});

describe('numbers in words', () => {
  it('count points by each language’s plural rules', () => {
    expect([0, 1, 2, 340].map(en.points)).toEqual(['0 points', '1 point', '2 points', '340 points']);
    expect([0, 1, 2, 340].map(pt.points)).toEqual(['0 pontos', '1 ponto', '2 pontos', '340 pontos']);
    expect(pt.points(1_000_000)).toBe('1.000.000 de pontos');
    expect(en.points(1_000_000)).toBe('1,000,000 points');
  });

  it('count rolls, dice and scores', () => {
    expect([0, 1, 3].map((left) => en.game.rollsLeft(left, 4))).toEqual([
      ['No rolls left', ''],
      ['1 roll left', ' of 4'],
      ['3 rolls left', ' of 4'],
    ]);
    expect([0, 1, 3].map((left) => pt.game.rollsLeft(left, 4))).toEqual([
      ['Acabaram os lances', ''],
      ['Resta 1', ' de 4 lances'],
      ['Restam 3', ' de 4 lances'],
    ]);
    expect([1, 5].map(en.game.roll)).toEqual(['Roll 1 die', 'Roll 5 dice']);
    expect([1, 5].map(pt.game.roll)).toEqual(['Lançar 1 dado', 'Lançar 5 dados']);
    expect([1, 2].map(en.scores.clear)).toEqual(['Clear 1 score', 'Clear 2 scores']);
    expect([1, 2].map(pt.scores.clear)).toEqual(['Apagar 1 pontuação', 'Apagar 2 pontuações']);
  });

  it('say what was rolled as a list', () => {
    expect(en.news.rolled('Ana', ['one', 'two', 'five'], 0)).toBe('Ana rolled one, two, and five. No rolls left.');
    expect(en.news.rolled('Ana', ['six'], 1)).toBe('Ana rolled six. 1 roll left.');
    expect(pt.news.rolled('Ana', ['um', 'dois', 'cinco'], 2)).toBe('Ana tirou um, dois e cinco. Restam 2 lances.');
    expect(pt.news.rolled('Ana', ['seis'], 1)).toBe('Ana tirou seis. Resta 1 lance.');
    expect(pt.news.rolled('Ana', ['seis'], 0)).toBe('Ana tirou seis. Não restam lances.');
    expect(pt.menu.resumeDetail(8, 13, ['Ana', 'Léo', 'Bia'])).toBe('Rodada 8 de 13, Ana, Léo e Bia');
  });

  it('write places, numbers and dates the local way', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map(en.scores.placeValue)).toEqual(
      ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd'],
    );
    expect([1, 2, 10].map(pt.scores.placeValue)).toEqual(['1º', '2º', '10º']);
    expect([en.format.number(1234), pt.format.number(1234)]).toEqual(['1,234', '1.234']);
    expect(en.scores.dateValue('2026-12-01T10:00')).toBe('Dec 1, 2026');
    expect(pt.scores.dateValue('2026-12-01T10:00')).toBe('01/12/2026');
  });
});

describe('names', () => {
  it('say a default name and the computer in the language shown, and keep typed names', () => {
    expect([shownName(en, 'Jogador 2'), shownName(pt, 'Player 3'), shownName(pt, 'Jogador 4')]).toEqual([
      'Player 2',
      'Jogador 3',
      'Jogador 4',
    ]);
    expect([shownName(pt, 'Ana'), shownName(pt, 'Player 9'), shownName(en, 'Jogador')]).toEqual(['Ana', 'Player 9', 'Jogador']);
    expect(playerName(pt, { kind: 'computer', name: 'Computer', level: 'hard' })).toBe('Computador');
    expect(playerName(en, { kind: 'human', name: 'Jogador 1' })).toBe('Player 1');
  });
});

describe('choosing the language', () => {
  it.each([
    [['pt-BR'], 'pt-BR'],
    [['pt'], 'pt-BR'],
    [['pt-PT', 'en'], 'pt-BR'],
    [['en-US', 'pt-BR'], 'pt-BR'],
    [['PT_br'], 'pt-BR'],
    [['en-GB'], 'en'],
    [['fr-FR', 'es'], 'en'],
    [['pth'], 'en'],
    [[], 'en'],
  ] as [string[], Language][])('a browser asking for %j gets %s', (preferred, language) => {
    expect(detectLanguage(preferred)).toBe(language);
  });

  it('is kept in the settings, and settings saved before it still load', () => {
    const store = memoryStore();
    saveSettings(store, { ...DEFAULT_SETTINGS, language: 'pt-BR' });
    expect(loadSettings(store).language).toBe('pt-BR');
    const old = { volume: 0.4, muted: true, reducedMotion: null, level: 'hard', names: ['Ana', 'Player 2', 'Player 3'] };
    const loaded = loadSettings(memoryStore({ 'ivory.settings.v1': JSON.stringify(old) }));
    // The old English default names become defaults again, said in the language shown.
    expect(loaded).toEqual({ ...old, names: ['Ana', '', ''], language: null });
    for (const language of ['fr', 7, 'PT-BR', '']) {
      const text = JSON.stringify({ ...old, language });
      expect(loadSettings(memoryStore({ 'ivory.settings.v1': text })).language).toBeNull();
    }
  });
});

describe('switching language', () => {
  function setup(store = memoryStore(), systemLanguage = signal<Language>('pt-BR')) {
    const sounds = Object.fromEntries(
      ['unlock', 'setVolume', 'knock', 'hold', 'score', 'ivory', 'finish'].map((name) => [name, vi.fn()]),
    ) as unknown as Sounds;
    const controller = createController({
      store,
      sounds,
      systemReducedMotion: signal(false),
      systemLanguage,
      newSeed: () => SEED,
      now: () => new Date(2026, 11, 23, 9, 0),
      wait: () => Promise.resolve(),
    });
    return { controller, store, systemLanguage };
  }

  it('follows the browser until the player picks, then keeps the pick', () => {
    const { controller, store, systemLanguage } = setup();
    expect(controller.words.value.language).toBe('pt-BR');
    systemLanguage.value = 'en';
    expect(controller.language.value).toBe('en');
    controller.setLanguage('pt-BR');
    systemLanguage.value = 'en';
    expect(controller.language.value).toBe('pt-BR');
    expect(setup(store, signal('en')).controller.language.value).toBe('pt-BR');
  });

  it('is announced only when the words really change, by the switch or by the browser', () => {
    const { controller, systemLanguage } = setup(memoryStore(), signal('en'));
    controller.setLanguage('en');
    expect(controller.message.value).toBe('');
    systemLanguage.value = 'pt-BR';
    expect(controller.message.value).toBe('');
    controller.setLanguage('pt-BR');
    expect(controller.message.value).toBe('O jogo agora está em português.');
    const browser = setup(memoryStore(), signal('en'));
    browser.systemLanguage.value = 'pt-BR';
    expect(browser.controller.message.value).toBe('O jogo agora está em português.');
  });

  it('keeps the game in progress, and says the news again in the new language', async () => {
    const { controller } = setup(memoryStore(), signal('en'));
    controller.start([HUMAN, { kind: 'computer', name: 'Computer', level: 'hard' }]);
    controller.roll();
    await vi.waitFor(() => expect(controller.rolling.value).toBe(false));
    controller.score('chance');
    const scored = controller.message.value;
    expect(scored).toMatch(/^Ana scored \d+ points in Chance\.$/);
    const game = controller.game.value;
    controller.setLanguage('pt-BR');
    expect(controller.game.value).toBe(game);
    expect(controller.message.value).toBe('O jogo agora está em português.');
    controller.leave();
    controller.resume();
    expect(controller.game.value).toEqual(game);
  });
});
