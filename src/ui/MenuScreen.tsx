import { useState } from 'preact/hooks';
import { MAX_NAME_LENGTH, MAX_PLAYERS, ROUNDS, type Level, type Player } from '../engine/index.ts';
import { cleanName, withLegacy } from '../storage/index.ts';
import { Felt } from './Felt.tsx';
import { ScoreTable } from './ScoreTable.tsx';
import { openDialog, useServices } from './context.ts';

type Mode = 'solo' | 'computer' | 'together';

const MODES: { id: Mode; name: string }[] = [
  { id: 'solo', name: 'Solo' },
  { id: 'computer', name: 'Computer' },
  { id: 'together', name: 'Pass and play' },
];

const LEVELS: { id: Level; name: string; note: string }[] = [
  { id: 'easy', name: 'Easy', note: 'Often picks a second or third choice. Averages about 200.' },
  { id: 'medium', name: 'Medium', note: 'Chases the most points each turn. Averages about 232.' },
  { id: 'hard', name: 'Hard', note: 'Plays for the highest average total. Averages about 248.' },
];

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
  const { level, names: savedNames } = controller.settings.value;
  const [mode, setMode] = useState<Mode>('solo');
  const [names, setNames] = useState<readonly string[]>(savedNames);
  const saved = controller.saved.value;
  const shown = mode === 'together' ? names.length : 1;

  function start(event: Event) {
    event.preventDefault();
    const clean = names.map((name, i) => cleanName(name) || `Player ${i + 1}`);
    controller.changeSettings({ names: clean });
    const people = clean.slice(0, shown).map((name): Player => ({ kind: 'human', name }));
    controller.start(
      mode === 'computer' ? [...people, { kind: 'computer', name: 'Computer', level }] : people,
    );
  }

  return (
    <main class="screen menu">
      <Felt />
      <form class="card menu-card" onSubmit={start}>
        <h1 class="brand">Ivory</h1>
        <p class="tagline">Five dice, four rolls, thirteen rounds.</p>
        {saved && (
          <button type="button" class="outline resume" onClick={controller.resume}>
            <span>Continue your game</span>
            <small>
              Round {saved.round} of {ROUNDS}, {saved.players.map((player) => player.name).join(' and ')}
            </small>
          </button>
        )}
        <Choice legend="New game" name="mode" options={MODES} value={mode} onChange={setMode} />
        {mode === 'computer' && (
          <>
            <Choice
              legend="Level"
              name="level"
              options={LEVELS}
              value={level}
              onChange={(value) => controller.changeSettings({ level: value })}
            />
            <p class="note">{LEVELS.find((option) => option.id === level)!.note}</p>
          </>
        )}
        <div class="names">
          {names.slice(0, shown).map((name, i) => (
            <label key={i}>
              <span>{mode === 'together' ? `Player ${i + 1}` : 'Your name'}</span>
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
              <button type="button" class="plain" onClick={() => setNames([...names, `Player ${names.length + 1}`])}>
                Add a player
              </button>
            )}
            {names.length > 2 && (
              <button type="button" class="plain" onClick={() => setNames(names.slice(0, -1))}>
                Remove the last
              </button>
            )}
          </div>
        )}
        <button type="submit" class="brass">
          Start
        </button>
        {saved && <p class="note">Starting replaces the saved game.</p>}
        <section class="top-scores" aria-label="Best scores">
          <ScoreTable scores={withLegacy(controller.scores.value).slice(0, 3)} />
        </section>
        <nav class="links" aria-label="More">
          <button type="button" class="plain" onClick={() => (openDialog.value = 'scores')}>
            High scores
          </button>
          <button type="button" class="plain" onClick={() => (openDialog.value = 'rules')}>
            Rules
          </button>
          <button type="button" class="plain" onClick={() => (openDialog.value = 'settings')}>
            Settings
          </button>
        </nav>
      </form>
    </main>
  );
}
