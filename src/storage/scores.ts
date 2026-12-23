import { MAX_NAME_LENGTH } from '../engine/index.ts';
import { LEGACY_SCORES } from './legacy.ts';
import { readJson, removeKey, writeJson, type Store } from './store.ts';

const KEY = 'ivory.scores.v1';
const KEEP = 50;

/** `first` marks scores from the 2023 game. */
export type ScoreMode = 'solo' | 'easy' | 'medium' | 'hard' | 'together' | 'first';

export interface HighScore {
  readonly name: string;
  readonly score: number;
  /** Local date and time, as in 2026-12-23T18:05. */
  readonly date: string;
  readonly mode: ScoreMode;
}

const MODES: readonly unknown[] = ['solo', 'easy', 'medium', 'hard', 'together'];

function isScore(value: unknown): value is HighScore {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.name === 'string' &&
    entry.name.length > 0 &&
    entry.name.length <= MAX_NAME_LENGTH &&
    Number.isInteger(entry.score) &&
    (entry.score as number) >= 0 &&
    (entry.score as number) <= 340 &&
    typeof entry.date === 'string' &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(entry.date) &&
    MODES.includes(entry.mode)
  );
}

const byScore = (a: HighScore, b: HighScore) => b.score - a.score || a.date.localeCompare(b.date);

/** Scores made in this browser, best first. */
export function loadScores(store: Store): HighScore[] {
  const saved = readJson(store, KEY);
  return Array.isArray(saved) ? saved.filter(isScore).sort(byScore) : [];
}

export function addScores(store: Store, added: readonly HighScore[]): HighScore[] {
  const scores = [...loadScores(store), ...added].sort(byScore).slice(0, KEEP);
  writeJson(store, KEY, scores);
  return scores;
}

export function clearScores(store: Store): void {
  removeKey(store, KEY);
}

/** The table players see: their own scores together with the old leaderboard. */
export function withLegacy(scores: readonly HighScore[]): HighScore[] {
  return [...scores, ...LEGACY_SCORES].sort(byScore);
}

export function localTimestamp(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
}
