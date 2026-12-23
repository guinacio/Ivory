import type { Dice, Holds, Seed } from '../engine/index.ts';

/** What the table should show. Always taken from the engine. */
export interface DiceView {
  readonly dice: Dice;
  readonly holds: Holds;
}

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Where a die sits on screen once it is at rest, in CSS pixels. */
export interface DieAnchor {
  readonly box: Rect;
  /** Centre of the label under the die. */
  readonly labelX: number;
  readonly labelY: number;
}

/** Shows dice and says when they have settled. It never decides a result. */
export interface DiceStage {
  /** `safe` is the part of the canvas that must contain all the dice. */
  resize(width: number, height: number, safe: Rect): void;
  /** Show the dice at once, without movement. null puts all five in the tray to wait. */
  place(view: DiceView | null): void;
  /** Throw every die that is not held. Resolves when they have settled. */
  throwDice(view: DiceView, seed: Seed): Promise<void>;
  /** Slide dice between the table and the tray. null collects all five in the tray. */
  arrange(view: DiceView | null): Promise<void>;
  /** Jump to the end of whatever is moving. */
  finish(): void;
  setReducedMotion(reduced: boolean): void;
  anchors(): DieAnchor[];
  dispose(): void;
}

export interface StageEvents {
  /** A die hit the table. Strength is 0 to 1. */
  onKnock(strength: number): void;
  /** The 3D view stopped working and the flat dice should take over. */
  onLost(): void;
}
