import { cardTotal, type GameState } from '../engine/index.ts';
import { withLegacy } from '../storage/index.ts';
import { points } from '../app/words.ts';
import { Dialog } from './Dialog.tsx';
import { ScoreTable } from './ScoreTable.tsx';
import { useServices } from './context.ts';

function resultText(game: GameState): string {
  const totals = game.cards.map(cardTotal);
  if (totals.length === 1) return `You scored ${points(totals[0]!)}`;
  const top = Math.max(...totals);
  const winners = game.players.filter((_, i) => totals[i] === top);
  if (winners.length > 1) return `A tie at ${top}`;
  const winner = winners[0]!;
  const margin = points(top - Math.max(...totals.filter((total) => total !== top)));
  if (winner.kind === 'computer') return `The computer wins by ${margin}`;
  const people = game.players.filter((player) => player.kind === 'human').length;
  return people === 1 ? `You win by ${margin}` : `${winner.name} wins by ${margin}`;
}

export function GameOver({ game }: { game: GameState }) {
  const { controller } = useServices();
  return (
    <Dialog title={resultText(game)} class="over">
      {controller.newBest.value && <p class="note">Your best score in this browser.</p>}
      {game.players.length > 1 && (
        <ul class="totals">
          {game.players.map((player, i) => (
            <li key={i}>
              <span>{player.name}</span>
              <b>{cardTotal(game.cards[i]!)}</b>
            </li>
          ))}
        </ul>
      )}
      <h3>High scores</h3>
      <ScoreTable scores={withLegacy(controller.scores.value).slice(0, 5)} />
      <div class="choices">
        <button type="button" class="brass" autofocus onClick={() => controller.start(game.players)}>
          Play again
        </button>
        <button type="button" class="outline" onClick={controller.leave}>
          Main menu
        </button>
      </div>
    </Dialog>
  );
}
