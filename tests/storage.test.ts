import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  LEGACY_SCORES,
  addScores,
  cleanName,
  clearGame,
  clearScores,
  loadGame,
  loadScores,
  loadSettings,
  localTimestamp,
  saveGame,
  saveSettings,
  withLegacy,
  withMemory,
  type HighScore,
  type Store,
} from '../src/storage/index.ts';
import { SEED, memoryStore, playRandomly, start } from './helpers.ts';

const refuse = () => {
  throw new DOMException('no', 'QuotaExceededError');
};
const blocked: Store = { getItem: refuse, setItem: refuse, removeItem: refuse };
const score = (points: number, name = 'Ana'): HighScore => ({ name, score: points, date: '2026-12-23T10:00', mode: 'solo' });

describe('old leaderboard', () => {
  it('keeps the three entries as they were in initial_scoreboard.txt', () => {
    expect(LEGACY_SCORES.map((s) => [s.name, s.score, s.date])).toEqual([
      ['Larissa', 279, '2023-08-01T16:03'],
      ['Guilherme', 278, '2023-07-31T10:18'],
      ['estagiário', 275, '2025-09-23T11:32'],
    ]);
  });

  it('is shown among new scores, but never counted as yours or cleared', () => {
    const store = memoryStore();
    addScores(store, [score(300), score(100)]);
    expect(withLegacy(loadScores(store)).map((s) => s.score)).toEqual([300, 279, 278, 275, 100]);
    clearScores(store);
    expect(loadScores(store)).toEqual([]);
    expect(withLegacy([])).toHaveLength(3);
  });
});

describe('high scores', () => {
  it('are sorted, and limited to the best fifty', () => {
    const store = memoryStore();
    for (let i = 1; i <= 60; i++) addScores(store, [score(i)]);
    const scores = loadScores(store);
    expect(scores).toHaveLength(50);
    expect([scores[0]!.score, scores[49]!.score]).toEqual([60, 11]);
  });

  it('drop damaged entries and keep the rest', () => {
    const bad = [null, 5, { ...score(1), score: 341 }, { ...score(1), name: '' }, { ...score(1), date: 'x' }, { ...score(1), mode: 'first' }];
    const store = memoryStore({ 'ivory.scores.v1': JSON.stringify([...bad, score(200)]) });
    expect(loadScores(store)).toEqual([score(200)]);
  });

  it('write local dates', () => {
    expect(localTimestamp(new Date(2026, 0, 5, 7, 3))).toBe('2026-01-05T07:03');
  });
});

describe('saved game and settings', () => {
  it('come back as they were', () => {
    const store = memoryStore();
    const game = start();
    saveGame(store, game);
    expect(loadGame(store)).toEqual(game);
    clearGame(store);
    expect(loadGame(store)).toBeNull();
    const settings = { ...DEFAULT_SETTINGS, volume: 0.2, muted: true, reducedMotion: false, names: ['Ana', 'Léo'] };
    saveSettings(store, settings);
    expect(loadSettings(store)).toEqual(settings);
  });

  it('ignore damaged text, other versions and finished games', () => {
    expect(loadGame(memoryStore({ 'ivory.game.v1': '{oops' }))).toBeNull();
    expect(loadGame(memoryStore({ 'ivory.game.v1': '{"version":0}' }))).toBeNull();
    const store = memoryStore();
    saveGame(store, playRandomly(start(), SEED));
    expect(loadGame(store)).toBeNull();
    for (const text of ['7', '[]', '{oops', '{"volume":9,"names":[1,2],"level":"x"}']) {
      expect(loadSettings(memoryStore({ 'ivory.settings.v1': text }))).toEqual(DEFAULT_SETTINGS);
    }
  });

  it('do not stop the game when storage is full or blocked', () => {
    expect(loadGame(blocked)).toBeNull();
    expect(loadSettings(blocked)).toEqual(DEFAULT_SETTINGS);
    expect(saveGame(blocked, start())).toBe(false);
    expect(addScores(blocked, [score(10)])).toEqual([score(10)]);
    expect(() => clearScores(blocked)).not.toThrow();
  });

  it('last until the page closes when storage is readable but full', () => {
    const full = withMemory(() => ({ ...memoryStore(), setItem: refuse }));
    addScores(full, [score(250)]);
    addScores(full, [score(200)]);
    expect(loadScores(full).map((s) => s.score)).toEqual([250, 200]);
    clearScores(full);
    expect(loadScores(full)).toEqual([]);
    expect(loadScores(withMemory(refuse))).toEqual([]);
  });

  it('trims names to sixteen letters', () => {
    expect(cleanName('  Ana  ')).toBe('Ana');
    expect(cleanName('abcdefghijklmno pq')).toBe('abcdefghijklmno');
  });
});
