import { nextFace, seedRandom } from './random.ts';
import { openCategories, scoreDice } from './scoring.ts';
import {
  CATEGORIES,
  DICE_COUNT,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  ROLLS_PER_TURN,
  ROUNDS,
  SAVE_VERSION,
  type Action,
  type Card,
  type Category,
  type Dice,
  type EngineError,
  type Face,
  type GameState,
  type Holds,
  type Player,
  type Result,
  type Seed,
} from './types.ts';

export const NO_HOLDS: Holds = [false, false, false, false, false];

const fail = (error: EngineError): Result => ({ ok: false, error });
const done = (state: GameState): Result => ({ ok: true, state });

export function emptyCard(): Card {
  return Object.fromEntries(CATEGORIES.map((category) => [category, null])) as Card;
}

/** The whole game. Never changes its input; an illegal action returns an error instead. */
export function reduce(state: GameState | null, action: Action): Result {
  if (action.type === 'newGame') return newGame(action.players, action.seed);
  if (state === null) return fail('noGame');
  if (state.status === 'over') return fail('gameOver');
  switch (action.type) {
    case 'roll':
      return roll(state);
    case 'toggleHold':
      return toggleHold(state, action.die);
    case 'score':
      return score(state, action.category);
  }
}

export function isPlayer(value: Player): boolean {
  if (typeof value?.name !== 'string') return false;
  if (value.name.trim() === '' || value.name.length > MAX_NAME_LENGTH) return false;
  if (value.kind === 'human') return true;
  return value.kind === 'computer' && ['easy', 'medium', 'hard'].includes(value.level);
}

export function isSeed(value: readonly number[]): value is Seed {
  return (
    Array.isArray(value) &&
    value.length === 4 &&
    value.every((word) => Number.isInteger(word) && word >= 0 && word <= 0xffffffff)
  );
}

function newGame(players: readonly Player[], seed: Seed): Result {
  if (players.length < 1 || players.length > MAX_PLAYERS || !players.every(isPlayer)) {
    return fail('badPlayers');
  }
  if (!isSeed(seed)) return fail('badSeed');
  return done({
    version: SAVE_VERSION,
    players: players.map((player) => ({ ...player })),
    cards: players.map(emptyCard),
    current: 0,
    round: 1,
    status: 'playing',
    dice: null,
    holds: NO_HOLDS,
    rollsUsed: 0,
    random: seedRandom(seed),
  });
}

function roll(state: GameState): Result {
  if (state.rollsUsed >= ROLLS_PER_TURN) return fail('noRollsLeft');
  if (state.dice !== null && state.holds.every(Boolean)) return fail('allHeld');

  let random = state.random;
  const dice: Face[] = [];
  for (let i = 0; i < DICE_COUNT; i++) {
    if (state.dice !== null && state.holds[i]) {
      dice.push(state.dice[i]!);
      continue;
    }
    const next = nextFace(random);
    dice.push(next.face);
    random = next.state;
  }
  return done({
    ...state,
    dice: dice as unknown as Dice,
    rollsUsed: state.rollsUsed + 1,
    random,
  });
}

function toggleHold(state: GameState, die: number): Result {
  if (!Number.isInteger(die) || die < 0 || die >= DICE_COUNT) return fail('badDie');
  if (state.dice === null) return fail('notRolled');
  if (state.rollsUsed >= ROLLS_PER_TURN) return fail('noRollsLeft');
  const holds = state.holds.map((held, i) => (i === die ? !held : held)) as unknown as Holds;
  return done({ ...state, holds });
}

function score(state: GameState, category: Category): Result {
  if (!CATEGORIES.includes(category)) return fail('badCategory');
  if (state.dice === null) return fail('notRolled');
  const card = state.cards[state.current]!;
  if (card[category] !== null) return fail('categoryUsed');

  const points = scoreDice(state.dice, category);
  const cards = state.cards.map((existing, i) =>
    i === state.current ? { ...existing, [category]: points } : existing,
  );
  const next = (state.current + 1) % state.players.length;
  const over = cards.every((existing) => openCategories(existing).length === 0);
  return done({
    ...state,
    cards,
    current: over ? state.current : next,
    round: over ? ROUNDS : state.round + (next === 0 ? 1 : 0),
    status: over ? 'over' : 'playing',
    dice: null,
    holds: NO_HOLDS,
    rollsUsed: 0,
  });
}
