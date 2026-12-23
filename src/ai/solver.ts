import { CATEGORIES, scoreDice, type Face } from '../engine/index.ts';

/**
 * Works out the best turn for a set of open categories.
 *
 * With no upper bonus, only the set of filled categories matters between turns,
 * so a card is a 13-bit mask and the whole game has 8,192 situations.
 * Dice order does not matter either: there are 252 sorted rolls and 462 sorted
 * groups of zero to five dice that can be held.
 */

export const FULL_MASK = (1 << CATEGORIES.length) - 1;
export const REROLLS = 3;

interface Tables {
  /** Sorted groups of dice, smallest groups first. The last 252 are full rolls. */
  groups: Face[][];
  indexOf: Map<string, number>;
  /** Group plus one more die, by face. Empty for full rolls. */
  plus: Int16Array[];
  firstRoll: number;
  /** For each full roll, the groups that can be held from it. */
  subsets: Int16Array[];
  /** For each full roll, the score in each category. */
  scores: Uint8Array[];
}

let cached: Tables | null = null;

const keyOf = (dice: readonly Face[]) => [...dice].sort().join('');

function tables(): Tables {
  if (cached) return cached;
  const groups: Face[][] = [[]];
  for (let start = 0, size = 1; size <= 5; size++) {
    const end = groups.length;
    for (let i = start; i < end; i++) {
      const group = groups[i]!;
      for (let face = group[group.length - 1] ?? 1; face <= 6; face++) {
        groups.push([...group, face as Face]);
      }
    }
    start = end;
  }
  const indexOf = new Map(groups.map((group, i) => [keyOf(group), i]));
  const firstRoll = groups.findIndex((group) => group.length === 5);
  const plus = groups
    .slice(0, firstRoll)
    .map((group) =>
      Int16Array.from([1, 2, 3, 4, 5, 6], (face) => indexOf.get(keyOf([...group, face as Face]))!),
    );
  const rolls = groups.slice(firstRoll);
  const subsets = rolls.map((roll) => {
    const found = new Set<number>();
    for (let bits = 0; bits < 32; bits++) {
      found.add(indexOf.get(keyOf(roll.filter((_, i) => bits & (1 << i))))!);
    }
    return Int16Array.from(found);
  });
  const scores = rolls.map((roll) => Uint8Array.from(CATEGORIES, (c) => scoreDice(roll, c)));
  cached = { groups, indexOf, plus, firstRoll, subsets, scores };
  return cached;
}

/** Average total still to come for a card with these categories filled. */
export type FutureValue = (mask: number) => number;

export interface TurnPlan {
  /** Average result of holding these dice and rolling the rest, with rerolls left counting this one. */
  holdValue(held: readonly Face[], rerollsLeft: number): number;
  /** Average result from the start of the turn. */
  readonly startValue: number;
}

export function planTurn(mask: number, future: FutureValue): TurnPlan {
  const { groups, indexOf, plus, firstRoll, subsets, scores } = tables();
  const open: number[] = [];
  const after: number[] = [];
  for (let c = 0; c < CATEGORIES.length; c++) {
    if (mask & (1 << c)) continue;
    open.push(c);
    after.push(future(mask | (1 << c)));
  }

  // levels[r][g]: value of group g when the dice missing from it are rolled and
  // r rerolls remain after that.
  const levels: Float64Array[] = [];
  for (let r = 0; r <= REROLLS; r++) {
    const value = new Float64Array(groups.length);
    for (let i = 0; i < scores.length; i++) {
      let best = -Infinity;
      const row = scores[i]!;
      for (let k = 0; k < open.length; k++) {
        const total = row[open[k]!]! + after[k]!;
        if (total > best) best = total;
      }
      if (r > 0) {
        const previous = levels[r - 1]!;
        for (const group of subsets[i]!) if (previous[group]! > best) best = previous[group]!;
      }
      value[firstRoll + i] = best;
    }
    for (let g = firstRoll - 1; g >= 0; g--) {
      const next = plus[g]!;
      let sum = 0;
      for (let f = 0; f < 6; f++) sum += value[next[f]!]!;
      value[g] = sum / 6;
    }
    levels.push(value);
  }

  return {
    startValue: levels[REROLLS]![0]!,
    holdValue: (held, rerollsLeft) => levels[rerollsLeft - 1]![indexOf.get(keyOf(held))!]!,
  };
}

/** Solves the game. Index is the mask of filled categories, value is the average still to come. */
export function solveGame(): Float32Array {
  const exact = new Float64Array(FULL_MASK + 1);
  for (let mask = FULL_MASK - 1; mask >= 0; mask--) {
    exact[mask] = planTurn(mask, (next) => exact[next]!).startValue;
  }
  return Float32Array.from(exact);
}
