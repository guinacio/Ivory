import { cardTotal, type GameState } from '../engine/index.ts';
import { playerName, type Words } from '../i18n/index.ts';
import { withLegacy } from '../storage/index.ts';
import { Dialog } from './Dialog.tsx';
import { ScoreTable } from './ScoreTable.tsx';
import { useServices, useWords } from './context.ts';

function resultText(game: GameState, t: Words): string {
  const totals = game.cards.map(cardTotal);
  if (totals.length === 1) return t.over.solo(totals[0]!);
  const top = Math.max(...totals);
  const winners = game.players.filter((_, i) => totals[i] === top);
  if (winners.length > 1) return t.over.tie(top);
  const winner = winners[0]!;
  const margin = top - Math.max(...totals.filter((total) => total !== top));
  if (winner.kind === 'computer') return t.over.computerWins(margin);
  const people = game.players.filter((player) => player.kind === 'human').length;
  return people === 1 ? t.over.youWin(margin) : t.over.playerWins(playerName(t, winner), margin);
}

export function GameOver({ game }: { game: GameState }) {
  const { controller } = useServices();
  const t = useWords();
  return (
    <Dialog title={resultText(game, t)} class="over">
      {controller.newBest.value && <p class="note">{t.over.newBest}</p>}
      {game.players.length > 1 && (
        <ul class="totals">
          {game.players.map((player, i) => (
            <li key={i}>
              <span>{playerName(t, player)}</span>
              <b>{t.format.number(cardTotal(game.cards[i]!))}</b>
            </li>
          ))}
        </ul>
      )}
      <h3>{t.over.highScores}</h3>
      <ScoreTable scores={withLegacy(controller.scores.value).slice(0, 5)} />
      <div class="choices">
        <button type="button" class="brass" autofocus onClick={() => controller.start(game.players)}>
          {t.over.again}
        </button>
        <button type="button" class="outline" onClick={controller.leave}>
          {t.over.mainMenu}
        </button>
      </div>
    </Dialog>
  );
}
