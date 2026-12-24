import { shownName } from '../i18n/index.ts';
import type { HighScore } from '../storage/index.ts';
import { useWords } from './context.ts';

export function ScoreTable({ scores }: { scores: readonly HighScore[] }) {
  const t = useWords();
  return (
    <table class="scores">
      <thead>
        <tr>
          <th scope="col">
            <span class="unseen">{t.scores.place}</span>
          </th>
          <th scope="col">{t.scores.name}</th>
          <th scope="col">{t.scores.game}</th>
          <th scope="col">{t.scores.date}</th>
          <th scope="col">{t.scores.score}</th>
        </tr>
      </thead>
      <tbody>
        {scores.map((entry, i) => (
          <tr key={i}>
            <td>{t.scores.placeValue(i + 1)}</td>
            <th scope="row">{shownName(t, entry.name)}</th>
            <td>{t.modes[entry.mode]}</td>
            <td>{t.scores.dateValue(entry.date)}</td>
            <td>{t.format.number(entry.score)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
