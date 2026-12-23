import { useEffect, useRef } from 'preact/hooks';
import { DICE_COUNT, ROLLS_PER_TURN, ROUNDS, type GameState } from '../engine/index.ts';
import { DiceLayer } from './DiceLayer.tsx';
import { Felt } from './Felt.tsx';
import { GameOver } from './GameOver.tsx';
import { Scorecard } from './Scorecard.tsx';
import { openDialog, useServices } from './context.ts';
import { useGameKeys } from './useGameKeys.ts';

function turnText(game: GameState): string {
  const people = game.players.filter((player) => player.kind === 'human').length;
  const player = game.players[game.current]!;
  if (player.kind === 'computer') return "computer's turn";
  return people > 1 ? `${player.name}'s turn` : 'your turn';
}

export function GameScreen({ game }: { game: GameState }) {
  const { controller } = useServices();
  const rollButton = useRef<HTMLButtonElement>(null);
  useGameKeys(controller);

  const over = game.status === 'over';
  const rolling = controller.rolling.value;

  // Scoring and rolling remove the score buttons. If one had the focus, hand it to Roll.
  useEffect(() => {
    if (document.activeElement === document.body) rollButton.current?.focus({ preventScroll: true });
  }, [game.current, game.round, rolling]);

  // The result replaces any panel left open during the computer's last turn.
  useEffect(() => {
    if (over) openDialog.value = null;
  }, [over]);

  const computer = controller.computerTurn.value;
  const left = ROLLS_PER_TURN - game.rollsUsed;
  const loose = game.dice ? game.holds.filter((held) => !held).length : DICE_COUNT;
  const muted = controller.settings.value.muted;

  let label = `Roll ${loose === 1 ? '1 die' : `${loose} dice`}`;
  if (computer) label = 'Finish its turn';
  else if (rolling) label = 'Rolling';
  else if (left === 0) label = 'Choose a score';
  else if (loose === 0) label = 'All dice held';

  return (
    <main class="screen game">
      <header class="bar">
        <h1 class="brand">Ivory</h1>
        <p class="round">
          Round {game.round} of {ROUNDS}
          {over ? '' : `, ${turnText(game)}`}
        </p>
        <nav class="tools" aria-label="Game">
          <button type="button" onClick={() => (openDialog.value = 'rules')}>
            Rules
          </button>
          <button type="button" onClick={() => controller.changeSettings({ muted: !muted })}>
            {muted ? 'Sound off' : 'Sound on'}
          </button>
          <button type="button" onClick={() => (openDialog.value = 'menu')}>
            Menu
          </button>
        </nav>
      </header>
      <Felt />
      <DiceLayer game={game} />
      <div class="act" style={over ? { visibility: 'hidden' } : undefined}>
        <div class="left">
          <strong>{left === 0 ? 'No rolls left' : left === 1 ? '1 roll left' : `${left} rolls left`}</strong>
          {left > 0 && ` of ${ROLLS_PER_TURN}`}
          <div class="marks" aria-hidden="true">
            {Array.from({ length: ROLLS_PER_TURN }, (_, i) => (
              <i key={i} class={i >= game.rollsUsed ? 'on' : ''} />
            ))}
          </div>
        </div>
        <button
          ref={rollButton}
          type="button"
          class={`brass roll ${computer ? 'quiet' : ''}`}
          aria-disabled={!computer && !controller.canRoll.value}
          onClick={() => (computer ? controller.skip() : controller.roll())}
        >
          {label}
        </button>
      </div>
      <Scorecard game={game} />
      {over && <GameOver game={game} />}
    </main>
  );
}
