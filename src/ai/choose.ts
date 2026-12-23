import {
  CATEGORIES,
  ROLLS_PER_TURN,
  openCategories,
  scoreDice,
  type Card,
  type Category,
  type Dice,
  type Holds,
  type Level,
} from '../engine/index.ts';
import { planTurn, type FutureValue, type TurnPlan } from './solver.ts';
import { strategyTable } from './table.ts';

/** All the computer is told. It never sees the seed or the random state. */
export interface VisibleTurn {
  readonly card: Card;
  readonly dice: Dice;
  readonly rollsUsed: number;
}

export type Move =
  | { readonly type: 'hold'; readonly holds: Holds }
  | { readonly type: 'score'; readonly category: Category };

/**
 * How often Easy passes over its first choice. Tuned by simulation so that Easy
 * averages about 200 points (`npm run levels`).
 */
export const EASY_SLIP = { hold: 0.3, score: 0.12 };

interface Option {
  move: Move;
  value: number;
}

export function maskOf(card: Card): number {
  return CATEGORIES.reduce((mask, c, i) => (card[c] === null ? mask : mask | (1 << i)), 0);
}

let lastPlan: { key: string; plan: TurnPlan } | null = null;

function planFor(mask: number, best: boolean): TurnPlan {
  const key = `${best ? 'best' : 'greedy'}:${mask}`;
  if (lastPlan?.key !== key) {
    const table = best ? strategyTable() : null;
    const future: FutureValue = table ? (next) => table[next]! : () => 0;
    lastPlan = { key, plan: planTurn(mask, future) };
  }
  return lastPlan.plan;
}

/** Every distinct choice, best first. Equal choices keep a fixed order. */
function rankOptions(turn: VisibleTurn, best: boolean): Option[] {
  const mask = maskOf(turn.card);
  const table = best ? strategyTable() : null;
  const options: Option[] = openCategories(turn.card).map((category) => ({
    move: { type: 'score', category },
    value:
      scoreDice(turn.dice, category) +
      (table ? table[mask | (1 << CATEGORIES.indexOf(category))]! : 0),
  }));

  const rerolls = ROLLS_PER_TURN - turn.rollsUsed;
  if (rerolls > 0) {
    const plan = planFor(mask, best);
    const seen = new Set<string>();
    // Holding all five is the same as scoring now, so it is left out.
    for (let bits = 0; bits < 31; bits++) {
      const holds = turn.dice.map((_, i) => (bits & (1 << i)) !== 0) as unknown as Holds;
      const held = turn.dice.filter((_, i) => holds[i]).sort();
      const key = held.join('');
      if (seen.has(key)) continue;
      seen.add(key);
      options.push({ move: { type: 'hold', holds }, value: plan.holdValue(held, rerolls) });
    }
  }
  // The table is stored in 32-bit floats, so ignore differences that small.
  const rounded = (option: Option) => Math.round(option.value * 1e4);
  return options.sort((a, b) => rounded(b) - rounded(a));
}

/** `random` is only used by Easy, and is separate from the dice. */
export function chooseMove(turn: VisibleTurn, level: Level, random: () => number): Move {
  const options = rankOptions(turn, level === 'hard');
  const first = options[0]!;
  if (level !== 'easy') return first.move;

  // Easy slips to its second or third choice of the same kind.
  const slip = first.move.type === 'hold' ? EASY_SLIP.hold : EASY_SLIP.score;
  if (random() >= slip) return first.move;
  const others = options.filter((o) => o.move.type === first.move.type).slice(1, 3);
  if (others.length === 0) return first.move;
  return others[Math.floor(random() * others.length)]!.move;
}
