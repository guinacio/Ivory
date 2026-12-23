import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { GameState } from '../src/engine/index.ts';
import { ROUND_EIGHT, openMoment } from './moment.ts';

const dice = (page: Page) => page.getByRole('button', { name: /^Die \d/ });
const openScores = (page: Page) => page.getByRole('button', { name: /^Score \d+ points? in/ });
const roll = (page: Page) => page.getByRole('button', { name: /^Roll/ });
const values = (page: Page) => dice(page).evaluateAll((all) => all.map((die) => die.getAttribute('aria-label')));

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
});

async function choose(page: Page, mode: string, names: string[] = []) {
  await page.goto('/');
  await page.getByRole('radio', { name: mode }).check();
  for (const [i, name] of names.entries()) await page.getByRole('textbox').nth(i).fill(name);
}

test('a full solo game with only the keyboard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('textbox').focus();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('Ana');
  await page.keyboard.press('Enter');
  for (let round = 1; round <= 13; round++) {
    await expect(page.getByText(`Round ${round} of 13`)).toBeVisible();
    await page.keyboard.press('Space');
    await expect(openScores(page)).toHaveCount(14 - round);
    if (round === 1) {
      const before = await values(page);
      await page.keyboard.press('2');
      await expect(dice(page).nth(1)).toHaveAccessibleName(/held/);
      await page.keyboard.press('Space');
      await expect(page.getByText('2 rolls left')).toBeVisible();
      await expect(openScores(page)).toHaveCount(13);
      expect((await values(page))[1]).toBe(before[1]!.replace(',', ' held,'));
    }
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.take:focus')).toHaveCount(1);
    await page.keyboard.press('Enter');
  }
  const over = page.getByRole('dialog');
  await expect(over.getByRole('heading', { name: /^You scored \d+/ })).toBeVisible();
  await expect(over.getByRole('button', { name: 'Play again' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Round 1 of 13')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'High scores' }).click();
  await expect(page.getByRole('rowheader', { name: 'Ana' })).toHaveCount(1);
});

test('a full game against the computer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await choose(page, 'Computer');
  await page.getByRole('radio', { name: 'Hard' }).check();
  await page.getByRole('button', { name: 'Start' }).click();
  for (let round = 1; round <= 13; round++) {
    await expect(page.getByText(`Round ${round} of 13, your turn`)).toBeVisible();
    await roll(page).click();
    await openScores(page).first().click();
    const skip = page.getByRole('button', { name: 'Finish its turn' });
    await expect(skip).toBeVisible();
    await skip.click();
  }
  await expect(page.getByRole('dialog').getByRole('heading')).toHaveText([
    /wins? by \d+ points?|tie at/,
    'High scores',
  ]);
});

test('the computer plays its turn in the open', async ({ page }) => {
  await openMoment(page);
  await page.getByRole('button', { name: 'Score 25 points in Full house' }).click();
  await expect(page.getByText("computer's turn")).toBeVisible();
  await expect(openScores(page)).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText(/^Computer rolled .* 3 rolls left\.$/, { timeout: 15_000 });
  await expect(page.getByText('Round 9 of 13, your turn')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('status')).toHaveText(/^Computer scored/);
});

test('pass and play names each player', async ({ page }) => {
  await choose(page, 'Pass and play', ['Ana', 'Léo']);
  await page.getByRole('button', { name: 'Add a player' }).click();
  await page.getByRole('textbox').nth(2).fill('Bia');
  await page.getByRole('button', { name: 'Start' }).click();
  for (const name of ['Ana', 'Léo', 'Bia']) {
    await expect(page.getByText(`Round 1 of 13, ${name}'s turn`)).toBeVisible();
    await roll(page).click();
    await openScores(page).last().click();
  }
  await expect(page.getByText("Round 2 of 13, Ana's turn")).toBeVisible();
});

test('a reload keeps the dice, the holds and the card', async ({ page }) => {
  await openMoment(page);
  await expect(openScores(page)).toHaveCount(6);
  await dice(page).nth(3).click();
  const before = await values(page);
  await page.reload();
  await page.getByRole('button', { name: /Continue your game/ }).click();
  await expect(openScores(page)).toHaveCount(6);
  expect(await values(page)).toEqual(before);
  expect(before[3]).toBe('Die 4 held, five');
});

test('the dice show nothing until they settle', async ({ page }) => {
  await openMoment(page);
  await expect(openScores(page)).toHaveCount(6);
  await roll(page).click();
  await expect(openScores(page)).toHaveCount(0);
  await expect(dice(page).first()).toHaveAccessibleName('Die 1, not rolled');
  await expect(openScores(page)).toHaveCount(6);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ivory.game.v1')!) as GameState);
  const names = ['one', 'two', 'three', 'four', 'five', 'six'];
  expect(await values(page)).toEqual(
    saved.dice!.map((face, i) => `Die ${i + 1}${saved.holds[i] ? ' held' : ''}, ${names[face - 1]}`),
  );
});

test('flat dice take over without WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith('webgl') ? null : Reflect.apply(original, this, [type, ...rest]);
    } as typeof original;
  });
  await openMoment(page);
  await expect(page.locator('.flat-die')).toHaveCount(5);
  await dice(page).nth(3).click();
  await expect(dice(page).nth(3)).toHaveAccessibleName('Die 4 held, five');
  await roll(page).click();
  await expect(openScores(page)).toHaveCount(6);
});

test('flat dice take over if WebGL stops', async ({ page }) => {
  await openMoment(page);
  await expect(dice(page)).toHaveCount(5);
  await page.evaluate(() => {
    document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
  });
  await expect(page.locator('.flat-die')).toHaveCount(5);
});

test('the old leaderboard is listed, and clearing keeps it', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'ivory.scores.v1',
      JSON.stringify([{ name: 'Ana', score: 300, date: '2026-12-01T10:00', mode: 'solo' }]),
    );
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'High scores' }).click();
  const names = page.getByRole('dialog').getByRole('rowheader');
  await expect(names).toHaveText(['Ana', 'Larissa', 'Guilherme', 'estagiário']);
  await page.getByRole('button', { name: 'Clear my scores' }).click();
  await page.getByRole('button', { name: 'Clear 1 score' }).click();
  await expect(names).toHaveText(['Larissa', 'Guilherme', 'estagiário']);
});

test('works offline after the first visit', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: 'http://localhost:4319', serviceWorkers: 'allow' });
  const page = await context.newPage();
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(dice(page)).toHaveCount(5);
  await context.close();
});

for (const [name, viewport] of Object.entries({
  phone: { width: 390, height: 844 },
  'small phone': { width: 360, height: 640 },
  'phone on its side': { width: 844, height: 390 },
  tablet: { width: 820, height: 1180 },
  laptop: { width: 1280, height: 720 },
})) {
  test(`everything fits: ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openMoment(page);
    await expect(openScores(page)).toHaveCount(6);
    const button = (await roll(page).boundingBox())!;
    expect(button.y + button.height).toBeLessThanOrEqual(viewport.height);
    expect(button.height).toBeGreaterThanOrEqual(44);
    for (const die of await dice(page).all()) {
      const box = (await die.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
      expect(box.y).toBeGreaterThanOrEqual(-1);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(34);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
    // Each die is really the thing under its own centre.
    for (let i = 0; i < 5; i++) await dice(page).nth(i).click();
  });
}

test('no accessibility problems on any screen', async ({ page }) => {
  const check = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${where}: ${v.id} ${v.nodes[0]!.html} ${v.nodes[0]!.failureSummary}`)).toEqual([]);
  };
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await check('start');
  for (const name of ['High scores', 'Rules', 'Settings']) {
    await page.getByRole('button', { name, exact: true }).click();
    await check(name);
    await page.getByRole('button', { name: 'Close' }).click();
  }
  await openMoment(page, { ...ROUND_EIGHT });
  await expect(openScores(page)).toHaveCount(6);
  await check('game');
  await page.getByRole('button', { name: 'Menu' }).click();
  await check('menu');
});
