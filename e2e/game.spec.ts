import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { GameState } from '../src/engine/index.ts';
import { ROUND_EIGHT, openMoment } from './moment.ts';

const dice = (page: Page) => page.getByRole('button', { name: /^Die \d/ });
const openScores = (page: Page) => page.getByRole('button', { name: /^Score in / });
const roll = (page: Page) => page.getByRole('button', { name: /^Roll/ });
const values = (page: Page) => dice(page).evaluateAll((all) => all.map((die) => die.getAttribute('aria-label')!));
const held = (page: Page) => page.getByRole('button', { name: /^Die \d held/ });
const loose = (page: Page, face = '') => page.getByRole('button', { name: new RegExp(`^Die \\d, ${face}`) });

/** The game shows flat dice in a browser like this. */
const withoutWebGL = (page: Page) =>
  page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith('webgl') ? null : Reflect.apply(original, this, [type, ...rest]);
    } as typeof original;
  });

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
      const face = (await values(page))[1]!.split(', ')[1]!;
      await page.keyboard.press('2');
      await expect(held(page)).toHaveAccessibleName(`Die 1 held, ${face}`);
      await page.keyboard.press('Space');
      await expect(page.getByText('2 rolls left')).toBeVisible();
      await expect(openScores(page)).toHaveCount(13);
      await expect(held(page)).toHaveAccessibleName(`Die 1 held, ${face}`);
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
  await page.getByRole('button', { name: 'Score in Full house' }).click();
  await expect(page.getByText("computer's turn")).toBeVisible();
  await expect(openScores(page)).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText(/^Computer rolled .* 3 rolls left\.$/, { timeout: 15_000 });
  await expect(page.getByText('Round 9 of 13, your turn')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('status')).toHaveText(/^Computer scored/);
});

test('the card shows a number only once it is scored', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  await openMoment(page, { ...ROUND_EIGHT, players: [ROUND_EIGHT.players[0]!], cards: [ROUND_EIGHT.cards[0]!] });
  await expect(openScores(page)).toHaveCount(6);
  for (const [category, name] of [
    ['twos', 'Twos'],
    ['fives', 'Fives'],
    ['threeOfAKind', 'Three of a kind'],
    ['fullHouse', 'Full house'],
    ['ivory', 'Ivory'],
    ['chance', 'Chance'],
  ]) {
    const row = page.locator(`[data-category=${category}]`);
    await expect(row.getByRole('cell')).toHaveText('');
    await expect(row.getByRole('button')).toHaveAccessibleName(`Score in ${name}`);
    await expect(row.getByRole('button')).toHaveAccessibleDescription('');
    // No row stands out as the one to take.
    await expect(row).toHaveClass(/^row open\s+live$/);
  }
  // A row that pays nothing can be taken too, here by touch and on its name.
  const ivory = page.locator('[data-category=ivory]');
  await ivory.tap({ position: { x: 10, y: 20 } });
  await expect(ivory.getByRole('cell')).toHaveText('0');
  await expect(page.getByText('Round 9 of 13')).toBeVisible();
  await context.close();
});

test('a pencil is heard when a score is written, unless the sound is off', async ({ page }) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      document.documentElement.dataset.noises = String(Number(document.documentElement.dataset.noises ?? 0) + 1);
      return start.apply(this, args);
    };
  });
  const noises = () => page.evaluate(() => Number(document.documentElement.dataset.noises ?? 0));
  const solo = { ...ROUND_EIGHT, players: [ROUND_EIGHT.players[0]!], cards: [ROUND_EIGHT.cards[0]!] };
  await openMoment(page, solo);
  await expect(openScores(page)).toHaveCount(6);
  // Loading a game and drawing the card again are silent.
  await page.getByRole('button', { name: 'Rules' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 800 });
  expect(await noises()).toBe(0);
  await openScores(page).first().click();
  await expect(page.getByText('Round 9 of 13')).toBeVisible();
  expect(await noises()).toBe(3); // Three strokes.

  await page.evaluate((text) => localStorage.setItem('ivory.game.v1', text), JSON.stringify(solo));
  await page.reload();
  await page.getByRole('button', { name: /Continue your game/ }).click();
  await page.getByRole('button', { name: 'Sound on' }).click();
  await openScores(page).first().click();
  await expect(page.getByText('Round 9 of 13')).toBeVisible();
  expect(await noises()).toBe(0);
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
  await loose(page, 'five').click();
  await expect(held(page)).toHaveCount(3);
  const before = await values(page);
  await page.reload();
  await page.getByRole('button', { name: /Continue your game/ }).click();
  await expect(openScores(page)).toHaveCount(6);
  expect(await values(page)).toEqual(before);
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
  expect((await values(page)).map((name) => name.replace(/^Die \d/, '')).sort()).toEqual(
    saved.dice!.map((face, i) => `${saved.holds[i] ? ' held' : ''}, ${names[face - 1]}`).sort(),
  );
});

test('flat dice take over without WebGL', async ({ page }) => {
  await withoutWebGL(page);
  await openMoment(page);
  await expect(page.locator('.flat-die')).toHaveCount(5);
  await loose(page, 'five').click();
  await expect(held(page)).toHaveCount(3);
  await roll(page).click();
  await expect(openScores(page)).toHaveCount(6);
});

for (const kind of ['3D', 'flat']) {
  test(`held dice are sorted, and everything counts from the left: ${kind} dice`, async ({ page }) => {
    if (kind === 'flat') await withoutWebGL(page);
    await openMoment(page, { ...ROUND_EIGHT, dice: [6, 1, 4, 3, 3], holds: [false, false, false, false, false] });
    await expect(page.locator('.flat-die')).toHaveCount(kind === 'flat' ? 5 : 0);
    await expect(openScores(page)).toHaveCount(6);
    /** Buttons, names and focus order all follow the picture. */
    const inScreenOrder = async () => {
      const seen = await dice(page).evaluateAll((all) =>
        all.map((die) => {
          const box = die.getBoundingClientRect();
          return { name: die.getAttribute('aria-label')!, x: box.x + box.width / 2 };
        }),
      );
      expect(seen.map(({ name }) => name.slice(0, 5))).toEqual(['Die 1', 'Die 2', 'Die 3', 'Die 4', 'Die 5']);
      expect(seen.map(({ x }) => x)).toEqual(seen.map(({ x }) => x).sort((a, b) => a - b));
    };
    const heldFaces = async () => (await values(page)).flatMap((name) => / held, (.*)/.exec(name)?.[1] ?? []);
    await inScreenOrder();

    // The focus stays on the die that was pressed, wherever it goes.
    await loose(page, 'six').focus();
    await page.keyboard.press('Space');
    await expect(held(page)).toHaveCount(1);
    await expect(page.locator('.die:focus')).toHaveAccessibleName(/held, six$/);
    await inScreenOrder();

    for (const face of ['three', 'one']) {
      await loose(page, face).first().click();
      await inScreenOrder();
    }
    await expect.poll(heldFaces).toEqual(['one', 'three', 'six']);

    // A number key takes the die at that place, counted from the left.
    const place = (await values(page)).findIndex((name) => name.endsWith(', four') && !name.includes('held')) + 1;
    await page.keyboard.press(String(place));
    await expect.poll(heldFaces).toEqual(['one', 'three', 'four', 'six']);
    await loose(page).click();
    await expect.poll(() => values(page)).toEqual([
      'Die 1 held, one',
      'Die 2 held, three',
      'Die 3 held, three',
      'Die 4 held, four',
      'Die 5 held, six',
    ]);
    await inScreenOrder();
    await expect(page.locator('.die-label')).toHaveText(Array(5).fill('Held'));
    await page.keyboard.press('5');
    await expect.poll(heldFaces).toEqual(['one', 'three', 'three', 'four']);
  });
}

test('Space presses a focused die, but rolls after a mouse press', async ({ page }) => {
  await openMoment(page);
  await expect(openScores(page)).toHaveCount(6);
  await loose(page, 'five').focus();
  await page.keyboard.press('Space');
  await expect(held(page)).toHaveCount(3);
  await expect(page.getByText('1 roll left')).toBeVisible();
  await held(page).first().click();
  await page.keyboard.press('Space');
  await expect(page.getByText('No rolls left')).toBeVisible();
});

test('rolling from a score hands the focus to Roll', async ({ page }) => {
  await openMoment(page);
  await expect(openScores(page)).toHaveCount(6);
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.take:focus')).toHaveCount(1);
  await roll(page).dispatchEvent('click');
  await expect(page.locator('.roll')).toBeFocused();
});

test('the result stays open, and a panel left open does not come back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const full = (card: GameState['cards'][number], open: boolean) =>
    Object.fromEntries(Object.entries(card).map(([k, v]) => [k, k === 'chance' && open ? null : (v ?? 5 * Number(k === 'chance'))]));
  const [mine, theirs] = ROUND_EIGHT.cards;
  await openMoment(page, {
    ...ROUND_EIGHT,
    round: 13,
    current: 1,
    dice: [1, 2, 2, 4, 6],
    cards: [full(mine!, false), full(theirs!, true)] as unknown as GameState['cards'],
  });
  await page.getByRole('button', { name: 'Menu' }).click();
  const result = page.getByRole('heading', { name: /wins? by/ });
  await expect(result).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(result).toBeVisible();
  await page.getByRole('button', { name: 'Main menu' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByText('Round 1 of 13')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the game can be played before the 3D dice arrive', async ({ page }) => {
  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/stage-*.js', async (route) => {
    await gate;
    await route.continue();
  });
  await openMoment(page);
  await expect(page.locator('.flat-die')).toHaveCount(5);
  await loose(page, 'five').click();
  release();
  await expect(page.locator('.flat-die')).toHaveCount(0);
  await expect(held(page)).toHaveCount(3);
});

test('losing WebGL during a throw does not stop the game', async ({ page }) => {
  await openMoment(page);
  await expect(page.locator('.flat-die')).toHaveCount(0);
  await expect(openScores(page)).toHaveCount(6);
  await roll(page).click();
  await page.evaluate(() => {
    document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
  });
  await expect(page.locator('.flat-die')).toHaveCount(5);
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
  'small phone on its side': { width: 640, height: 360 },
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
    expect((await page.locator('.scorecard').boundingBox())!.height).toBeGreaterThan(200);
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
    for (const die of await dice(page).all()) await die.click({ trial: true });
    for (const count of [3, 4, 5]) {
      await loose(page).first().click();
      await expect(held(page)).toHaveCount(count);
    }
    for (const die of await dice(page).all()) await die.click({ trial: true });
  });
}

const FOUR_PLAYERS: GameState = {
  ...ROUND_EIGHT,
  players: ['Ana', 'Léo', 'Bia', 'Rui'].map((name) => ({ kind: 'human', name })),
  cards: [0, 1, 1, 1].map((i) => ROUND_EIGHT.cards[i]!),
};

for (const [name, viewport, game] of [
  ['1280x800', { width: 1280, height: 800 }, ROUND_EIGHT],
  ['1280x800 with four players', { width: 1280, height: 800 }, FOUR_PLAYERS],
  ['1280x720', { width: 1280, height: 720 }, ROUND_EIGHT],
  ['1366x768', { width: 1366, height: 768 }, ROUND_EIGHT],
  ['1024x768', { width: 1024, height: 768 }, ROUND_EIGHT],
  ['1440x900', { width: 1440, height: 900 }, ROUND_EIGHT],
  ['1920x1080', { width: 1920, height: 1080 }, ROUND_EIGHT],
  ['phone', { width: 390, height: 844 }, ROUND_EIGHT],
] as const) {
  test(`the whole scorecard shows without scrolling: ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openMoment(page, game);
    await expect(page.locator('.take')).toHaveCount(6);
    const card = page.locator('.scorecard');
    const { content, visible } = await card.evaluate((el) => ({ content: el.scrollHeight, visible: el.clientHeight }));
    expect(content).toBeLessThanOrEqual(visible);
    const frame = (await card.boundingBox())!;
    const rows = card.getByRole('row');
    await expect(rows).toHaveCount(14); // The totals and 13 categories.
    for (const row of await rows.all()) {
      const box = (await row.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(frame.y);
      expect(box.y + box.height).toBeLessThanOrEqual(Math.min(frame.y + frame.height, viewport.height));
      // Nothing spills out of a row onto the next one.
      const label = (await row.locator('> :first-child').boundingBox())!;
      expect(label.height).toBeLessThanOrEqual(box.height);
    }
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
