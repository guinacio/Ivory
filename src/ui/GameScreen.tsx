import { Fragment } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { DICE_COUNT, ROLLS_PER_TURN, ROUNDS, type GameState } from '../engine/index.ts';
import { playerName, type Words } from '../i18n/index.ts';
import { DiceLayer } from './DiceLayer.tsx';
import { Felt } from './Felt.tsx';
import { GameOver } from './GameOver.tsx';
import { Scorecard } from './Scorecard.tsx';
import { openDialog, useServices, useWords } from './context.ts';
import { useGameKeys } from './useGameKeys.ts';

function turnText(game: GameState, t: Words): string {
  const people = game.players.filter((player) => player.kind === 'human').length;
  const player = game.players[game.current]!;
  if (player.kind === 'computer') return t.game.computerTurn;
  return people > 1 ? t.game.turnOf(playerName(t, player)) : t.game.yourTurn;
}

export function GameScreen({ game }: { game: GameState }) {
  const { controller } = useServices();
  const t = useWords();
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

  let label = t.game.roll(loose);
  if (computer) label = t.game.finishTurn;
  else if (rolling) label = t.game.rolling;
  else if (left === 0) label = t.game.chooseScore;
  else if (loose === 0) label = t.game.allHeld;
  const [leftBold, leftRest] = t.game.rollsLeft(left, ROLLS_PER_TURN);

  return (
    <main class="screen game">
      <header class="bar">
        <h1 class="brand">{t.brand}</h1>
        <p class="round">
          {t.game.roundAndTurn(game.round, ROUNDS, over ? null : turnText(game, t)).map((part, i) => (
            <Fragment key={i}>
              {i > 0 && ' '}
              <span>{part}</span>
            </Fragment>
          ))}
        </p>
        <nav class="tools" aria-label={t.game.tools}>
          <button type="button" onClick={() => (openDialog.value = 'rules')}>
            {t.tools.rules}
          </button>
          <button type="button" onClick={() => controller.changeSettings({ muted: !muted })}>
            {muted ? t.tools.soundOff : t.tools.soundOn}
          </button>
          <button type="button" onClick={() => (openDialog.value = 'menu')}>
            {t.tools.menu}
          </button>
        </nav>
      </header>
      <Felt />
      <DiceLayer game={game} />
      <div class="act" style={over ? { visibility: 'hidden' } : undefined}>
        <div class="left">
          <strong>{leftBold}</strong>
          {leftRest}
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
