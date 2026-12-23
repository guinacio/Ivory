import { describe, expect, it } from 'vitest';
import { CATEGORIES, cardTotal, emptyCard, scoreDice, type Card, type Category, type Face } from '../src/engine/index.ts';
import { everyRoll } from './helpers.ts';

/** A second scorer, written a different way: it matches the sorted dice as text. */
function simpleScore(dice: Face[], category: Category): number {
  const text = [...dice].sort().join('');
  const sum = dice.reduce<number>((total, face) => total + face, 0);
  const upper = CATEGORIES.indexOf(category) + 1;
  if (upper <= 6) return (text.split(String(upper)).length - 1) * upper;
  switch (category) {
    case 'threeOfAKind':
      return /(.)\1\1/.test(text) ? sum : 0;
    case 'fourOfAKind':
      return /(.)\1\1\1/.test(text) ? sum : 0;
    case 'fullHouse':
      return /^(.)\1\1(.)\2$|^(.)\3(.)\4\4$/.test(text) && text[0] !== text[4] ? 25 : 0;
    case 'smallStraight':
      return ['12345', '23456'].includes(text) ? 30 : 0;
    case 'largeStraight':
      return text === '23456' ? 40 : 0;
    case 'ivory':
      return /^(.)\1{4}$/.test(text) ? 50 : 0;
    default:
      return sum;
  }
}

describe('scoring', () => {
  it.each(CATEGORIES)('agrees with a separate scorer on all 7,776 rolls: %s', (category) => {
    const wrong = [...everyRoll()].filter((d) => scoreDice(d, category) !== simpleScore(d, category));
    expect(wrong).toEqual([]);
  });

  it.each<[string, Face[], Category, number]>([
    ['1-5 is a small straight', [3, 1, 2, 5, 4], 'smallStraight', 30],
    ['2-6 is also a small straight', [6, 5, 4, 3, 2], 'smallStraight', 30],
    ['a run of four is not', [1, 2, 3, 4, 6], 'smallStraight', 0],
    ['a run of four with a pair is not', [2, 3, 4, 5, 5], 'smallStraight', 0],
    ['2-6 is a large straight', [2, 3, 4, 5, 6], 'largeStraight', 40],
    ['1-5 is not a large straight', [1, 2, 3, 4, 5], 'largeStraight', 0],
    ['five alike is not a full house', [4, 4, 4, 4, 4], 'fullHouse', 0],
    ['five alike is three of a kind', [4, 4, 4, 4, 4], 'threeOfAKind', 20],
    ['five alike is Ivory', [1, 1, 1, 1, 1], 'ivory', 50],
    ['three of a kind pays all the dice', [2, 2, 2, 5, 6], 'threeOfAKind', 17],
  ])('%s', (_, dice, category, points) => {
    expect(scoreDice(dice, category)).toBe(points);
  });

  it('allows 340 points at most', () => {
    const best = emptyCard() as { -readonly [K in keyof Card]: Card[K] };
    for (const dice of everyRoll()) {
      for (const c of CATEGORIES) best[c] = Math.max(best[c] ?? 0, scoreDice(dice, c));
    }
    expect(cardTotal(best)).toBe(340);
  });
});
