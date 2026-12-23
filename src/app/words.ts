import type { Category, Face } from '../engine/index.ts';
import type { ScoreMode } from '../storage/index.ts';

export const CATEGORY_NAMES: Record<Category, string> = {
  ones: 'Ones',
  twos: 'Twos',
  threes: 'Threes',
  fours: 'Fours',
  fives: 'Fives',
  sixes: 'Sixes',
  threeOfAKind: 'Three of a kind',
  fourOfAKind: 'Four of a kind',
  fullHouse: 'Full house',
  smallStraight: 'Small straight',
  largeStraight: 'Large straight',
  ivory: 'Ivory',
  chance: 'Chance',
};

export const CATEGORY_NOTES: Partial<Record<Category, string>> = {
  threeOfAKind: 'Sum of dice',
  fourOfAKind: 'Sum of dice',
  fullHouse: '3 and 2 alike',
  smallStraight: '1 to 5 or 2 to 6',
  largeStraight: '2 to 6 only',
  ivory: 'Five alike',
  chance: 'Sum of dice',
};

export const FACE_NAMES: Record<Face, string> = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six' };

export const MODE_NAMES: Record<ScoreMode, string> = {
  solo: 'Solo',
  easy: 'Easy computer',
  medium: 'Medium computer',
  hard: 'Hard computer',
  together: 'Pass and play',
  first: 'Old Ivory',
};

export const points = (n: number) => (n === 1 ? '1 point' : `${n} points`);
