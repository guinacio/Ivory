import { computed, signal, type ReadonlySignal } from '@preact/signals';
import { chooseMove } from '../ai/index.ts';
import type { Sounds } from '../audio/sounds.ts';
import type { DiceStage } from '../dice3d/types.ts';
import {
  ROLLS_PER_TURN,
  cardTotal,
  reduce,
  scoreDice,
  type Action,
  type Category,
  type Dice,
  type GameState,
  type Player,
  type Seed,
} from '../engine/index.ts';
import {
  addScores,
  clearGame,
  clearScores,
  loadGame,
  loadScores,
  loadSettings,
  localTimestamp,
  saveGame,
  saveSettings,
  type HighScore,
  type Language,
  type ScoreMode,
  type Settings,
  type Store,
} from '../storage/index.ts';
import { playerName, wordsFor, type Words } from '../i18n/index.ts';

/** Pauses in the computer's turn, in milliseconds. */
const PAUSE = { look: 650, hold: 290, roll: 450, score: 900 };
/** How long a roll takes when there are no 3D dice. */
const FLAT_ROLL = 280;

export interface Environment {
  readonly store: Store;
  readonly sounds: Sounds;
  readonly systemReducedMotion: ReadonlySignal<boolean>;
  /** The language the browser asks for, used until the player picks one. */
  readonly systemLanguage: ReadonlySignal<Language>;
  newSeed(): Seed;
  now(): Date;
  wait(milliseconds: number): Promise<void>;
}

/** What happened last, kept as facts so it can be said again in another language. */
type News =
  | { readonly kind: 'rolled'; readonly player: Player; readonly dice: Dice; readonly left: number }
  | { readonly kind: 'scored'; readonly player: Player; readonly points: number; readonly category: Category; readonly next: Player | null }
  | { readonly kind: 'language' };

function describe(news: News | null, words: Words): string {
  switch (news?.kind) {
    case 'rolled':
      return words.news.rolled(
        playerName(words, news.player),
        news.dice.map((face) => words.faces[face]),
        news.left,
      );
    case 'scored': {
      const scored = words.news.scored(playerName(words, news.player), news.points, words.categories[news.category]);
      return news.next ? `${scored} ${words.news.next(playerName(words, news.next))}` : scored;
    }
    case 'language':
      return words.languageSwitch.changed;
    default:
      return '';
  }
}

/**
 * Connects the rules, the computer, the dice, sound and storage.
 * The engine decides everything; this decides when to show it.
 */
export function createController(env: Environment) {
  const game = signal<GameState | null>(null);
  const saved = signal<GameState | null>(loadGame(env.store));
  const settings = signal<Settings>(loadSettings(env.store));
  const scores = signal<HighScore[]>(loadScores(env.store));
  /** Dice are in the air, so their values must not be shown yet. */
  const rolling = signal(false);
  /** The category the computer is about to take. */
  const picking = signal<Category | null>(null);
  /** The last category scored, for each player. */
  const lastScored = signal<readonly (Category | null)[]>([]);
  const skipping = signal(false);
  /** Read out by screen readers. */
  const news = signal<News | null>(null);
  /** The game that just ended beat every earlier score in this browser. */
  const newBest = signal(false);

  const player = computed<Player | null>(() => game.value?.players[game.value.current] ?? null);
  const computerTurn = computed(() => game.value?.status === 'playing' && player.value?.kind === 'computer');
  const canAct = computed(() => game.value?.status === 'playing' && !rolling.value && !computerTurn.value);
  const canRoll = computed(() => {
    const state = game.value;
    return canAct.value && !!state && state.rollsUsed < ROLLS_PER_TURN && !state.holds.every(Boolean);
  });
  const canHold = computed(() => {
    const state = game.value;
    return canAct.value && !!state?.dice && state.rollsUsed < ROLLS_PER_TURN;
  });
  const reducedMotion = computed(() => settings.value.reducedMotion ?? env.systemReducedMotion.value);
  const language = computed(() => settings.value.language ?? env.systemLanguage.value);
  /** Every word shown or read out, in the language chosen. */
  const words = computed(() => wordsFor(language.value));
  const message = computed(() => describe(news.value, words.value));
  // Say so whenever the language changes, by the switch or by the browser.
  let shownLanguage = language.peek();
  language.subscribe((next) => {
    if (next === shownLanguage) return;
    shownLanguage = next;
    news.value = { kind: 'language' };
  });

  let stage: DiceStage | null = null;
  /** Changes when a game starts or ends, so an old computer turn stops itself. */
  let session = 0;
  let wake: (() => void) | null = null;

  const view = (state: GameState) => (state.dice ? { dice: state.dice, holds: state.holds } : null);

  function dispatch(action: Action): GameState | null {
    const result = reduce(game.value, action);
    if (!result.ok) return null;
    game.value = result.state;
    if (result.state.status === 'playing') {
      saveGame(env.store, result.state);
      saved.value = result.state;
    }
    return result.state;
  }

  async function pause(milliseconds: number) {
    if (skipping.value) return;
    await Promise.race([
      env.wait(milliseconds),
      new Promise<void>((resolve) => {
        wake = resolve;
      }),
    ]);
  }

  async function roll(): Promise<void> {
    const state = dispatch({ type: 'roll' });
    if (!state?.dice) return;
    const mine = session;
    rolling.value = true;
    if (stage) {
      const settled = stage.throwDice({ dice: state.dice, holds: state.holds }, state.random);
      if (skipping.value) stage.finish();
      await settled;
    } else {
      await pause(FLAT_ROLL);
      if (!skipping.value && mine === session) env.sounds.knock(0.8);
    }
    if (mine !== session) return;
    rolling.value = false;
    if (scoreDice(state.dice, 'ivory') > 0) env.sounds.ivory();
    news.value = {
      kind: 'rolled',
      player: state.players[state.current]!,
      dice: state.dice,
      left: ROLLS_PER_TURN - state.rollsUsed,
    };
  }

  function hold(die: number) {
    const state = dispatch({ type: 'toggleHold', die });
    if (!state) return;
    env.sounds.hold(state.holds[die]!);
    void stage?.arrange(view(state));
  }

  function score(category: Category) {
    const before = game.value;
    const state = dispatch({ type: 'score', category });
    if (!before || !state) return;
    const gained = state.cards[before.current]![category]!;
    const latest = [...lastScored.value];
    latest[before.current] = category;
    lastScored.value = latest;
    const next = state.players[state.current]!;
    news.value = {
      kind: 'scored',
      player: before.players[before.current]!,
      points: gained,
      category,
      next: state.status === 'playing' && next.kind === 'human' && state.players.length > 1 ? next : null,
    };
    env.sounds.score(gained);
    void stage?.arrange(null);
    if (state.status === 'over') finish(state);
    else if (next.kind === 'computer') void playComputer();
  }

  function finish(state: GameState) {
    session++;
    clearGame(env.store);
    saved.value = null;
    env.sounds.finish();
    const date = localTimestamp(env.now());
    const mode = modeOf(state.players);
    const made = state.players.flatMap((p, i) =>
      p.kind === 'human' ? [{ name: p.name, score: cardTotal(state.cards[i]!), date, mode }] : [],
    );
    const best = Math.max(...made.map((entry) => entry.score));
    newBest.value = scores.value.length > 0 && best > scores.value[0]!.score;
    scores.value = addScores(env.store, made);
  }

  /** The computer sends the same actions as a person, one at a time, so they can be seen. */
  async function playComputer(): Promise<void> {
    const mine = session;
    const active = () => mine === session && computerTurn.value;
    skipping.value = false;
    await pause(PAUSE.look);
    while (active()) {
      const state = game.value!;
      const who = state.players[state.current]!;
      if (who.kind !== 'computer') return;
      if (!state.dice) {
        await roll();
        if (active()) await pause(PAUSE.look);
        continue;
      }
      const move = chooseMove(
        { card: state.cards[state.current]!, dice: state.dice, rollsUsed: state.rollsUsed },
        who.level,
        Math.random,
      );
      if (move.type === 'score') {
        picking.value = move.category;
        await pause(PAUSE.score);
        picking.value = null;
        if (!active()) return;
        skipping.value = false;
        score(move.category);
        return;
      }
      for (let die = 0; die < move.holds.length; die++) {
        if (game.value!.holds[die] === move.holds[die]) continue;
        hold(die);
        await pause(PAUSE.hold);
        if (!active()) return;
      }
      await pause(PAUSE.roll);
      if (!active()) return;
      await roll();
      if (active()) await pause(PAUSE.look);
    }
  }

  function enter(state: GameState) {
    session++;
    wake?.();
    rolling.value = false;
    picking.value = null;
    skipping.value = false;
    newBest.value = false;
    lastScored.value = state.players.map(() => null);
    game.value = state;
    stage?.place(view(state));
    if (computerTurn.value) void playComputer();
  }

  return {
    game: game as ReadonlySignal<GameState | null>,
    saved: saved as ReadonlySignal<GameState | null>,
    settings: settings as ReadonlySignal<Settings>,
    scores: scores as ReadonlySignal<HighScore[]>,
    rolling: rolling as ReadonlySignal<boolean>,
    picking: picking as ReadonlySignal<Category | null>,
    lastScored: lastScored as ReadonlySignal<readonly (Category | null)[]>,
    message,
    language,
    words,
    newBest: newBest as ReadonlySignal<boolean>,
    computerTurn,
    canAct,
    canRoll,
    canHold,
    reducedMotion,

    start(players: readonly Player[]) {
      const result = reduce(null, { type: 'newGame', players, seed: env.newSeed() });
      if (!result.ok) return;
      saveGame(env.store, result.state);
      saved.value = result.state;
      news.value = null;
      enter(result.state);
    },
    resume() {
      if (saved.value) enter(saved.value);
    },
    /** Back to the menu. The game stays saved. */
    leave() {
      session++;
      wake?.();
      stage?.finish();
      rolling.value = false;
      picking.value = null;
      game.value = null;
      stage?.place(null);
    },
    roll() {
      if (canRoll.value) void roll();
    },
    toggleHold(die: number) {
      if (canHold.value) hold(die);
    },
    score(category: Category) {
      if (canAct.value) score(category);
    },
    /** Finish the computer's turn at once. */
    skip() {
      if (!computerTurn.value) return;
      skipping.value = true;
      wake?.();
      stage?.finish();
    },
    changeSettings(patch: Partial<Settings>) {
      settings.value = { ...settings.value, ...patch };
      saveSettings(env.store, settings.value);
    },
    /** Changes every word at once, and keeps the choice. A game in progress carries on as it was. */
    setLanguage(next: Language) {
      if (settings.value.language === next) return;
      settings.value = { ...settings.value, language: next };
      saveSettings(env.store, settings.value);
    },
    /** Read storage again after another tab changed it. */
    refresh() {
      scores.value = loadScores(env.store);
      if (!game.value) saved.value = loadGame(env.store);
    },
    clearScores() {
      clearScores(env.store);
      scores.value = [];
    },
    /** null means there are no 3D dice, and the flat ones are shown. */
    setStage(next: DiceStage | null) {
      stage = next;
      stage?.place(game.value && view(game.value));
    },
  };
}

export type Controller = ReturnType<typeof createController>;

export function modeOf(players: readonly Player[]): ScoreMode {
  const computer = players.find((p) => p.kind === 'computer');
  if (computer?.kind === 'computer') return computer.level;
  return players.length > 1 ? 'together' : 'solo';
}
