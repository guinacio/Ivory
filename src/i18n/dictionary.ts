import type { Category, Face, Level } from '../engine/index.ts';
import type { ScoreMode } from '../storage/index.ts';
import type { Format } from './format.ts';

/** The upper categories have no note under their name. */
export type NotedCategory = Exclude<Category, 'ones' | 'twos' | 'threes' | 'fours' | 'fives' | 'sixes'>;

/** The choices of the menu. `computer` stands for any of the three levels. */
export type MenuMode = 'solo' | 'computer' | 'together';

/** A term and what it means, as in the rules. */
export interface Entry {
  readonly term: string;
  readonly detail: string;
}

/**
 * Every word a player can see or hear. Each language gives all of it:
 * a key missing from one of them, or one that only one of them has, fails the type check.
 * Numbers are passed as numbers, so each language writes and counts them by its own rules.
 */
export interface Dictionary {
  /** The language's name for itself, shown on the switch. */
  readonly name: string;
  readonly document: { readonly title: string; readonly description: string };
  readonly brand: string;

  readonly languageSwitch: {
    readonly label: string;
    /** Read out after the switch. */
    readonly changed: string;
  };

  readonly categories: Readonly<Record<Category, string>>;
  readonly notes: Readonly<Record<NotedCategory, string>>;
  readonly faces: Readonly<Record<Face, string>>;
  /** How each kind of game is named in the high scores. */
  readonly modes: Readonly<Record<ScoreMode, string>>;
  readonly computer: string;
  readonly player: (place: number) => string;
  readonly points: (n: number) => string;
  readonly round: (round: number, rounds: number) => string;

  readonly tools: {
    readonly rules: string;
    readonly highScores: string;
    readonly settings: string;
    readonly menu: string;
    readonly close: string;
    readonly soundOn: string;
    readonly soundOff: string;
  };

  readonly menu: {
    readonly tagline: string;
    readonly resume: string;
    readonly resumeDetail: (round: number, rounds: number, names: readonly string[]) => string;
    readonly newGame: string;
    readonly modes: Readonly<Record<MenuMode, string>>;
    readonly level: string;
    readonly levels: Readonly<Record<Level, string>>;
    readonly levelNotes: Readonly<Record<Level, string>>;
    readonly yourName: string;
    readonly addPlayer: string;
    readonly removePlayer: string;
    readonly start: string;
    readonly replacesSaved: string;
    readonly bestScores: string;
    readonly more: string;
  };

  readonly game: {
    readonly tools: string;
    readonly yourTurn: string;
    readonly computerTurn: string;
    readonly turnOf: (name: string) => string;
    /**
     * The round, then whose turn it is (or only the round once the game is over).
     * A narrow screen breaks the line only between the parts.
     */
    readonly roundAndTurn: (round: number, rounds: number, turn: string | null) => readonly string[];
    readonly roll: (dice: number) => string;
    readonly finishTurn: string;
    readonly rolling: string;
    readonly chooseScore: string;
    readonly allHeld: string;
    /** The part in bold, then the rest. */
    readonly rollsLeft: (left: number, rolls: number) => readonly [string, string];
    readonly dice: string;
    readonly die: (place: number, held: boolean, face: string | null) => string;
    readonly held: string;
  };

  readonly card: {
    readonly region: string;
    readonly table: string;
    readonly title: string;
    readonly take: (category: string) => string;
    readonly open: string;
    readonly best: (score: number) => string;
  };

  /** Read out by screen readers as the game goes on. */
  readonly news: {
    readonly rolled: (name: string, faces: readonly string[], left: number) => string;
    readonly scored: (name: string, points: number, category: string) => string;
    readonly next: (name: string) => string;
  };

  readonly over: {
    readonly solo: (points: number) => string;
    readonly tie: (points: number) => string;
    readonly computerWins: (margin: number) => string;
    readonly youWin: (margin: number) => string;
    readonly playerWins: (name: string, margin: number) => string;
    readonly newBest: string;
    readonly highScores: string;
    readonly again: string;
    readonly mainMenu: string;
  };

  readonly scores: {
    readonly title: string;
    readonly note: string;
    readonly clear: (count: number) => string;
    readonly keep: string;
    readonly clearMine: string;
    readonly place: string;
    readonly name: string;
    readonly game: string;
    readonly date: string;
    readonly score: string;
    readonly placeValue: (place: number) => string;
    /** The day a score was made, from a local timestamp such as 2026-12-23T18:05. */
    readonly dateValue: (timestamp: string) => string;
  };

  readonly settings: {
    readonly title: string;
    readonly sound: string;
    readonly volume: string;
    readonly lessMotion: string;
    readonly lessMotionNote: string;
  };

  readonly gameMenu: {
    readonly title: string;
    readonly startAgain: string;
    readonly confirmRestart: string;
    readonly mainMenu: string;
    readonly saved: string;
  };

  readonly rules: {
    readonly title: string;
    readonly intro: readonly string[];
    readonly categoriesTitle: string;
    readonly categories: readonly Entry[];
    readonly after: string;
    readonly keysTitle: string;
    readonly keys: readonly Entry[];
  };
}

/** A language's words, written with that language's number rules. */
export type Translation = (format: Format) => Dictionary;
