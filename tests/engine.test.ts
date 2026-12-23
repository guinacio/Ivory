import { describe, expect, it } from 'vitest';
import { CATEGORIES, parseGame, reduce, type Action, type GameState, type Player } from '../src/engine/index.ts';
import { faceFrom, nextFace, seedRandom } from '../src/engine/random.ts';
import { CPU, HUMAN, SEED, act, playRandomly, start, withDice } from './helpers.ts';

const freeze = (state: GameState): GameState => {
  for (const value of Object.values(state)) if (value && typeof value === 'object') Object.freeze(value);
  state.cards.forEach(Object.freeze);
  return Object.freeze(state);
};
const error = (state: GameState | null, action: Action) => {
  const result = reduce(state, action);
  return result.ok ? null : result.error;
};

describe('random numbers', () => {
  it('match known sfc32 output', () => {
    // From a separate BigInt version of the published algorithm.
    const M = 0xffffffffn;
    let [a, b, c, d] = [1n, 2n, 3n, 4n];
    const step = () => {
      const t = (a! + b! + d!) & M;
      d = (d! + 1n) & M;
      a = b! ^ (b! >> 9n);
      b = (c! + (c! << 3n)) & M;
      c = (((c! << 21n) & M) | (c! >> 11n)) + t;
      c &= M;
      return t;
    };
    for (let i = 0; i < 15; i++) step();
    let state = seedRandom(SEED);
    for (let i = 0; i < 2000; i++) {
      let value = step();
      while (value >= 4294967292n) value = step();
      const next = nextFace(state);
      expect(next.face).toBe(Number(value % 6n) + 1);
      state = next.state;
    }
  });

  it('redraw the four values that would favour low faces', () => {
    expect(faceFrom(4294967291)).toBe(6);
    for (let v = 4294967292; v < 4294967296; v++) expect(faceFrom(v)).toBeNull();
  });

  it('give each face equally often over a million rolls', () => {
    const counts = [0, 0, 0, 0, 0, 0];
    let state = seedRandom([5, 6, 7, 8]);
    for (let i = 0; i < 1_000_000; i++) {
      const next = nextFace(state);
      counts[next.face - 1]!++;
      state = next.state;
    }
    const expected = 1_000_000 / 6;
    const chi = counts.reduce((sum, n) => sum + (n - expected) ** 2 / expected, 0);
    expect(chi).toBeLessThan(20.5); // 99.9% limit for five degrees of freedom
  });
});

describe('a turn', () => {
  it('has four rolls, then must be scored', () => {
    let state = start();
    for (let i = 1; i <= 4; i++) {
      state = act(state, { type: 'roll' });
      expect(state.rollsUsed).toBe(i);
    }
    expect(error(state, { type: 'roll' })).toBe('noRollsLeft');
    expect(error(state, { type: 'toggleHold', die: 0 })).toBe('noRollsLeft');
    expect(error(state, { type: 'score', category: 'chance' })).toBeNull();
  });

  it('keeps held dice and rolls the rest', () => {
    let state = act(start(), { type: 'roll' });
    state = act(state, { type: 'toggleHold', die: 1 });
    state = act(state, { type: 'toggleHold', die: 3 });
    const before = state.dice!;
    const changed = new Set<number>();
    for (let seed = 1; seed < 40; seed++) {
      const after = act({ ...state, random: [seed, 0, 0, 0] }, { type: 'roll' });
      expect([after.dice![1], after.dice![3]]).toEqual([before[1], before[3]]);
      expect(after.holds).toEqual(state.holds);
      after.dice!.forEach((face, i) => face !== before[i] && changed.add(i));
    }
    expect([...changed].sort()).toEqual([0, 2, 4]);
  });

  it('starts fresh after scoring', () => {
    const state = act(withDice(start(), [5, 5, 5, 2, 2]), { type: 'score', category: 'fullHouse' });
    expect(state).toMatchObject({ dice: null, rollsUsed: 0, round: 2, current: 0 });
    expect(state.holds).toEqual([false, false, false, false, false]);
    expect(state.cards[0]!.fullHouse).toBe(25);
  });

  it('passes to the next player before the round moves on', () => {
    let state = start([HUMAN, CPU]);
    state = act(withDice(state, [1, 1, 2, 3, 4]), { type: 'score', category: 'ones' });
    expect(state).toMatchObject({ current: 1, round: 1 });
    state = act(withDice(state, [1, 1, 2, 3, 4]), { type: 'score', category: 'ones' });
    expect(state).toMatchObject({ current: 0, round: 2 });
  });
});

describe('illegal actions', () => {
  const fresh = start();
  const rolled = withDice(fresh, [1, 2, 3, 4, 6]);
  const allHeld = { ...rolled, holds: [true, true, true, true, true] as const };
  const ones = withDice(act(rolled, { type: 'score', category: 'ones' }), [1, 1, 1, 1, 1]);
  const over = playRandomly(start(), SEED);

  it.each<[string, GameState | null, Action, string]>([
    ['roll without a game', null, { type: 'roll' }, 'noGame'],
    ['score before the first roll', fresh, { type: 'score', category: 'ones' }, 'notRolled'],
    ['hold before the first roll', fresh, { type: 'toggleHold', die: 0 }, 'notRolled'],
    ['roll with all five held', allHeld, { type: 'roll' }, 'allHeld'],
    ['use a category twice', ones, { type: 'score', category: 'ones' }, 'categoryUsed'],
    ['hold a sixth die', rolled, { type: 'toggleHold', die: 5 }, 'badDie'],
    ['score in an unknown category', rolled, { type: 'score', category: 'bonus' as never }, 'badCategory'],
    ['roll after the end', over, { type: 'roll' }, 'gameOver'],
    ['start with nobody', null, { type: 'newGame', players: [], seed: SEED }, 'badPlayers'],
    ['start with five', null, { type: 'newGame', players: Array<Player>(5).fill(HUMAN), seed: SEED }, 'badPlayers'],
    ['start with a blank name', null, { type: 'newGame', players: [{ kind: 'human', name: ' ' }], seed: SEED }, 'badPlayers'],
    ['start with a bad seed', null, { type: 'newGame', players: [HUMAN], seed: [1, 2, 3, -1] }, 'badSeed'],
  ])('cannot %s', (_, state, action, expected) => {
    if (state) freeze(state);
    expect(error(state, action)).toBe(expected);
  });
});

describe('whole games', () => {
  it('always end after 13 rounds, never change a past state, and save cleanly', () => {
    for (let n = 1; n <= 150; n++) {
      const players = Array<Player>((n % 4) + 1).fill(HUMAN);
      let scored = 0;
      let previous = freeze(start(players, [n, n, n, n]));
      const over = playRandomly(previous, [n, 9, 9, 9], (state) => {
        if (state.dice === null) scored++;
        previous = freeze(state);
        expect(parseGame(JSON.parse(JSON.stringify(state)))).toEqual(state);
      });
      expect(previous).toBe(over);
      expect(scored).toBe(13 * players.length);
      expect(over.round).toBe(13);
    }
  });

  it('repeat exactly for the same seed and moves', () => {
    const run = (seed: number) => {
      const seen: unknown[] = [];
      playRandomly(start([HUMAN], [seed, 0, 0, 0]), SEED, (s) => seen.push(s.dice));
      return seen;
    };
    expect(run(1)).toEqual(run(1));
    expect(run(1)).not.toEqual(run(2));
  });
});

describe('reading a saved game', () => {
  const good = withDice(start([HUMAN, CPU]), [1, 2, 3, 4, 6]);
  const change = (patch: object) => ({ ...good, ...patch });
  const card = (patch: object) => ({ ...good.cards[0], ...patch });

  it('accepts a real one', () => expect(parseGame(good)).toEqual(good));

  it.each<[string, unknown]>([
    ['nothing', null],
    ['text', 'game'],
    ['a list', []],
    ['another version', change({ version: 2 })],
    ['a seven on a die', change({ dice: [7, 1, 1, 1, 1] })],
    ['four dice', change({ dice: [1, 1, 1, 1] })],
    ['dice with no roll', change({ rollsUsed: 0 })],
    ['five rolls', change({ rollsUsed: 5 })],
    ['a missing player', change({ current: 2 })],
    ['a missing card', change({ cards: [good.cards[0]] })],
    ['a null player', change({ players: [null, HUMAN] })],
    ['a card ahead of the round', change({ cards: [card({ ones: 3 }), good.cards[1]] })],
    ['a score no dice can make', change({ round: 2, cards: [card({ ones: 9 }), card({ ones: 3 })] })],
    ['holds before a roll', change({ dice: null, rollsUsed: 0, holds: [true, false, false, false, false] })],
    ['a damaged random state', change({ random: [1, 2, 3] })],
    ['an end with open categories', change({ status: 'over' })],
  ])('rejects %s', (_, value) => expect(parseGame(value)).toBeNull());

  it('knows the thirteen categories', () => expect(CATEGORIES).toHaveLength(13));
});
