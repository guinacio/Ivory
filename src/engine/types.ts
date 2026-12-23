/**
 * Shared contract. Every other module builds on these types, so change them
 * deliberately. Bump SAVE_VERSION when the shape of GameState changes.
 */

export const CATEGORIES = [
  'ones',
  'twos',
  'threes',
  'fours',
  'fives',
  'sixes',
  'threeOfAKind',
  'fourOfAKind',
  'fullHouse',
  'smallStraight',
  'largeStraight',
  'ivory',
  'chance',
] as const;

export type Category = (typeof CATEGORIES)[number];

export const DICE_COUNT = 5;
export const ROLLS_PER_TURN = 4;
export const ROUNDS = CATEGORIES.length;
export const MAX_PLAYERS = 4;
export const MAX_NAME_LENGTH = 16;
export const SAVE_VERSION = 1;

export type Face = 1 | 2 | 3 | 4 | 5 | 6;
export type Dice = readonly [Face, Face, Face, Face, Face];
export type Holds = readonly [boolean, boolean, boolean, boolean, boolean];

export type Level = 'easy' | 'medium' | 'hard';

export type Player =
  | { readonly kind: 'human'; readonly name: string }
  | { readonly kind: 'computer'; readonly name: string; readonly level: Level };

/** null means the category is still open. */
export type Card = Readonly<Record<Category, number | null>>;

/** Four unsigned 32-bit words. */
export type Seed = readonly [number, number, number, number];
export type RandomState = Seed;

/** Plain JSON. Saving a game means writing this object. */
export interface GameState {
  readonly version: typeof SAVE_VERSION;
  readonly players: readonly Player[];
  readonly cards: readonly Card[];
  /** Index into players. */
  readonly current: number;
  /** 1 to 13. Stays at 13 when the game is over. */
  readonly round: number;
  readonly status: 'playing' | 'over';
  /** null until the player has made the opening roll of the turn. */
  readonly dice: Dice | null;
  readonly holds: Holds;
  /** 0 to 4. */
  readonly rollsUsed: number;
  readonly random: RandomState;
}

export type Action =
  | { readonly type: 'newGame'; readonly players: readonly Player[]; readonly seed: Seed }
  | { readonly type: 'roll' }
  | { readonly type: 'toggleHold'; readonly die: number }
  | { readonly type: 'score'; readonly category: Category };

export type EngineError =
  | 'noGame'
  | 'gameOver'
  | 'badPlayers'
  | 'badSeed'
  | 'badDie'
  | 'badCategory'
  | 'notRolled'
  | 'noRollsLeft'
  | 'allHeld'
  | 'categoryUsed';

export type Result =
  | { readonly ok: true; readonly state: GameState }
  | { readonly ok: false; readonly error: EngineError };
