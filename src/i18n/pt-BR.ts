import type { Translation } from './dictionary.ts';

/**
 * Brazilian Portuguese. The scorecard uses the names of the Brazilian Yahtzee card
 * (Trinca, Quadra, Full house, Sequência). A roll is a "lance", as in General and Bozó.
 * A held die is "fixo": short enough to sit under dice held side by side on a small phone.
 * Buttons use the infinitive, as Brazilian software does.
 */
export const ptBR: Translation = (f) => {
  const points = (n: number) => f.count(n, { none: '# pontos', one: '# ponto', many: '# de pontos', other: '# pontos' });
  const round = (current: number, rounds: number) => `Rodada ${f.number(current)} de ${f.number(rounds)}`;
  return {
    name: 'Português',
    document: {
      title: 'Ivory · Jogo de dados',
      description: 'Jogo de dados para 1 a 4 jogadores. Cinco dados, quatro lances, treze rodadas.',
    },
    brand: 'Ivory',
    languageSwitch: { label: 'Idioma', changed: 'O jogo agora está em português.' },

    categories: {
      ones: 'Uns',
      twos: 'Dois',
      threes: 'Três',
      fours: 'Quatros',
      fives: 'Cincos',
      sixes: 'Seis',
      threeOfAKind: 'Trinca',
      fourOfAKind: 'Quadra',
      fullHouse: 'Full house',
      smallStraight: 'Sequência baixa',
      largeStraight: 'Sequência alta',
      ivory: 'Ivory',
      chance: 'Chance',
    },
    notes: {
      threeOfAKind: 'Soma dos dados',
      fourOfAKind: 'Soma dos dados',
      fullHouse: 'Trinca e um par',
      smallStraight: '1 a 5 ou 2 a 6',
      largeStraight: 'Só 2 a 6',
      ivory: 'Cinco iguais',
      chance: 'Soma dos dados',
    },
    faces: { 1: 'um', 2: 'dois', 3: 'três', 4: 'quatro', 5: 'cinco', 6: 'seis' },
    modes: {
      solo: 'Individual',
      easy: 'Computador fácil',
      medium: 'Computador médio',
      hard: 'Computador difícil',
      together: 'Em grupo',
      first: 'Ivory antigo',
    },
    computer: 'Computador',
    player: (place) => `Jogador ${f.number(place)}`,
    points,
    round,

    tools: {
      rules: 'Regras',
      highScores: 'Recordes',
      settings: 'Ajustes',
      menu: 'Menu',
      close: 'Fechar',
      soundOn: 'Com som',
      soundOff: 'Sem som',
    },

    menu: {
      tagline: 'Cinco dados, quatro lances, treze rodadas.',
      resume: 'Continuar a partida',
      resumeDetail: (current, rounds, names) => `${round(current, rounds)}, ${f.list(names)}`,
      newGame: 'Nova partida',
      modes: { solo: 'Individual', computer: 'Computador', together: 'Em grupo' },
      level: 'Nível',
      levels: { easy: 'Fácil', medium: 'Médio', hard: 'Difícil' },
      levelNotes: {
        easy: 'Muitas vezes fica com a segunda ou a terceira melhor jogada. Faz em média cerca de 200 pontos.',
        medium: 'Busca o máximo de pontos a cada rodada. Faz em média cerca de 232 pontos.',
        hard: 'Joga para ter o maior total no fim da partida. Faz em média cerca de 248 pontos.',
      },
      yourName: 'Seu nome',
      addPlayer: 'Adicionar jogador',
      removePlayer: 'Remover o último',
      start: 'Começar',
      replacesSaved: 'Começar substitui a partida salva.',
      bestScores: 'Melhores pontuações',
      more: 'Mais opções',
    },

    game: {
      tools: 'Partida',
      yourTurn: 'sua vez',
      computerTurn: 'vez do computador',
      turnOf: (name) => `vez de ${name}`,
      roundAndTurn: (current, rounds, turn) => (turn ? [`${round(current, rounds)},`, turn] : [round(current, rounds)]),
      roll: (dice) => f.count(dice, { one: 'Lançar # dado', other: 'Lançar # dados' }),
      finishTurn: 'Terminar a vez dele',
      rolling: 'Lançando',
      chooseScore: 'Escolha uma casa',
      allHeld: 'Todos fixos',
      rollsLeft: (left, rolls) =>
        left === 0
          ? ['Acabaram os lances', '']
          : [f.count(left, { one: 'Resta #', other: 'Restam #' }), ` de ${f.number(rolls)} lances`],
      dice: 'Dados',
      die: (place, held, face) => `Dado ${f.number(place)}${held ? ' fixo' : ''}, ${face ?? 'ainda não lançado'}`,
      held: 'Fixo',
    },

    card: {
      region: 'Cartela',
      table: 'Pontuações',
      title: 'Cartela',
      take: (category) => `Marcar em ${category}`,
      open: 'Casas contornadas estão livres',
      best: (score) => `Seu recorde: ${f.number(score)}`,
    },

    news: {
      rolled: (name, faces, left) =>
        `${name} tirou ${f.list(faces)}. ${f.count(left, { none: 'Não restam lances', one: 'Resta # lance', other: 'Restam # lances' })}.`,
      scored: (name, gained, category) => `${name} marcou ${points(gained)} em ${category}.`,
      next: (name) => `Agora é a vez de ${name}.`,
    },

    over: {
      solo: (n) => `Você fez ${points(n)}`,
      tie: (n) => `Empate com ${points(n)}`,
      computerWins: (margin) => `O computador venceu por ${points(margin)}`,
      youWin: (margin) => `Você venceu por ${points(margin)}`,
      playerWins: (name, margin) => `${name} venceu por ${points(margin)}`,
      newBest: 'Seu recorde neste navegador.',
      highScores: 'Recordes',
      again: 'Jogar de novo',
      mainMenu: 'Menu principal',
    },

    scores: {
      title: 'Recordes',
      note: 'As pontuações ficam salvas só neste navegador. “Ivory antigo” marca as da primeira versão do jogo.',
      clear: (count) => f.count(count, { one: 'Apagar # pontuação', other: 'Apagar # pontuações' }),
      keep: 'Manter',
      clearMine: 'Apagar minhas pontuações',
      place: 'Lugar',
      name: 'Nome',
      game: 'Modo',
      date: 'Data',
      score: 'Pontos',
      placeValue: (place) => f.ordinal(place, { other: '#º' }),
      // 01/08/2023, as dates are usually written in Brazil.
      dateValue: (timestamp) => f.date(timestamp, { day: '2-digit', month: '2-digit', year: 'numeric' }),
    },

    settings: {
      title: 'Ajustes',
      sound: 'Som',
      volume: 'Volume',
      lessMotion: 'Menos movimento',
      lessMotionNote: 'Os dados aparecem direto no resultado',
    },

    gameMenu: {
      title: 'Menu',
      startAgain: 'Recomeçar',
      confirmRestart: 'Encerrar esta partida e recomeçar',
      mainMenu: 'Menu principal',
      saved: 'A partida fica salva quando você sai.',
    },

    rules: {
      title: 'Regras',
      intro: [
        'Uma partida tem 13 rodadas. Em cada rodada, você lança cinco dados e marca o resultado em uma categoria. Cada categoria é usada uma só vez. Vence quem fizer o maior total.',
        'São quatro lances por vez. Depois de cada lance, fixe os dados que quiser manter e lance os outros. É possível marcar depois de qualquer lance. Uma pontuação marcada não muda mais.',
      ],
      categoriesTitle: 'Categorias',
      categories: [
        { term: 'Uns a Seis', detail: 'A soma dos dados com aquele número.' },
        { term: 'Trinca', detail: 'A soma dos cinco dados, se pelo menos três forem iguais.' },
        { term: 'Quadra', detail: 'A soma dos cinco dados, se pelo menos quatro forem iguais.' },
        { term: 'Full house', detail: '25 pontos com uma trinca e um par.' },
        { term: 'Sequência baixa', detail: '30 pontos com 1 a 5 ou 2 a 6. Os cinco dados precisam estar na sequência.' },
        { term: 'Sequência alta', detail: '40 pontos, só com 2 a 6.' },
        { term: 'Ivory', detail: '50 pontos com cinco dados iguais.' },
        { term: 'Chance', detail: 'A soma dos cinco dados.' },
      ],
      after: 'Dados que não servem para uma categoria marcam 0 nela. Não há bônus. O máximo possível é 340 pontos.',
      keysTitle: 'Teclas',
      keys: [
        { term: 'Espaço', detail: 'Lança os dados ou aperta o botão selecionado' },
        { term: '1 a 5', detail: 'Fixa ou solta um dado, contando da esquerda' },
        { term: 'Setas, Enter', detail: 'Percorrem as casas livres; Enter marca uma' },
        { term: 'M', detail: 'Liga ou desliga o som' },
        { term: '?', detail: 'Regras' },
      ],
    },
  };
};
