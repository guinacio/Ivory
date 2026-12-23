import { MAX_NAME_LENGTH, MAX_PLAYERS, parseGame, type GameState, type Level } from '../engine/index.ts';
import { readJson, removeKey, writeJson, type Store } from './store.ts';

const GAME_KEY = 'ivory.game.v1';
const SETTINGS_KEY = 'ivory.settings.v1';

export interface Settings {
  readonly volume: number;
  readonly muted: boolean;
  /** null follows the system setting. */
  readonly reducedMotion: boolean | null;
  readonly level: Level;
  /** Names used last time. The first is also used alone and against the computer. */
  readonly names: readonly string[];
}

export const DEFAULT_SETTINGS: Settings = {
  volume: 0.7,
  muted: false,
  reducedMotion: null,
  level: 'medium',
  names: ['Player 1', 'Player 2'],
};

export function loadGame(store: Store): GameState | null {
  const game = parseGame(readJson(store, GAME_KEY));
  return game?.status === 'playing' ? game : null;
}

export const saveGame = (store: Store, game: GameState): boolean => writeJson(store, GAME_KEY, game);
export const clearGame = (store: Store): void => removeKey(store, GAME_KEY);

export function cleanName(name: string): string {
  return name.trim().slice(0, MAX_NAME_LENGTH).trim();
}

export function loadSettings(store: Store): Settings {
  const saved = readJson(store, SETTINGS_KEY);
  if (typeof saved !== 'object' || saved === null) return DEFAULT_SETTINGS;
  const { volume, muted, reducedMotion, level, names } = saved as Record<string, unknown>;
  const goodNames =
    Array.isArray(names) &&
    names.length >= 2 &&
    names.length <= MAX_PLAYERS &&
    names.every((name) => typeof name === 'string' && name !== '' && cleanName(name) === name);
  return {
    volume: typeof volume === 'number' && volume >= 0 && volume <= 1 ? volume : DEFAULT_SETTINGS.volume,
    muted: muted === true,
    reducedMotion: typeof reducedMotion === 'boolean' ? reducedMotion : null,
    level: level === 'easy' || level === 'hard' ? level : 'medium',
    names: goodNames ? (names as string[]) : DEFAULT_SETTINGS.names,
  };
}

export const saveSettings = (store: Store, settings: Settings): boolean =>
  writeJson(store, SETTINGS_KEY, settings);
