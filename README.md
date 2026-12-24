# Ivory

A dice game for one to four players that runs in the browser. Roll five dice, hold the ones you want, and fill thirteen categories.

Play it at [guinacio.github.io/Ivory](https://guinacio.github.io/Ivory/).

![A game in round 8: two fives held in the wooden tray, three dice on green baize, and the scorecard](docs/ivory.jpg)

## Ways to play

- **Solo.** Try to beat your best score.
- **Computer.** Easy averages about 200 points, Medium about 232 and Hard about 248.
- **Pass and play.** Two to four people share one screen.

A game in progress is saved in your browser after every move. High scores are saved there too, and are not shared between devices. After the first visit the game also works offline.

## Languages

The game is in English and Brazilian Portuguese. A first visit follows the browser: any Portuguese setting opens it in Portuguese, anything else in English. The English and Português buttons on the main menu, and in the settings during a game, switch at any time without touching the game in progress. The choice is saved in your browser with the other settings.

Every word the game shows or reads out lives in `src/i18n`, one file per language. Both files must have every entry or the type check fails, and a test fails if a screen writes text of its own.

### Em português

O Ivory também está em português do Brasil. Na primeira visita, o jogo segue o idioma do navegador. Os botões English e Português, no menu inicial e nos ajustes durante a partida, trocam o idioma a qualquer momento sem perder a partida.

## Rules

You have four rolls a turn. After each roll you can hold any dice and roll the rest. You can score after any roll. Each category is used once.

| Category | Points |
|---|---|
| Ones to Sixes | Sum of the dice with that number |
| Three of a kind | Sum of all dice, if three or more match |
| Four of a kind | Sum of all dice, if four or more match |
| Full house | 25 for three of one number and two of another |
| Small straight | 30 for 1 to 5 or 2 to 6 |
| Large straight | 40 for 2 to 6 only |
| Ivory | 50 for five alike |
| Chance | Sum of all dice |

There are no bonuses. The most you can score is 340.

## Keys

| Key | Action |
|---|---|
| Space | Roll, or press the button you moved to |
| 1 to 5 | Hold or release a die, counted from the left |
| Arrows, then Enter | Move through the open scores and take one |
| M | Sound on or off |
| ? | Rules |

## How it works

- `src/engine` holds the rules. It is a pure function: the same seed and the same moves always give the same game.
- The engine draws the dice first. `src/dice3d` then plans a throw that ends on those values.
- `src/ai` plays the computer. Hard looks up a table of the average points still to come for all 8,192 sets of filled categories. It sees only its own card and dice, never the random numbers to come.
- `src/theme` holds the look: colours, type and layout in `club.css`, dice and table materials in `club.ts`.
- `src/app` connects the parts, and `src/ui` draws the screens with Preact.
- `src/i18n` holds every word in both languages, and writes numbers, plurals, lists and dates with `Intl`.

If the browser has no WebGL, flat dice replace the 3D ones.

## Development

You need Node 24.

```bash
npm install
npm run dev        # play it locally
npm test           # rules, computer, dice, storage and game flow
npm run build      # type check, then build into dist/
npm run test:e2e   # browser tests on the built game, using installed Edge
```

Without Edge, `CHANNEL= npm run test:e2e` uses Playwright's own Chromium (`npx playwright install chromium-headless-shell`). `SCREENSHOTS=/tmp/ivory-i18n npm run test:e2e -- screenshots` saves pictures of every screen in both languages.

`npm run table` solves the game again and rewrites the strategy table. Run it if the rules change. `npm run levels` prints the average score of each computer level.

## History

The first version was a Streamlit app from 2023. Its code is in the history of this repository, and its three leaderboard entries are in the high scores. `ivory.py` is now a small page at the old address that links here.

The rules are based on Yahtzee. The font is Literata, under the SIL Open Font License.
