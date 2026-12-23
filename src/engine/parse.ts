import { isPlayer, isSeed } from './reduce.ts';
import { openCategories } from './scoring.ts';
import {
  CATEGORIES,
  DICE_COUNT,
  MAX_PLAYERS,
  ROLLS_PER_TURN,
  ROUNDS,
  SAVE_VERSION,
  type Card,
  type Category,
  type GameState,
} from './types.ts';

const UPPER_FACES = 6;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isWhole(value: unknown, min: number, max: number): value is number {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
}

/** Whether a category can ever pay this many points. */
function isPossibleScore(category: Category, points: number): boolean {
  if (points === 0) return category !== 'chance';
  const face = CATEGORIES.indexOf(category) + 1;
  if (face <= UPPER_FACES) return points % face === 0 && points <= face * DICE_COUNT;
  switch (category) {
    case 'fullHouse':
      return points === 25;
    case 'smallStraight':
      return points === 30;
    case 'largeStraight':
      return points === 40;
    case 'ivory':
      return points === 50;
    default:
      return points >= DICE_COUNT && points <= DICE_COUNT * 6;
  }
}

function isCard(value: unknown): value is Card {
  return (
    isRecord(value) &&
    CATEGORIES.every((category) => {
      const points = value[category];
      return points === null || (isWhole(points, 0, 50) && isPossibleScore(category, points));
    })
  );
}

/**
 * Reads a saved game. Returns null for anything the engine could not have
 * produced, so a damaged save never reaches the game.
 */
export function parseGame(value: unknown): GameState | null {
  if (!isRecord(value) || value.version !== SAVE_VERSION) return null;
  const { players, cards, current, round, status, dice, holds, rollsUsed, random } = value;

  if (!Array.isArray(players) || players.length < 1 || players.length > MAX_PLAYERS) return null;
  if (!players.every(isPlayer)) return null;
  if (!Array.isArray(cards) || cards.length !== players.length || !cards.every(isCard)) return null;
  if (!isWhole(current, 0, players.length - 1) || !isWhole(round, 1, ROUNDS)) return null;
  if (!isWhole(rollsUsed, 0, ROLLS_PER_TURN)) return null;
  if (!Array.isArray(holds) || holds.length !== DICE_COUNT) return null;
  if (!holds.every((held) => typeof held === 'boolean')) return null;
  if (!isSeed(random as number[])) return null;

  if (dice === null) {
    if (rollsUsed !== 0 || holds.some(Boolean)) return null;
  } else {
    if (!Array.isArray(dice) || dice.length !== DICE_COUNT || rollsUsed === 0) return null;
    if (!dice.every((face) => isWhole(face, 1, 6))) return null;
  }

  const filled = cards.map((card) => CATEGORIES.length - openCategories(card).length);
  if (status === 'over') {
    if (dice !== null || filled.some((count) => count !== ROUNDS)) return null;
  } else if (status === 'playing') {
    // Players before the current one have already scored this round.
    if (filled.some((count, i) => count !== (i < current ? round : round - 1))) return null;
  } else {
    return null;
  }

  return {
    version: SAVE_VERSION,
    players,
    cards,
    current,
    round,
    status,
    dice,
    holds,
    rollsUsed,
    random,
  } as unknown as GameState;
}
