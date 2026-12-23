import { describe, expect, it } from 'vitest';
import { chooseMove, type VisibleTurn } from '../src/ai/index.ts';
import { averageScore } from '../src/ai/simulate.ts';
import { solveGame } from '../src/ai/solver.ts';
import { strategyTable } from '../src/ai/table.ts';
import { CATEGORIES, emptyCard, openCategories, randomSource, scoreDice, type Card, type Category, type Dice } from '../src/engine/index.ts';
import { everyRoll } from './helpers.ts';

const never = () => {
  throw new Error('only Easy may use chance');
};
const onlyOpen = (...open: Category[]): Card =>
  Object.fromEntries(CATEGORIES.map((c) => [c, open.includes(c) ? null : 0])) as unknown as Card;
const turn = (card: Card, dice: number[], rollsUsed: number): VisibleTurn => ({
  card,
  dice: dice as unknown as Dice,
  rollsUsed,
});

describe('strategy table', () => {
  it('matches a fresh solution, which averages 248.44', () => {
    const table = strategyTable();
    expect(table[0]).toBeCloseTo(248.44, 2);
    expect(table[8191]).toBe(0);
    expect(Buffer.from(table.buffer).equals(Buffer.from(solveGame().buffer))).toBe(true);
  });

  it('agrees with working it out by hand when one category is left', () => {
    // Chance alone: each die is rerolled while it is below the average of what follows.
    let value = 3.5;
    for (let i = 0; i < 3; i++) value = [1, 2, 3, 4, 5, 6].reduce((s, f) => s + Math.max(f, value), 0) / 6;
    const mask = 8191 & ~(1 << CATEGORIES.indexOf('chance'));
    expect(strategyTable()[mask]).toBeCloseTo(5 * value, 4);

    // Ones alone: four chances for each die.
    expect(strategyTable()[8190]).toBeCloseTo(5 * (1 - (5 / 6) ** 4), 4);
  });
});

describe('moves', () => {
  it('holds the fives when only Ivory is open', () => {
    const move = chooseMove(turn(onlyOpen('ivory'), [5, 2, 5, 5, 1], 1), 'hard', never);
    expect(move).toEqual({ type: 'hold', holds: [true, false, true, true, false] });
  });

  it('scores a finished Ivory at once', () => {
    for (const level of ['medium', 'hard'] as const) {
      expect(chooseMove(turn(emptyCard(), [5, 5, 5, 5, 5], 1), level, never)).toEqual({ type: 'score', category: 'ivory' });
    }
  });

  it('takes 40 over 30 for 2-6', () => {
    expect(chooseMove(turn(emptyCard(), [2, 3, 4, 5, 6], 4), 'hard', never)).toEqual({ type: 'score', category: 'largeStraight' });
  });

  it('Medium takes the most points on the last roll, for every roll', () => {
    for (const dice of everyRoll()) {
      const move = chooseMove(turn(emptyCard(), dice, 4), 'medium', never);
      if (move.type !== 'score') throw new Error('must score');
      expect(scoreDice(dice, move.category)).toBe(Math.max(...CATEGORIES.map((c) => scoreDice(dice, c))));
    }
  });

  it('are always legal, for every level', () => {
    const random = randomSource([1, 1, 1, 1]);
    for (let n = 0; n < 600; n++) {
      const open = CATEGORIES.filter(() => random() < 0.4);
      const card = onlyOpen(...(open.length ? open : (['chance'] as const)));
      const dice = Array.from({ length: 5 }, () => Math.floor(random() * 6) + 1);
      const rollsUsed = Math.floor(random() * 4) + 1;
      for (const level of ['easy', 'medium', 'hard'] as const) {
        const move = chooseMove(turn(card, dice, rollsUsed), level, random);
        if (move.type === 'score') expect(openCategories(card)).toContain(move.category);
        else {
          expect(rollsUsed).toBeLessThan(4);
          expect(move.holds.every(Boolean)).toBe(false);
        }
      }
    }
  });
});

describe('levels', () => {
  it('average about 248, 232 and 200 points', () => {
    const games = 1500;
    expect(Math.abs(averageScore('hard', games) - 248.4)).toBeLessThan(5);
    expect(Math.abs(averageScore('medium', games) - 232)).toBeLessThan(5);
    expect(Math.abs(averageScore('easy', games) - 200)).toBeLessThan(5);
  }, 60_000);
});
