import { Fragment } from 'preact';
import { useState } from 'preact/hooks';
import type { Entry } from '../i18n/index.ts';
import { withLegacy } from '../storage/index.ts';
import { Dialog } from './Dialog.tsx';
import { LanguageSwitch } from './LanguageSwitch.tsx';
import { ScoreTable } from './ScoreTable.tsx';
import { openDialog, useServices, useWords } from './context.ts';

const close = () => {
  openDialog.value = null;
};

export function Dialogs() {
  const t = useWords();
  switch (openDialog.value) {
    case 'rules':
      return <Rules />;
    case 'scores':
      return <Scores />;
    case 'settings':
      return (
        <Dialog title={t.settings.title} onClose={close}>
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
  const t = useWords();
  const terms = (entries: readonly Entry[]) => (
    <dl class="rules">
      {entries.map(({ term, detail }) => (
        <Fragment key={term}>
          <dt>{term}</dt>
          <dd>{detail}</dd>
        </Fragment>
      ))}
    </dl>
  );
  return (
    <Dialog title={t.rules.title} onClose={close}>
      {t.rules.intro.map((text) => (
        <p key={text}>{text}</p>
      ))}
      <h3>{t.rules.categoriesTitle}</h3>
      {terms(t.rules.categories)}
      <p>{t.rules.after}</p>
      <h3>{t.rules.keysTitle}</h3>
      {terms(t.rules.keys)}
    </Dialog>
  );
}

function Scores() {
  const { controller } = useServices();
  const t = useWords();
  const [asking, setAsking] = useState(false);
  const own = controller.scores.value;
  return (
    <Dialog title={t.scores.title} onClose={close}>
      <ScoreTable scores={withLegacy(own)} />
      <p class="note">{t.scores.note}</p>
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
              {t.scores.clear(own.length)}
            </button>
            <button type="button" class="plain" onClick={() => setAsking(false)}>
              {t.scores.keep}
            </button>
          </div>
        ) : (
          <button type="button" class="plain" onClick={() => setAsking(true)}>
            {t.scores.clearMine}
          </button>
        ))}
    </Dialog>
  );
}

function SettingsForm() {
  const { controller } = useServices();
  const t = useWords();
  const { volume, muted } = controller.settings.value;
  return (
    <div class="settings">
      <LanguageSwitch row />
      <label class="switch">
        <span>{t.settings.sound}</span>
        <input
          type="checkbox"
          checked={!muted}
          onChange={(event) => controller.changeSettings({ muted: !event.currentTarget.checked })}
        />
      </label>
      <label class="switch">
        <span>{t.settings.volume}</span>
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
          {t.settings.lessMotion}
          <small>{t.settings.lessMotionNote}</small>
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
  const t = useWords();
  const game = controller.game.value;
  const [asking, setAsking] = useState(false);
  if (!game) return null;
  return (
    <Dialog title={t.gameMenu.title} onClose={close}>
      <SettingsForm />
      <div class="stack">
        <button type="button" class="outline" onClick={() => (openDialog.value = 'scores')}>
          {t.tools.highScores}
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
            {t.gameMenu.confirmRestart}
          </button>
        ) : (
          <button type="button" class="outline" onClick={() => setAsking(true)}>
            {t.gameMenu.startAgain}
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
          {t.gameMenu.mainMenu}
        </button>
      </div>
      <p class="note">{t.gameMenu.saved}</p>
    </Dialog>
  );
}
