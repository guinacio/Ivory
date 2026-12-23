/** Prints the average score of each computer level. Usage: npm run levels -- 2000 */
import { averageScore } from '../src/ai/simulate.ts';

const games = Number(process.argv[2] ?? 1000);
for (const level of ['easy', 'medium', 'hard'] as const) {
  console.log(`${level.padEnd(7)} ${averageScore(level, games).toFixed(1)}  (${games} games)`);
}
