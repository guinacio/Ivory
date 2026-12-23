import { cardTotal, randomSource, reduce, type Action, type GameState, type Level, type Seed } from '../engine/index.ts';
import { chooseMove } from './choose.ts';

function apply(state: GameState | null, action: Action): GameState {
  const result = reduce(state, action);
  if (!result.ok) throw new Error(`${action.type}: ${result.error}`);
  return result.state;
}

/** Plays one computer game through the engine, using only legal actions. */
export function playGame(level: Level, seed: Seed): number {
  const random = randomSource([seed[3], seed[2], seed[1], seed[0]]);
  let state = apply(null, {
    type: 'newGame',
    players: [{ kind: 'computer', name: 'Computer', level }],
    seed,
  });
  while (state.status === 'playing') {
    if (state.dice === null) {
      state = apply(state, { type: 'roll' });
      continue;
    }
    const move = chooseMove(
      { card: state.cards[0]!, dice: state.dice, rollsUsed: state.rollsUsed },
      level,
      random,
    );
    if (move.type === 'score') {
      state = apply(state, { type: 'score', category: move.category });
      continue;
    }
    for (let die = 0; die < 5; die++) {
      if (state.holds[die] !== move.holds[die]) state = apply(state, { type: 'toggleHold', die });
    }
    state = apply(state, { type: 'roll' });
  }
  return cardTotal(state.cards[0]!);
}

export function averageScore(level: Level, games: number, firstSeed = 1): number {
  let total = 0;
  for (let i = 0; i < games; i++) total += playGame(level, [firstSeed + i, 7, 11, 13]);
  return total / games;
}
