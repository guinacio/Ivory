import { CATEGORIES, cardTotal, type GameState } from '../engine/index.ts';
import { playerName, type NotedCategory } from '../i18n/index.ts';
import { useServices, useWords } from './context.ts';

/** Whose open categories stand out: the person playing, or the first person while the computer plays. */
function viewer(game: GameState): number {
  if (game.players[game.current]!.kind === 'human') return game.current;
  return game.players.findIndex((player) => player.kind === 'human');
}

export function Scorecard({ game }: { game: GameState }) {
  const { controller } = useServices();
  const t = useWords();
  const acting = controller.canAct.value && game.dice !== null;
  const me = viewer(game);
  const picking = controller.picking.value;
  const ownBest = controller.scores.value[0]?.score;

  return (
    <section class="card scorecard" data-players={game.players.length} aria-label={t.card.region}>
      <div role="table" aria-label={t.card.table} class="rows">
        <div role="row" class="row head">
          <div role="columnheader" class="title">
            {t.card.title}
          </div>
          {game.players.map((player, i) => (
            <div
              role="columnheader"
              key={i}
              class={`total ${i === game.current && game.status === 'playing' ? 'now' : ''}`}
            >
              <span class="name">{playerName(t, player)}</span>
              <b>{t.format.number(cardTotal(game.cards[i]!))}</b>
            </div>
          ))}
        </div>
        {CATEGORIES.map((category) => {
          const mine = game.cards[me]![category];
          const note = category in t.notes ? t.notes[category as NotedCategory] : null;
          return (
            <div
              role="row"
              key={category}
              class={`row ${mine === null ? 'open' : 'done'} ${category === picking ? 'picking' : ''} ${acting && mine === null ? 'live' : ''}`}
              data-category={category}
            >
              <div role="rowheader" class="category">
                <span>{t.categories[category]}</span>
                {note && <small>{note}</small>}
              </div>
              {game.players.map((_, i) => {
                const scored = game.cards[i]![category];
                const latest = controller.lastScored.value[i] === category;
                return (
                  <div role="cell" key={i} class={`value ${i === me ? 'mine' : ''} ${latest ? 'latest' : ''}`}>
                    {acting && i === game.current && scored === null ? (
                      <button
                        type="button"
                        class="take"
                        aria-label={t.card.take(t.categories[category])}
                        onClick={() => controller.score(category)}
                      />
                    ) : (
                      scored !== null && t.format.number(scored)
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <p class="foot">
        <span>{acting ? t.card.open : ''}</span>
        {ownBest !== undefined && <span>{t.card.best(ownBest)}</span>}
      </p>
    </section>
  );
}
