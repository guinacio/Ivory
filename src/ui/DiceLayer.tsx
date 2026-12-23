import { useLayoutEffect, useRef } from 'preact/hooks';
import { trayOrder } from '../dice3d/order.ts';
import type { DieAnchor, Rect } from '../dice3d/types.ts';
import type { Face, GameState } from '../engine/index.ts';
import { FACE_NAMES } from '../app/words.ts';
import { useServices } from './context.ts';

const PIPS: Record<Face, [number, number][]> = {
  1: [[50, 50]],
  2: [[27, 27], [73, 73]],
  3: [[27, 27], [50, 50], [73, 73]],
  4: [[27, 27], [73, 27], [27, 73], [73, 73]],
  5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
  6: [[27, 25], [27, 50], [27, 75], [73, 25], [73, 50], [73, 75]],
};

const px = (value: number) => `${value.toFixed(1)}px`;

/** On small screens a die is drawn smaller than a fingertip, so its button is made taller. */
function touchable(box: Rect): Rect {
  const extra = Math.max(0, 44 - box.height);
  return { ...box, y: box.y - extra / 2, height: box.height + extra };
}

/** The dice from left to right on screen. */
function screenOrder(game: GameState, anchors: readonly DieAnchor[] | null): number[] {
  if (anchors) {
    const centre = ({ box }: DieAnchor) => box.x + box.width / 2;
    return anchors.map((_, die) => die).sort((a, b) => centre(anchors[a]!) - centre(anchors[b]!));
  }
  // Flat dice are in one row: the held ones first, as in the tray, then the rest.
  const held = game.dice ? trayOrder(game.dice, game.holds) : [];
  return [...held, ...[0, 1, 2, 3, 4].filter((die) => !held.includes(die))];
}

function FlatDie({ face }: { face: Face | null }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" class="flat-die">
      <rect x="3" y="3" width="94" height="94" rx="17" />
      {face && PIPS[face].map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r="9.5" />)}
    </svg>
  );
}

/**
 * One real button per die. With 3D dice they sit over the picture; without, they are the dice.
 * The buttons are in screen order, so Tab, the number keys and the names all count from the left.
 */
export function DiceLayer({ game }: { game: GameState }) {
  const { controller, host } = useServices();
  // Flat dice also stand in while the 3D ones are still loading.
  const flat = host.status.value !== 'ready';
  const anchors = host.anchors.value;
  const hidden = controller.rolling.value || !game.dice;
  const enabled = controller.canHold.value;

  // Holding a die moves its button, and a moved button can lose the focus. Give it back.
  const group = useRef<HTMLDivElement>(null);
  const focused = document.activeElement;
  useLayoutEffect(() => {
    if (focused instanceof HTMLElement && focused !== document.activeElement && group.current?.contains(focused)) {
      focused.focus({ preventScroll: true });
    }
  });

  return (
    <div ref={group} class={`dice ${flat ? 'flat' : ''}`} role="group" aria-label="Dice">
      {screenOrder(game, flat ? null : anchors).map((die, place) => {
        const face = hidden ? null : game.dice![die]!;
        const held = !hidden && game.holds[die]!;
        const anchor = anchors[die];
        const label = `Die ${place + 1}${held ? ' held' : ''}, ${face ? FACE_NAMES[face] : 'not rolled'}`;
        const box = anchor && touchable(anchor.box);
        return (
          <button
            key={die}
            type="button"
            class={`die ${held ? 'held' : ''}`}
            aria-label={label}
            aria-disabled={!enabled}
            onClick={(event) => {
              controller.toggleHold(die);
              // After a mouse or touch press, let go of the focus so that Space rolls.
              if (event.detail > 0) event.currentTarget.blur();
            }}
            style={
              flat || !box
                ? undefined
                : { left: px(box.x), top: px(box.y), width: px(box.width), height: px(box.height) }
            }
          >
            {flat && <FlatDie face={face} />}
            {held && (
              <span
                class="die-label"
                aria-hidden="true"
                style={
                  flat || !anchor
                    ? undefined
                    : { left: px(anchor.labelX - box!.x), top: px(anchor.labelY - box!.y) }
                }
              >
                Held
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
