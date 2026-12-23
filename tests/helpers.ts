import type { Store } from '../src/storage/index.ts';
import {
  openCategories,
  randomSource,
  reduce,
  type Action,
  type Dice,
  type Face,
  type GameState,
  type Player,
  type Seed,
} from '../src/engine/index.ts';

export const SEED: Seed = [1, 2, 3, 4];
export const HUMAN: Player = { kind: 'human', name: 'Ana' };
export const CPU: Player = { kind: 'computer', name: 'Computer', level: 'hard' };

export function act(state: GameState | null, action: Action): GameState {
  const result = reduce(state, action);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

export const start = (players: Player[] = [HUMAN], seed: Seed = SEED) =>
  act(null, { type: 'newGame', players, seed });

export const withDice = (state: GameState, dice: number[]): GameState => ({
  ...state,
  dice: dice as unknown as Dice,
  rollsUsed: 1,
});

/** Plays random legal moves. Calls `each` with every state on the way. */
export function playRandomly(state: GameState, seed: Seed, each?: (state: GameState) => void) {
  const random = randomSource(seed);
  while (state.status === 'playing') {
    const roll = random();
    if (state.dice === null) state = act(state, { type: 'roll' });
    else if (state.rollsUsed < 4 && roll < 0.4) {
      state = act(state, { type: 'toggleHold', die: Math.floor(random() * 5) });
    } else if (state.rollsUsed < 4 && roll < 0.8 && !state.holds.every(Boolean)) {
      state = act(state, { type: 'roll' });
    } else {
      const open = openCategories(state.cards[state.current]!);
      state = act(state, { type: 'score', category: open[Math.floor(random() * open.length)]! });
    }
    each?.(state);
  }
  return state;
}

export function* everyRoll(): Generator<Face[]> {
  for (let n = 0; n < 7776; n++) {
    const dice: Face[] = [];
    for (let i = 0, rest = n; i < 5; i++, rest = Math.floor(rest / 6)) dice.push(((rest % 6) + 1) as Face);
    yield dice;
  }
}

export function memoryStore(initial: Record<string, string> = {}): Store & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}
