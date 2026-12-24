import { signal } from '@preact/signals';
import { describe, expect, it, vi } from 'vitest';
import { createController } from '../src/app/controller.ts';
import type { Sounds } from '../src/audio/sounds.ts';
import type { DiceStage, DiceView } from '../src/dice3d/types.ts';
import { cardTotal, openCategories, type Player } from '../src/engine/index.ts';
import type { Store } from '../src/storage/index.ts';
import { CPU, HUMAN, SEED, memoryStore } from './helpers.ts';

function setup({ store = memoryStore() as Store, instant = true } = {}) {
  const sounds = Object.fromEntries(
    ['unlock', 'setVolume', 'knock', 'hold', 'score', 'ivory', 'finish'].map((name) => [name, vi.fn()]),
  ) as unknown as Sounds;
  const waits: (() => void)[] = [];
  const controller = createController({
    store,
    sounds,
    systemReducedMotion: signal(false),
    systemLanguage: signal('en'),
    newSeed: () => SEED,
    now: () => new Date(2026, 11, 23, 9, 0),
    wait: () => (instant ? Promise.resolve() : new Promise((resolve) => waits.push(resolve))),
  });
  return { controller, sounds, store, waits };
}
type Controller = ReturnType<typeof setup>['controller'];

const until = (check: () => boolean) => vi.waitFor(() => expect(check()).toBe(true), { timeout: 5000, interval: 1 });

async function playHuman(controller: Controller) {
  await until(() => controller.canAct.value || controller.game.value?.status === 'over');
  const game = controller.game.value!;
  if (game.status === 'over') return;
  controller.roll();
  await until(() => !controller.rolling.value);
  controller.score(openCategories(controller.game.value!.cards[game.current]!)[0]!);
}

/** A stage whose throws end when the test says so. */
function fakeStage() {
  const throws: { view: DiceView; land: () => void }[] = [];
  const stage: DiceStage = {
    resize: vi.fn(),
    place: vi.fn(),
    throwDice: (view) => new Promise<void>((land) => throws.push({ view, land })),
    arrange: vi.fn(() => Promise.resolve()),
    finish: vi.fn(() => throws.at(-1)?.land()),
    setReducedMotion: vi.fn(),
    anchors: () => [],
    dispose: vi.fn(),
  };
  return { stage, throws };
}

describe('a solo game', () => {
  it('plays to the end, saves the score and forgets the game', async () => {
    const { controller, store } = setup();
    controller.start([HUMAN]);
    for (let i = 0; i < 13; i++) await playHuman(controller);
    const game = controller.game.value!;
    expect(game.status).toBe('over');
    expect(controller.scores.value).toEqual([
      { name: 'Ana', score: cardTotal(game.cards[0]!), date: '2026-12-23T09:00', mode: 'solo' },
    ]);
    expect(store.getItem('ivory.game.v1')).toBeNull();
    expect(controller.newBest.value).toBe(false);
  });

  it('comes back after a reload with the dice already rolled', async () => {
    const first = setup();
    first.controller.start([HUMAN]);
    first.controller.roll();
    // Reload while the dice are still in the air: the roll already counts.
    const again = setup({ store: first.store });
    again.controller.resume();
    expect(again.controller.game.value).toEqual(first.controller.game.value);
    expect(again.controller.game.value!.rollsUsed).toBe(1);
  });

  it('ignores input while the dice are in the air, and shows the engine result', async () => {
    const { controller } = setup();
    const { stage, throws } = fakeStage();
    controller.setStage(stage);
    controller.start([HUMAN]);
    controller.roll();
    const thrown = controller.game.value!;
    controller.roll();
    controller.toggleHold(0);
    controller.score('chance');
    expect(controller.game.value).toBe(thrown);
    expect(throws).toHaveLength(1);
    expect(throws[0]!.view.dice).toEqual(thrown.dice);
    throws[0]!.land();
    await until(() => !controller.rolling.value);
    controller.toggleHold(0);
    expect(controller.game.value!.holds[0]).toBe(true);
  });

  it('is not changed by a throw left over from an earlier game', async () => {
    const { controller } = setup();
    const { stage, throws } = fakeStage();
    controller.setStage(stage);
    controller.start([HUMAN]);
    controller.roll();
    controller.leave();
    controller.resume();
    controller.toggleHold(1);
    const rerolled = controller.game.value!;
    controller.roll();
    throws[0]!.land();
    await Promise.resolve();
    await Promise.resolve();
    expect(controller.rolling.value).toBe(true);
    expect(controller.game.value!.dice![1]).toBe(rerolled.dice![1]);
  });
});

describe('against the computer', () => {
  it.each(['easy', 'medium', 'hard'] as const)('%s plays every turn by the rules', async (level) => {
    const { controller } = setup();
    controller.start([HUMAN, { ...CPU, level } as Player]);
    for (let i = 0; i < 13; i++) await playHuman(controller);
    await until(() => controller.game.value!.status === 'over');
    const game = controller.game.value!;
    expect(game.cards.every((card) => openCategories(card).length === 0)).toBe(true);
    expect(controller.scores.value.map((s) => [s.name, s.mode])).toEqual([['Ana', level]]);
  });

  it('can be skipped, and input is refused meanwhile', async () => {
    const { controller, waits } = setup({ instant: false });
    controller.start([CPU, HUMAN]);
    await until(() => waits.length === 1);
    controller.roll();
    expect(controller.game.value!.rollsUsed).toBe(0);
    controller.skip();
    await until(() => controller.canAct.value);
    expect(controller.game.value!.current).toBe(1);
    expect(openCategories(controller.game.value!.cards[0]!)).toHaveLength(12);
  });

  it('can be skipped while its dice are in the air', async () => {
    const { controller, waits } = setup({ instant: false });
    const { stage, throws } = fakeStage();
    controller.setStage(stage);
    controller.start([CPU, HUMAN]);
    await until(() => waits.length === 1);
    waits[0]!();
    await until(() => throws.length === 1);
    expect(controller.rolling.value).toBe(true);
    controller.skip();
    await until(() => controller.canAct.value);
    expect(controller.game.value!.current).toBe(1);
    expect(stage.finish).toHaveBeenCalled();
  });

  it('continues its turn after a reload', async () => {
    const first = setup({ instant: false });
    first.controller.start([CPU, HUMAN]);
    first.waits.shift()!();
    await until(() => first.controller.game.value!.rollsUsed === 1);
    const again = setup({ store: first.store });
    first.controller.leave();
    again.controller.resume();
    await until(() => again.controller.game.value!.current === 1);
  });

  it('stops when the player leaves', async () => {
    const { controller, waits } = setup({ instant: false });
    controller.start([CPU, HUMAN]);
    await until(() => waits.length === 1);
    controller.leave();
    waits.forEach((done) => done());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(controller.game.value).toBeNull();
    expect(controller.saved.value!.rollsUsed).toBe(0);
  });
});

describe('when things go away', () => {
  it('carries on if the 3D dice stop during a throw', async () => {
    const { controller } = setup();
    const { stage, throws } = fakeStage();
    controller.setStage(stage);
    controller.start([HUMAN]);
    controller.roll();
    throws[0]!.land();
    controller.setStage(null);
    await until(() => controller.canAct.value);
    controller.roll();
    await until(() => !controller.rolling.value);
    expect(controller.game.value!.rollsUsed).toBe(2);
  });

  it('forgets a saved game that another tab finished', () => {
    const { controller, store } = setup();
    controller.start([HUMAN]);
    controller.leave();
    expect(controller.saved.value).not.toBeNull();
    store.removeItem('ivory.game.v1');
    controller.refresh();
    expect(controller.saved.value).toBeNull();
  });

  it('makes no sound after leaving during a flat roll', async () => {
    const { controller, sounds } = setup({ instant: false });
    controller.start([HUMAN]);
    controller.roll();
    controller.leave();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(sounds.knock).not.toHaveBeenCalled();
  });
});

describe('the sound of a score being written', () => {
  it('plays once for each score, of the person and of the computer, and not on loading', async () => {
    const { controller, sounds, store } = setup();
    controller.start([HUMAN, CPU]);
    await playHuman(controller);
    await until(() => controller.canAct.value);
    const written = controller.game.value!.cards.map((card) => cardTotal(card));
    expect(vi.mocked(sounds.score).mock.calls).toEqual(written.map((points) => [points]));

    const again = setup({ store });
    again.controller.resume();
    again.controller.changeSettings({ muted: true });
    expect(again.controller.game.value!.round).toBe(2);
    expect(again.sounds.score).not.toHaveBeenCalled();
  });
});

describe('pass and play', () => {
  it('saves every score and says who is next', async () => {
    const { controller } = setup();
    controller.start([HUMAN, { kind: 'human', name: 'Léo' }]);
    await playHuman(controller);
    expect(controller.message.value).toMatch(/^Ana scored .* in Ones\. Léo is next\.$/);
    for (let i = 0; i < 25; i++) await playHuman(controller);
    expect(controller.scores.value.map((s) => s.name).sort()).toEqual(['Ana', 'Léo']);
  });
});
