import { CATEGORIES, type Card, type Category, type Face } from './types.ts';

const UPPER: Partial<Record<Category, Face>> = {
  ones: 1,
  twos: 2,
  threes: 3,
  fours: 4,
  fives: 5,
  sixes: 6,
};

/**
 * What the dice pay in a category. The rules come from the 2023 game:
 * a small straight is all five dice in sequence, 1-5 or 2-6, and a large
 * straight is 2-6 only. Five alike is not a full house.
 */
export function scoreDice(dice: readonly Face[], category: Category): number {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  let sum = 0;
  for (const face of dice) {
    counts[face]!++;
    sum += face;
  }

  const upper = UPPER[category];
  if (upper !== undefined) return counts[upper]! * upper;

  const most = Math.max(...counts);
  const middle = counts[2] === 1 && counts[3] === 1 && counts[4] === 1 && counts[5] === 1;
  switch (category) {
    case 'threeOfAKind':
      return most >= 3 ? sum : 0;
    case 'fourOfAKind':
      return most >= 4 ? sum : 0;
    case 'fullHouse':
      return counts.includes(3) && counts.includes(2) ? 25 : 0;
    case 'smallStraight':
      return middle && (counts[1] === 1 || counts[6] === 1) ? 30 : 0;
    case 'largeStraight':
      return middle && counts[6] === 1 ? 40 : 0;
    case 'ivory':
      return most === 5 ? 50 : 0;
    default:
      return sum;
  }
}

export function openCategories(card: Card): Category[] {
  return CATEGORIES.filter((category) => card[category] === null);
}

export function cardTotal(card: Card): number {
  return CATEGORIES.reduce((total, category) => total + (card[category] ?? 0), 0);
}
