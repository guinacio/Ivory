import { previewScores } from '../app/controller.ts';
import { CATEGORY_NAMES, CATEGORY_NOTES, points } from '../app/words.ts';
import { CATEGORIES, cardTotal, type GameState } from '../engine/index.ts';
import { useServices } from './context.ts';

/** Whose open categories stand out: the person playing, or the first person while the computer plays. */
function viewer(game: GameState): number {
  if (game.players[game.current]!.kind === 'human') return game.current;
  return game.players.findIndex((player) => player.kind === 'human');
}

export function Scorecard({ game }: { game: GameState }) {
  const { controller } = useServices();
  const acting = controller.canAct.value && game.dice !== null;
  const { values, best } = acting ? previewScores(game) : { values: {}, best: null };
  const me = viewer(game);
  const picking = controller.picking.value;
  const ownBest = controller.scores.value[0]?.score;

  return (
    <section class="card scorecard" data-players={game.players.length} aria-label="Scorecard">
      <div role="table" aria-label="Scores" class="rows">
        <div role="row" class="row head">
          <div role="columnheader" class="title">
            Scorecard
          </div>
          {game.players.map((player, i) => (
            <div
              role="columnheader"
              key={i}
              class={`total ${i === game.current && game.status === 'playing' ? 'now' : ''}`}
            >
              <span class="name">{player.name}</span>
              <b>{cardTotal(game.cards[i]!)}</b>
            </div>
          ))}
        </div>
        {CATEGORIES.map((category) => {
          const mine = game.cards[me]![category];
          const note = CATEGORY_NOTES[category];
          const lit = category === best || category === picking;
          return (
            <div
              role="row"
              key={category}
              class={`row ${mine === null ? 'open' : 'done'} ${lit ? 'best' : ''} ${acting && mine === null ? 'live' : ''}`}
              data-category={category}
            >
              <div role="rowheader" class="category">
                <span>{CATEGORY_NAMES[category]}</span>
                {note && <small>{note}</small>}
              </div>
              {game.players.map((_, i) => {
                const scored = game.cards[i]![category];
                const preview = i === game.current ? values[category] : undefined;
                const latest = controller.lastScored.value[i] === category;
                return (
                  <div role="cell" key={i} class={`value ${i === me ? 'mine' : ''} ${latest ? 'latest' : ''}`}>
                    {preview !== undefined ? (
                      <button
                        type="button"
                        class={`take ${preview === 0 ? 'zero' : ''}`}
                        aria-label={`Score ${points(preview)} in ${CATEGORY_NAMES[category]}`}
                        onClick={() => controller.score(category)}
                      >
                        {preview}
                      </button>
                    ) : (
                      scored
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <p class="foot">
        <span>{acting ? 'Outlined scores are open to you' : ''}</span>
        {ownBest !== undefined && <span>Your best {ownBest}</span>}
      </p>
    </section>
  );
}
