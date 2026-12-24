import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { GameState } from '../src/engine/index.ts';
import { ROUND_EIGHT, openMoment } from './moment.ts';

/** A browser set to Brazilian Portuguese, as on Gui's parents' computer. */
test.use({ locale: 'pt-BR' });

const dice = (page: Page) => page.getByRole('button', { name: /^Dado \d/ });
const loose = (page: Page) => page.getByRole('button', { name: /^Dado \d, / });
const held = (page: Page) => page.getByRole('button', { name: /^Dado \d fixo/ });
const openScores = (page: Page) => page.getByRole('button', { name: /^Marcar em / });
const roll = (page: Page) => page.getByRole('button', { name: /^Lançar \d dados?$/ });
const status = (page: Page) => page.getByRole('status');

/** The round-eight game, with a person's name that reads well in Portuguese. */
const RODADA_OITO: GameState = { ...ROUND_EIGHT, players: [{ kind: 'human', name: 'Ana' }, ROUND_EIGHT.players[1]!] };

/** The last turn of a game against the computer, which ends it. */
function lastTurn(): GameState {
  const full = (card: GameState['cards'][number], open: boolean) =>
    Object.fromEntries(
      Object.entries(card).map(([k, v]) => [k, k === 'chance' && open ? null : (v ?? 5 * Number(k === 'chance'))]),
    );
  const [mine, theirs] = RODADA_OITO.cards;
  return {
    ...RODADA_OITO,
    round: 13,
    current: 1,
    dice: [1, 2, 2, 4, 6],
    cards: [full(mine!, false), full(theirs!, true)] as unknown as GameState['cards'],
  };
}

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
});

test('a first visit follows the browser, and a few turns read in Portuguese', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  await expect(page).toHaveTitle('Ivory · Jogo de dados');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /^Jogo de dados para 1 a 4 jogadores/);
  await expect(page.getByText('Cinco dados, quatro lances, treze rodadas.')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Idioma' }).getByRole('button', { name: 'Português' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  for (const mode of ['Individual', 'Computador', 'Em grupo']) await expect(page.getByRole('radio', { name: mode })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Seu nome' })).toHaveValue('Jogador 1');
  await page.getByRole('textbox', { name: 'Seu nome' }).fill('Ana');
  await page.getByRole('button', { name: 'Começar' }).click();

  for (let round = 1; round <= 3; round++) {
    await expect(page.getByText(`Rodada ${round} de 13, sua vez`)).toBeVisible();
    await expect(roll(page)).toHaveText('Lançar 5 dados');
    await roll(page).click();
    await expect(openScores(page)).toHaveCount(14 - round);
    await expect(page.locator('.left strong')).toHaveText('Restam 3');
    await expect(page.locator('.left')).toContainText('Restam 3 de 4 lances');
    await expect(status(page)).toHaveText(/^Ana tirou (um|dois|três|quatro|cinco|seis)(, \S+)* e \S+\. Restam 3 lances\.$/);
    if (round === 1) {
      await loose(page).first().click();
      await expect(held(page)).toHaveCount(1);
      await expect(page.locator('.die-label')).toHaveText('Fixo');
      await expect(roll(page)).toHaveText('Lançar 4 dados');
    }
    await openScores(page).last().click();
    await expect(status(page)).toHaveText(/^Ana marcou \d+ pontos? em .+\.$/);
  }
  const card = page.locator('.scorecard');
  await expect(card.getByRole('columnheader').first()).toHaveText('Cartela');
  for (const name of ['Uns', 'Trinca', 'Quadra', 'Full house', 'Sequência baixa', 'Sequência alta', 'Ivory', 'Chance']) {
    await expect(card.getByRole('rowheader', { name: new RegExp(`^${name}`) })).toHaveCount(1);
  }
  await expect(card.getByText('Casas contornadas estão livres')).toHaveCount(0);
  await roll(page).click();
  await expect(card.getByText('Casas contornadas estão livres')).toBeVisible();
});

test('the switch changes every word at once, keeps the game, and is remembered', async ({ page }) => {
  await openMoment(page, RODADA_OITO);
  await expect(openScores(page)).toHaveCount(6);
  await expect(page.getByText('Rodada 8 de 13, sua vez')).toBeVisible();
  const before = await dice(page).evaluateAll((all) => all.map((die) => die.getAttribute('aria-label')));
  expect(before[0]).toMatch(/^Dado 1 fixo, cinco$/);

  await page.getByRole('button', { name: 'Menu' }).click();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  const language = menu.getByRole('group', { name: 'Idioma' });
  await expect(language.getByRole('button', { name: 'English' })).toHaveAttribute('lang', 'en');
  // The keyboard works it like any other button.
  await language.getByRole('button', { name: 'English' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle('Ivory · Dice game');
  await expect(status(page)).toHaveText('The game is now in English.');
  await expect(menu.getByRole('heading', { name: 'Menu' })).toBeVisible();
  await expect(menu.getByRole('group', { name: 'Language' }).getByRole('button', { name: 'English' })).toBeFocused();
  await expect(menu.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
  await expect(menu.getByRole('button', { name: 'Main menu' })).toBeVisible();
  await page.keyboard.press('Escape');

  // The same game, the same dice, now in English.
  await expect(page.getByText('Round 8 of 13, your turn')).toBeVisible();
  await expect(openScores(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Score in / })).toHaveCount(6);
  const after = await page.getByRole('button', { name: /^Die \d/ }).evaluateAll((all) => all.map((die) => die.getAttribute('aria-label')));
  expect(after[0]).toBe('Die 1 held, five');
  await expect(page.getByText('Computer', { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('button', { name: /^Continue your game/ })).toContainText('Round 8 of 13, Ana and Computer');
  await page.getByRole('group', { name: 'Language' }).getByRole('button', { name: 'Português' }).click();
  await expect(page.getByRole('button', { name: /^Continuar a partida/ })).toContainText('Rodada 8 de 13, Ana e Computador');
  await expect(page).toHaveTitle('Ivory · Jogo de dados');
});

test('a default name follows the language, a typed one stays', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: 'Em grupo' }).check();
  await expect(page.getByRole('textbox').nth(0)).toHaveValue('Jogador 1');
  await expect(page.getByRole('textbox').nth(1)).toHaveValue('Jogador 2');
  await page.getByRole('textbox').nth(0).fill('Ana');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('textbox').nth(0)).toHaveValue('Ana');
  await expect(page.getByRole('textbox').nth(1)).toHaveValue('Player 2');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByText("Round 1 of 13, Ana's turn")).toBeVisible();
});

test('an English browser can switch to Portuguese from the menu', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-US', serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  const switcher = page.getByRole('group', { name: 'Language' });
  await expect(switcher).toBeVisible();
  await switcher.getByRole('button', { name: 'Português' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  await expect(page.getByRole('button', { name: 'Começar' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Começar' })).toBeVisible();
  await context.close();
});

test('the end of a game and the high scores read in Portuguese', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openMoment(page, lastTurn());
  const result = page.getByRole('dialog').getByRole('heading', { level: 2 });
  await expect(result).toHaveText(/^(O computador venceu|Você venceu) por \d+ pontos?$|^Empate com \d+ pontos$/, {
    timeout: 20_000,
  });
  await expect(page.getByRole('dialog').getByRole('heading', { level: 3 })).toHaveText('Recordes');
  await expect(page.getByRole('button', { name: 'Jogar de novo' })).toBeFocused();
  await page.getByRole('button', { name: 'Menu principal' }).click();
  await page.getByRole('button', { name: 'Recordes' }).click();
  const scores = page.getByRole('dialog', { name: 'Recordes' });
  await expect(scores.getByRole('columnheader')).toHaveText(['Lugar', 'Nome', 'Modo', 'Data', 'Pontos']);
  await expect(scores.getByRole('row').nth(1).getByRole('cell').first()).toHaveText('1º');
  await expect(scores.getByText('Ivory antigo').first()).toBeVisible();
  await expect(scores.getByText('01/08/2023')).toBeVisible();
});

test('works offline in Portuguese after the first visit', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: 'http://localhost:4319', serviceWorkers: 'allow', locale: 'pt-BR' });
  const page = await context.newPage();
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  await page.getByRole('button', { name: 'Começar' }).click();
  await expect(dice(page)).toHaveCount(5);
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: 'Menu' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Main menu' })).toBeVisible();
  await context.close();
});

/** Nothing is cut off, spills over or wraps where it should not. */
async function nothingSpills(page: Page) {
  const problems = await page.evaluate(() => {
    const found: string[] = [];
    const selectors = [
      // Rows are left out: their hit area reaches past them on purpose.
      '.bar', '.tools', '.tools button', '.act', '.roll', '.scorecard', '.category', '.foot',
      '.menu-card', '.menu-head', '.choice div', '.choice span', '.resume', '.names', '.count', '.links',
      '.language', '.panel-body', '.switch', '.choices', '.die-label', '.scores',
    ];
    for (const selector of selectors) {
      for (const element of document.querySelectorAll<HTMLElement>(selector)) {
        if (element.getClientRects().length === 0) continue;
        if (element.scrollWidth > element.clientWidth + 1) {
          found.push(`${selector} "${element.textContent?.slice(0, 40)}" is ${element.scrollWidth - element.clientWidth}px too wide`);
        }
      }
    }
    // Text kept to one line stays on one line.
    const oneLine = '.left strong, .bar .round span, .die-label, .tools button, .roll, .choice span, .language button, .category span, .resume span, .links button, .total .name';
    for (const element of document.querySelectorAll<HTMLElement>(oneLine)) {
      const range = document.createRange();
      range.selectNodeContents(element);
      const tops = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top / 4)));
      if (tops.size > 1) found.push(`"${element.textContent}" wraps onto ${tops.size} lines`);
    }
    // Labels under dice held side by side stay apart.
    const labels = [...document.querySelectorAll('.die-label')].map((label) => label.getBoundingClientRect());
    for (const [i, a] of labels.entries()) {
      for (const b of labels.slice(i + 1)) {
        if (a.left < b.right + 2 && b.left < a.right + 2 && a.top < b.bottom && b.top < a.bottom) found.push('two held labels touch');
      }
    }
    if (document.documentElement.scrollWidth > window.innerWidth) found.push('the page scrolls sideways');
    return found;
  });
  expect(problems).toEqual([]);
}

const SIZES = {
  'small phone on its side': { width: 640, height: 360 },
  'phone on its side': { width: 844, height: 390 },
  'small phone': { width: 360, height: 640 },
  phone: { width: 390, height: 844 },
  tablet: { width: 820, height: 1180 },
  '1024x768': { width: 1024, height: 768 },
  '1280x720': { width: 1280, height: 720 },
  '1280x800': { width: 1280, height: 800 },
  '1366x768': { width: 1366, height: 768 },
  '1440x900': { width: 1440, height: 900 },
  '1920x1080': { width: 1920, height: 1080 },
};

for (const [name, viewport] of Object.entries(SIZES)) for (const locale of ['pt-BR', 'en-US']) {
  test(`the words fit: ${locale}, ${name}`, async ({ browser }) => {
    const context = await browser.newContext({ locale, viewport, serviceWorkers: 'block' });
    const page = await context.newPage();
    await page.goto('/');
    await nothingSpills(page);
    await page.getByRole('radio').nth(1).check();
    await nothingSpills(page);
    await page.goto('/');
    await openMoment(page, { ...RODADA_OITO, holds: [false, false, false, false, false] });
    await expect(page.locator('.take')).toHaveCount(6);
    // Hold the two fives, side by side in the tray.
    for (const count of [1, 2]) {
      await page.locator('.die:not(.held)').first().click();
      await expect(page.locator('.die.held')).toHaveCount(count);
    }
    await nothingSpills(page);
    const card = page.locator('.scorecard');
    // Small phones and phones on their side scroll the card, in English too; elsewhere the whole card shows.
    if (!name.includes('side') && name !== 'small phone') {
      const { content, visible } = await card.evaluate((el) => ({ content: el.scrollHeight, visible: el.clientHeight }));
      expect(content).toBeLessThanOrEqual(visible);
    }
    for (const row of await card.getByRole('row').all()) {
      const box = (await row.boundingBox())!;
      const label = (await row.locator('> :first-child').boundingBox())!;
      expect(label.height).toBeLessThanOrEqual(box.height);
    }
    const button = (await page.locator('.roll').boundingBox())!;
    expect(button.y + button.height).toBeLessThanOrEqual(viewport.height);
    await page.locator('.tools button').last().click();
    await nothingSpills(page);
    await context.close();
  });
}

test('no accessibility problems in Portuguese', async ({ page }) => {
  const check = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${where}: ${v.id} ${v.nodes[0]!.html} ${v.nodes[0]!.failureSummary}`)).toEqual([]);
  };
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await check('início');
  for (const name of ['Recordes', 'Regras', 'Ajustes']) {
    await page.getByRole('button', { name, exact: true }).click();
    await check(name);
    await page.getByRole('button', { name: 'Fechar' }).click();
  }
  await openMoment(page, RODADA_OITO);
  await expect(openScores(page)).toHaveCount(6);
  await check('partida');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await check('menu');
});

for (const locale of ['pt-BR', 'en-US']) {
  test(`no accessibility problems at the end of a game: ${locale}`, async ({ browser }) => {
    const context = await browser.newContext({ locale, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const page = await context.newPage();
    await openMoment(page, lastTurn());
    await expect(page.locator('html')).toHaveAttribute('lang', locale === 'en-US' ? 'en' : 'pt-BR');
    await expect(page.getByRole('button', { name: locale === 'en-US' ? 'Play again' : 'Jogar de novo' })).toBeVisible({
      timeout: 20_000,
    });
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id} ${v.nodes[0]!.html} ${v.nodes[0]!.failureSummary}`)).toEqual([]);
    await context.close();
  });
}
