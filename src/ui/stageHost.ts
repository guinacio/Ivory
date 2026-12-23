import { signal, type ReadonlySignal } from '@preact/signals';
import type { Controller } from '../app/controller.ts';
import type { DiceStage, DiceView, DieAnchor } from '../dice3d/types.ts';

export type StageStatus = 'loading' | 'ready' | 'flat';

export interface StageHost {
  readonly status: ReadonlySignal<StageStatus>;
  /** Where each die rests on screen. Empty until the 3D dice are ready. */
  readonly anchors: ReadonlySignal<readonly DieAnchor[]>;
  /** The part of the page that must contain the dice. */
  setFelt(element: HTMLElement | null): void;
  mount(canvas: HTMLCanvasElement): () => void;
}

/** Shown behind the menu. */
const MENU_VIEW: DiceView = { dice: [5, 2, 5, 5, 2], holds: [true, false, true, false, false] };

/** Loads the 3D dice, keeps them in step with the page layout, and falls back to flat dice. */
export function createStageHost(controller: Controller, knock: (strength: number) => void): StageHost {
  const status = signal<StageStatus>('loading');
  const anchors = signal<readonly DieAnchor[]>([]);
  let stage: DiceStage | null = null;
  let felt: HTMLElement | null = null;

  const measure = () => {
    if (!stage || !felt) return;
    const { x, y, width, height } = felt.getBoundingClientRect();
    if (width < 1 || height < 1) return;
    stage.resize(window.innerWidth, window.innerHeight, { x, y, width, height });
    anchors.value = stage.anchors();
  };
  const observer = new ResizeObserver(measure);

  function giveUp() {
    controller.setStage(null);
    stage?.dispose();
    stage = null;
    anchors.value = [];
    status.value = 'flat';
  }

  /** The same stage, with the anchors refreshed after every change of place. */
  function track(inner: DiceStage): DiceStage {
    const refresh = <T>(result: T): T => {
      anchors.value = inner.anchors();
      return result;
    };
    return {
      ...inner,
      place: (view) => refresh(inner.place(view ?? (controller.game.value ? null : MENU_VIEW))),
      throwDice: (view, seed) => refresh(inner.throwDice(view, seed)),
      arrange: (view) => refresh(inner.arrange(view)),
    };
  }

  return {
    status,
    anchors,
    setFelt(element) {
      if (felt) observer.unobserve(felt);
      felt = element;
      if (felt) observer.observe(felt);
      measure();
    },
    mount(canvas) {
      let cancelled = false;
      import('../dice3d/stage.ts')
        .then(({ createStage }) => {
          if (cancelled) return;
          stage = track(createStage(canvas, { onKnock: knock, onLost: giveUp }));
          stage.setReducedMotion(controller.reducedMotion.value);
          controller.setStage(stage);
          measure();
          status.value = 'ready';
        })
        .catch(() => {
          if (!cancelled) giveUp();
        });
      const stop = controller.reducedMotion.subscribe((reduced) => stage?.setReducedMotion(reduced));
      window.addEventListener('resize', measure);
      return () => {
        cancelled = true;
        stop();
        window.removeEventListener('resize', measure);
        controller.setStage(null);
        stage?.dispose();
        stage = null;
      };
    },
  };
}
