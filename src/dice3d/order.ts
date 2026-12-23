import type { Dice, Holds } from '../engine/index.ts';

/**
 * The dice in the tray from left to right: lowest value first, with no gaps.
 * Equal dice keep a fixed order. Without `holds`, all five are in the tray.
 * Kept apart from the 3D code, so the flat dice can use it without loading that.
 */
export function trayOrder(dice: Dice, holds?: Holds): number[] {
  return dice
    .map((_, die) => die)
    .filter((die) => !holds || holds[die])
    .sort((a, b) => dice[a]! - dice[b]! || a - b);
}
