import { MODE_NAMES } from '../app/words.ts';
import type { HighScore } from '../storage/index.ts';

function shortDate(date: string): string {
  const [year, month, day] = date.slice(0, 10).split('-').map(Number);
  return new Date(year!, month! - 1, day!).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function ScoreTable({ scores }: { scores: readonly HighScore[] }) {
  return (
    <table class="scores">
      <thead>
        <tr>
          <th scope="col">
            <span class="unseen">Place</span>
          </th>
          <th scope="col">Name</th>
          <th scope="col">Game</th>
          <th scope="col">Date</th>
          <th scope="col">Score</th>
        </tr>
      </thead>
      <tbody>
        {scores.map((entry, i) => (
          <tr key={i}>
            <td>{i + 1}</td>
            <th scope="row">{entry.name}</th>
            <td>{MODE_NAMES[entry.mode]}</td>
            <td>{shortDate(entry.date)}</td>
            <td>{entry.score}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
