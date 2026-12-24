import type { Page } from '@playwright/test';
import { CATEGORIES, type Card, type GameState } from '../src/engine/index.ts';

const card = (scores: (number | null)[]) =>
  Object.fromEntries(CATEGORIES.map((category, i) => [category, scores[i]])) as unknown as Card;
const _ = null;

/** Round 8, one roll left, two fives held, a full house on the table. */
export const ROUND_EIGHT: GameState = {
  version: 1,
  players: [
    { kind: 'human', name: 'You' },
    { kind: 'computer', name: 'Computer', level: 'hard' },
  ],
  cards: [
    card([3, _, 9, 12, _, 18, _, 22, _, 30, 0, _, _]),
    card([_, 6, 12, _, 15, 24, 23, _, 25, _, _, _, 21]),
  ],
  current: 0,
  round: 8,
  status: 'playing',
  dice: [5, 2, 5, 5, 2],
  holds: [true, false, true, false, false],
  rollsUsed: 3,
  random: [11, 22, 33, 44],
};

/** Opens the page with this game saved, and continues it. */
export async function openMoment(page: Page, game: GameState = ROUND_EIGHT) {
  await page.addInitScript((text) => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', 'yes');
      localStorage.setItem('ivory.game.v1', text);
    }
  }, JSON.stringify(game));
  await page.goto('/');
  // The resume button, whatever language the page is in.
  await page.locator('button.resume').click();
}
