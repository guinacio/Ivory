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

function FlatDie({ face }: { face: Face | null }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" class="flat-die">
      <rect x="3" y="3" width="94" height="94" rx="17" />
      {face && PIPS[face].map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r="9.5" />)}
    </svg>
  );
}

/** One real button per die. With 3D dice they sit over the picture; without, they are the dice. */
export function DiceLayer({ game }: { game: GameState }) {
  const { controller, host } = useServices();
  const flat = host.status.value === 'flat';
  const anchors = host.anchors.value;
  const hidden = controller.rolling.value || !game.dice;
  const enabled = controller.canHold.value;

  return (
    <div class={`dice ${flat ? 'flat' : ''}`} role="group" aria-label="Dice">
      {[0, 1, 2, 3, 4].map((die) => {
        const face = hidden ? null : game.dice![die]!;
        const held = !hidden && game.holds[die]!;
        const anchor = anchors[die];
        if (!flat && !anchor) return null;
        const label = `Die ${die + 1}, ${face ? FACE_NAMES[face] : 'not rolled'}${held ? ', held' : ''}`;
        const box = anchor?.box;
        return (
          <button
            key={die}
            type="button"
            class={`die ${held ? 'held' : ''}`}
            aria-label={label}
            aria-disabled={!enabled}
            onClick={() => controller.toggleHold(die)}
            style={
              flat || !box ? undefined : { left: box.x, top: box.y, width: box.width, height: box.height }
            }
          >
            {flat && <FlatDie face={face} />}
            {!hidden && (
              <span
                class="die-label"
                aria-hidden="true"
                style={
                  flat || !anchor
                    ? undefined
                    : { left: anchor.labelX - anchor.box.x, top: anchor.labelY - anchor.box.y }
                }
              >
                <b>{die + 1}</b>
                {held && ' Held'}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
