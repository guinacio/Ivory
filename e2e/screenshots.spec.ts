import { expect, test, type Page } from '@playwright/test';
import type { GameState } from '../src/engine/index.ts';
import { ROUND_EIGHT, openMoment } from './moment.ts';

/**
 * Pictures of each screen in both languages, to look at by eye.
 * Runs only when asked: SCREENSHOTS=/tmp/ivory-i18n npm run test:e2e -- screenshots
 */
const folder = process.env.SCREENSHOTS;
test.skip(!folder, 'Set SCREENSHOTS to a folder to take the pictures');

const GAME: GameState = { ...ROUND_EIGHT, players: [{ kind: 'human', name: 'Ana' }, ROUND_EIGHT.players[1]!] };

function lastTurn(): GameState {
  const full = (card: GameState['cards'][number], open: boolean) =>
    Object.fromEntries(
      Object.entries(card).map(([k, v]) => [k, k === 'chance' && open ? null : (v ?? 5 * Number(k === 'chance'))]),
    );
  const [mine, theirs] = GAME.cards;
  return {
    ...GAME,
    round: 13,
    current: 1,
    dice: [1, 2, 2, 4, 6],
    cards: [full(mine!, false), full(theirs!, true)] as unknown as GameState['cards'],
  };
}

const SIZES = {
  laptop: { width: 1280, height: 720 },
  'laptop-1366': { width: 1366, height: 768 },
  'phone-landscape': { width: 640, height: 360 },
  phone: { width: 390, height: 844 },
};

const shot = (page: Page, name: string) => page.screenshot({ path: `${folder}/${name}.png` });

for (const locale of ['en-US', 'pt-BR']) {
  const tag = locale === 'en-US' ? 'en' : 'pt-BR';
  for (const [size, viewport] of Object.entries(SIZES)) {
    test(`${tag} ${size}`, async ({ browser }) => {
      const context = await browser.newContext({ locale, viewport, serviceWorkers: 'block', reducedMotion: 'reduce' });
      const page = await context.newPage();
      await page.goto('/');
      await page.getByRole('radio').nth(1).check();
      await page.waitForTimeout(600);
      await shot(page, `${tag}-${size}-menu`);

      await openMoment(page, GAME);
      await expect(page.locator('.take')).toHaveCount(6);
      await page.waitForTimeout(800);
      await shot(page, `${tag}-${size}-game`);
      await page.locator('.scorecard').screenshot({ path: `${folder}/${tag}-${size}-scorecard.png` });

      await page.locator('.tools button').last().click();
      await expect(page.locator('dialog[open]')).toBeVisible();
      await page.waitForTimeout(300);
      await shot(page, `${tag}-${size}-game-menu`);
      await page.keyboard.press('Escape');
      await expect(page.locator('dialog[open]')).toHaveCount(0);

      await page.locator('.tools button').first().click();
      await expect(page.locator('dialog[open]')).toBeVisible();
      await page.waitForTimeout(300);
      await shot(page, `${tag}-${size}-rules`);
      await context.close();

      const over = await browser.newContext({ locale, viewport, serviceWorkers: 'block', reducedMotion: 'reduce' });
      const end = await over.newPage();
      await openMoment(end, lastTurn());
      await expect(end.locator('dialog.over')).toBeVisible({ timeout: 20_000 });
      await end.waitForTimeout(400);
      await shot(end, `${tag}-${size}-game-over`);
      await over.close();
    });
  }
}
