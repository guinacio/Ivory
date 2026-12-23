import { useState } from 'preact/hooks';
import { withLegacy } from '../storage/index.ts';
import { Dialog } from './Dialog.tsx';
import { ScoreTable } from './ScoreTable.tsx';
import { openDialog, useServices } from './context.ts';

const close = () => {
  openDialog.value = null;
};

export function Dialogs() {
  switch (openDialog.value) {
    case 'rules':
      return <Rules />;
    case 'scores':
      return <Scores />;
    case 'settings':
      return (
        <Dialog title="Settings" onClose={close}>
          <SettingsForm />
        </Dialog>
      );
    case 'menu':
      return <GameMenu />;
    default:
      return null;
  }
}

function Rules() {
  return (
    <Dialog title="Rules" onClose={close}>
      <p>
        A game has 13 rounds. Each round you roll five dice and score them in one category. Each category is
        used once. The highest total wins.
      </p>
      <p>
        You have four rolls a turn. After each roll, choose the dice to hold and roll the rest. You can score
        after any roll. A score cannot be changed later.
      </p>
      <h3>Categories</h3>
      <dl class="rules">
        <dt>Ones to Sixes</dt>
        <dd>The sum of the dice with that number.</dd>
        <dt>Three of a kind</dt>
        <dd>The sum of all five dice, if three or more match.</dd>
        <dt>Four of a kind</dt>
        <dd>The sum of all five dice, if four or more match.</dd>
        <dt>Full house</dt>
        <dd>25 for three of one number and two of another.</dd>
        <dt>Small straight</dt>
        <dd>30 for 1 to 5 or 2 to 6. All five dice must be in the run.</dd>
        <dt>Large straight</dt>
        <dd>40 for 2 to 6 only.</dd>
        <dt>Ivory</dt>
        <dd>50 for five alike.</dd>
        <dt>Chance</dt>
        <dd>The sum of all five dice.</dd>
      </dl>
      <p>Dice that do not fit a category score 0 there. There are no bonuses. The most you can score is 340.</p>
      <h3>Keys</h3>
      <dl class="rules">
        <dt>Space</dt>
        <dd>Roll, or press the button you moved to</dd>
        <dt>1 to 5</dt>
        <dd>Hold or release a die, counted from the left</dd>
        <dt>Arrows, Enter</dt>
        <dd>Move through the open scores, take one</dd>
        <dt>M</dt>
        <dd>Sound on or off</dd>
        <dt>?</dt>
        <dd>Rules</dd>
      </dl>
    </Dialog>
  );
}

function Scores() {
  const { controller } = useServices();
  const [asking, setAsking] = useState(false);
  const own = controller.scores.value;
  return (
    <Dialog title="High scores" onClose={close}>
      <ScoreTable scores={withLegacy(own)} />
      <p class="note">
        Scores are saved in this browser only. Old Ivory marks scores from the first version of the game.
      </p>
      {own.length > 0 &&
        (asking ? (
          <div class="choices">
            <button
              type="button"
              class="outline"
              onClick={() => {
                controller.clearScores();
                setAsking(false);
              }}
            >
              Clear {own.length === 1 ? '1 score' : `${own.length} scores`}
            </button>
            <button type="button" class="plain" onClick={() => setAsking(false)}>
              Keep them
            </button>
          </div>
        ) : (
          <button type="button" class="plain" onClick={() => setAsking(true)}>
            Clear my scores
          </button>
        ))}
    </Dialog>
  );
}

function SettingsForm() {
  const { controller } = useServices();
  const { volume, muted } = controller.settings.value;
  return (
    <div class="settings">
      <label class="switch">
        <span>Sound</span>
        <input
          type="checkbox"
          checked={!muted}
          onChange={(event) => controller.changeSettings({ muted: !event.currentTarget.checked })}
        />
      </label>
      <label class="switch">
        <span>Volume</span>
        <input
          type="range"
          min="0"
          max="100"
          step="5"
          disabled={muted}
          value={Math.round(volume * 100)}
          onInput={(event) => controller.changeSettings({ volume: Number(event.currentTarget.value) / 100 })}
        />
      </label>
      <label class="switch">
        <span>
          Less motion
          <small>Dice fade to their result</small>
        </span>
        <input
          type="checkbox"
          checked={controller.reducedMotion.value}
          onChange={(event) => controller.changeSettings({ reducedMotion: event.currentTarget.checked })}
        />
      </label>
    </div>
  );
}

function GameMenu() {
  const { controller } = useServices();
  const game = controller.game.value;
  const [asking, setAsking] = useState(false);
  if (!game) return null;
  return (
    <Dialog title="Menu" onClose={close}>
      <SettingsForm />
      <div class="stack">
        <button type="button" class="outline" onClick={() => (openDialog.value = 'scores')}>
          High scores
        </button>
        {asking ? (
          <button
            type="button"
            class="outline"
            onClick={() => {
              close();
              controller.start(game.players);
            }}
          >
            End this game and start again
          </button>
        ) : (
          <button type="button" class="outline" onClick={() => setAsking(true)}>
            Start again
          </button>
        )}
        <button
          type="button"
          class="outline"
          onClick={() => {
            close();
            controller.leave();
          }}
        >
          Main menu
        </button>
      </div>
      <p class="note">Your game is saved when you leave.</p>
    </Dialog>
  );
}
