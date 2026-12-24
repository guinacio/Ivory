import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { MAX_NAME_LENGTH, MAX_PLAYERS, ROUNDS, type Level, type Player } from '../engine/index.ts';
import { playerName, type MenuMode, type Words } from '../i18n/index.ts';
import { cleanName, withLegacy } from '../storage/index.ts';
import { Felt } from './Felt.tsx';
import { LanguageSwitch } from './LanguageSwitch.tsx';
import { ScoreTable } from './ScoreTable.tsx';
import { openDialog, useServices, useWords } from './context.ts';

const MODES: readonly MenuMode[] = ['solo', 'computer', 'together'];
const LEVELS: readonly Level[] = ['easy', 'medium', 'hard'];

/** Saved settings keep an empty name for a default one, so it can be said in any language. */
const withDefaults = (names: readonly string[], t: Words) => names.map((name, i) => name || t.player(i + 1));
const withoutDefaults = (names: readonly string[], t: Words) =>
  names.map((name, i) => (name === t.player(i + 1) ? '' : name));

function Choice<T extends string>(props: {
  legend: string;
  name: string;
  options: readonly { id: T; name: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset class="choice">
      <legend>{props.legend}</legend>
      <div>
        {props.options.map((option) => (
          <label key={option.id}>
            <input
              type="radio"
              name={props.name}
              checked={option.id === props.value}
              onChange={() => props.onChange(option.id)}
            />
            <span>{option.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function MenuScreen() {
  const { controller } = useServices();
  const t = useWords();
  const { level, names: savedNames } = controller.settings.value;
  const [mode, setMode] = useState<MenuMode>('solo');
  const [names, setNames] = useState<readonly string[]>(() => withDefaults(savedNames, t));
  const saved = controller.saved.value;
  const shown = mode === 'together' ? names.length : 1;

  // A default name follows a change of language; a typed one stays.
  const named = useRef(t);
  useLayoutEffect(() => {
    if (named.current === t) return;
    const before = named.current;
    named.current = t;
    setNames((list) => withDefaults(withoutDefaults(list, before), t));
  }, [t]);

  function start(event: Event) {
    event.preventDefault();
    const clean = names.map((name, i) => cleanName(name) || t.player(i + 1));
    controller.changeSettings({ names: withoutDefaults(clean, t) });
    const people = clean.slice(0, shown).map((name): Player => ({ kind: 'human', name }));
    controller.start(
      mode === 'computer' ? [...people, { kind: 'computer', name: t.computer, level }] : people,
    );
  }

  return (
    <main class="screen menu">
      <Felt />
      <form class="card menu-card" onSubmit={start}>
        <div class="menu-head">
          <h1 class="brand">{t.brand}</h1>
          <LanguageSwitch />
        </div>
        <p class="tagline">{t.menu.tagline}</p>
        {saved && (
          <button type="button" class="outline resume" onClick={controller.resume}>
            <span>{t.menu.resume}</span>
            <small>
              {t.menu.resumeDetail(
                saved.round,
                ROUNDS,
                saved.players.map((player) => playerName(t, player)),
              )}
            </small>
          </button>
        )}
        <Choice
          legend={t.menu.newGame}
          name="mode"
          options={MODES.map((id) => ({ id, name: t.menu.modes[id] }))}
          value={mode}
          onChange={setMode}
        />
        {mode === 'computer' && (
          <>
            <Choice
              legend={t.menu.level}
              name="level"
              options={LEVELS.map((id) => ({ id, name: t.menu.levels[id] }))}
              value={level}
              onChange={(value) => controller.changeSettings({ level: value })}
            />
            <p class="note">{t.menu.levelNotes[level]}</p>
          </>
        )}
        <div class="names">
          {names.slice(0, shown).map((name, i) => (
            <label key={i}>
              <span>{mode === 'together' ? t.player(i + 1) : t.menu.yourName}</span>
              <input
                type="text"
                value={name}
                maxLength={MAX_NAME_LENGTH}
                autocomplete="off"
                onInput={(event) => {
                  const value = event.currentTarget.value;
                  setNames(names.map((old, j) => (j === i ? value : old)));
                }}
              />
            </label>
          ))}
        </div>
        {mode === 'together' && (
          <div class="count">
            {names.length < MAX_PLAYERS && (
              <button type="button" class="plain" onClick={() => setNames([...names, t.player(names.length + 1)])}>
                {t.menu.addPlayer}
              </button>
            )}
            {names.length > 2 && (
              <button type="button" class="plain" onClick={() => setNames(names.slice(0, -1))}>
                {t.menu.removePlayer}
              </button>
            )}
          </div>
        )}
        <button type="submit" class="brass">
          {t.menu.start}
        </button>
        {saved && <p class="note">{t.menu.replacesSaved}</p>}
        <section class="top-scores" aria-label={t.menu.bestScores}>
          <ScoreTable scores={withLegacy(controller.scores.value).slice(0, 3)} />
        </section>
        <nav class="links" aria-label={t.menu.more}>
          <button type="button" class="plain" onClick={() => (openDialog.value = 'scores')}>
            {t.tools.highScores}
          </button>
          <button type="button" class="plain" onClick={() => (openDialog.value = 'rules')}>
            {t.tools.rules}
          </button>
          <button type="button" class="plain" onClick={() => (openDialog.value = 'settings')}>
            {t.tools.settings}
          </button>
        </nav>
      </form>
    </main>
  );
}
