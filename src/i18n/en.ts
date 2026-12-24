import type { Translation } from './dictionary.ts';

export const en: Translation = (f) => {
  const points = (n: number) => f.count(n, { one: '# point', other: '# points' });
  const round = (current: number, rounds: number) => `Round ${f.number(current)} of ${f.number(rounds)}`;
  return {
    name: 'English',
    document: {
      title: 'Ivory · Dice game',
      description: 'A dice game for one to four players. Five dice, four rolls, thirteen rounds.',
    },
    brand: 'Ivory',
    languageSwitch: { label: 'Language', changed: 'The game is now in English.' },

    categories: {
      ones: 'Ones',
      twos: 'Twos',
      threes: 'Threes',
      fours: 'Fours',
      fives: 'Fives',
      sixes: 'Sixes',
      threeOfAKind: 'Three of a kind',
      fourOfAKind: 'Four of a kind',
      fullHouse: 'Full house',
      smallStraight: 'Small straight',
      largeStraight: 'Large straight',
      ivory: 'Ivory',
      chance: 'Chance',
    },
    notes: {
      threeOfAKind: 'Sum of dice',
      fourOfAKind: 'Sum of dice',
      fullHouse: '3 and 2 alike',
      smallStraight: '1 to 5 or 2 to 6',
      largeStraight: '2 to 6 only',
      ivory: 'Five alike',
      chance: 'Sum of dice',
    },
    faces: { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six' },
    modes: {
      solo: 'Solo',
      easy: 'Easy computer',
      medium: 'Medium computer',
      hard: 'Hard computer',
      together: 'Pass and play',
      first: 'Old Ivory',
    },
    computer: 'Computer',
    player: (place) => `Player ${f.number(place)}`,
    points,
    round,

    tools: {
      rules: 'Rules',
      highScores: 'High scores',
      settings: 'Settings',
      menu: 'Menu',
      close: 'Close',
      soundOn: 'Sound on',
      soundOff: 'Sound off',
    },

    menu: {
      tagline: 'Five dice, four rolls, thirteen rounds.',
      resume: 'Continue your game',
      resumeDetail: (current, rounds, names) => `${round(current, rounds)}, ${f.list(names)}`,
      newGame: 'New game',
      modes: { solo: 'Solo', computer: 'Computer', together: 'Pass and play' },
      level: 'Level',
      levels: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
      levelNotes: {
        easy: 'Often picks a second or third choice. Averages about 200.',
        medium: 'Chases the most points each turn. Averages about 232.',
        hard: 'Plays for the highest average total. Averages about 248.',
      },
      yourName: 'Your name',
      addPlayer: 'Add a player',
      removePlayer: 'Remove the last',
      start: 'Start',
      replacesSaved: 'Starting replaces the saved game.',
      bestScores: 'Best scores',
      more: 'More',
    },

    game: {
      tools: 'Game',
      yourTurn: 'your turn',
      computerTurn: "computer's turn",
      turnOf: (name) => `${name}'s turn`,
      roundAndTurn: (current, rounds, turn) => (turn ? [`${round(current, rounds)},`, turn] : [round(current, rounds)]),
      roll: (dice) => f.count(dice, { one: 'Roll # die', other: 'Roll # dice' }),
      finishTurn: 'Finish its turn',
      rolling: 'Rolling',
      chooseScore: 'Choose a score',
      allHeld: 'All dice held',
      rollsLeft: (left, rolls) =>
        left === 0 ? ['No rolls left', ''] : [f.count(left, { one: '# roll left', other: '# rolls left' }), ` of ${f.number(rolls)}`],
      dice: 'Dice',
      die: (place, held, face) => `Die ${f.number(place)}${held ? ' held' : ''}, ${face ?? 'not rolled'}`,
      held: 'Held',
    },

    card: {
      region: 'Scorecard',
      table: 'Scores',
      title: 'Scorecard',
      take: (category) => `Score in ${category}`,
      open: 'Outlined boxes are open to you',
      best: (score) => `Your best ${f.number(score)}`,
    },

    news: {
      rolled: (name, faces, left) =>
        `${name} rolled ${f.list(faces)}. ${f.count(left, { none: 'No rolls', one: '# roll', other: '# rolls' })} left.`,
      scored: (name, gained, category) => `${name} scored ${points(gained)} in ${category}.`,
      next: (name) => `${name} is next.`,
    },

    over: {
      solo: (n) => `You scored ${points(n)}`,
      tie: (n) => `A tie at ${f.number(n)}`,
      computerWins: (margin) => `The computer wins by ${points(margin)}`,
      youWin: (margin) => `You win by ${points(margin)}`,
      playerWins: (name, margin) => `${name} wins by ${points(margin)}`,
      newBest: 'Your best score in this browser.',
      highScores: 'High scores',
      again: 'Play again',
      mainMenu: 'Main menu',
    },

    scores: {
      title: 'High scores',
      note: 'Scores are saved in this browser only. Old Ivory marks scores from the first version of the game.',
      clear: (count) => f.count(count, { one: 'Clear # score', other: 'Clear # scores' }),
      keep: 'Keep them',
      clearMine: 'Clear my scores',
      place: 'Place',
      name: 'Name',
      game: 'Game',
      date: 'Date',
      score: 'Score',
      placeValue: (place) => f.ordinal(place, { one: '#st', two: '#nd', few: '#rd', other: '#th' }),
      dateValue: (timestamp) => f.date(timestamp, { day: 'numeric', month: 'short', year: 'numeric' }),
    },

    settings: {
      title: 'Settings',
      sound: 'Sound',
      volume: 'Volume',
      lessMotion: 'Less motion',
      lessMotionNote: 'Dice fade to their result',
    },

    gameMenu: {
      title: 'Menu',
      startAgain: 'Start again',
      confirmRestart: 'End this game and start again',
      mainMenu: 'Main menu',
      saved: 'Your game is saved when you leave.',
    },

    rules: {
      title: 'Rules',
      intro: [
        'A game has 13 rounds. Each round you roll five dice and score them in one category. Each category is used once. The highest total wins.',
        'You have four rolls a turn. After each roll, choose the dice to hold and roll the rest. You can score after any roll. A score cannot be changed later.',
      ],
      categoriesTitle: 'Categories',
      categories: [
        { term: 'Ones to Sixes', detail: 'The sum of the dice with that number.' },
        { term: 'Three of a kind', detail: 'The sum of all five dice, if three or more match.' },
        { term: 'Four of a kind', detail: 'The sum of all five dice, if four or more match.' },
        { term: 'Full house', detail: '25 for three of one number and two of another.' },
        { term: 'Small straight', detail: '30 for 1 to 5 or 2 to 6. All five dice must be in the run.' },
        { term: 'Large straight', detail: '40 for 2 to 6 only.' },
        { term: 'Ivory', detail: '50 for five alike.' },
        { term: 'Chance', detail: 'The sum of all five dice.' },
      ],
      after: 'Dice that do not fit a category score 0 there. There are no bonuses. The most you can score is 340.',
      keysTitle: 'Keys',
      keys: [
        { term: 'Space', detail: 'Roll, or press the button you moved to' },
        { term: '1 to 5', detail: 'Hold or release a die, counted from the left' },
        { term: 'Arrows, Enter', detail: 'Move through the open scores, take one' },
        { term: 'M', detail: 'Sound on or off' },
        { term: '?', detail: 'Rules' },
      ],
    },
  };
};
