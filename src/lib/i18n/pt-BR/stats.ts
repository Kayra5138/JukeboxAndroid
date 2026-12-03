import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import type { PeriodId, Which } from '../../stats/period.ts';
import { oneOrMany } from '../write.ts';

/*
  A period is not one phrase dropped into every sentence: it is "hoje" in one,
  "de hoje" in another, "vs. ontem" beside a percentage, and the article and
  preposition change with it ("na semana passada", "do mês passado", "das
  últimas 24 horas"). So every sentence is written out for every period.
*/
type Said = Record<Exclude<PeriodId, 'all'>, string>;

/** One wording for each reading of each period, and one for all time, which has a single reading. */
const by = (period: PeriodId, which: Which, said: Record<Which, Said> & { all: string }) =>
  period === 'all' ? said.all : said[which][period];

/** The period as an adverb, ending a sentence: "O que você mais ouviu esta semana". */
const when = (period: PeriodId, which: Which) =>
  by(period, which, {
    this: { day: 'hoje', week: 'esta semana', month: 'este mês', year: 'este ano' },
    last: { day: 'ontem', week: 'na semana passada', month: 'no mês passado', year: 'no ano passado' },
    rolling: {
      day: 'nas últimas 24 horas',
      week: 'nos últimos 7 dias',
      month: 'nos últimos 30 dias',
      year: 'nos últimos 12 meses',
    },
    all: 'até agora',
  });

const arrow = (change: number) => (change >= 0 ? '↑' : '↓');

/* Monday first. Lowercase, as Portuguese writes them inside a date; a label raises the first letter. */
const weekdays = ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado', 'domingo'];
const months = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
const capitalised = (line: string) => line.charAt(0).toUpperCase() + line.slice(1);

export const stats: Strings['stats'] = {

  period: {
    labels: { day: 'Dia', week: 'Semana', month: 'Mês', year: 'Ano', all: 'Tudo' },
    which: {
      day: { last: 'Ontem', this: 'Hoje', rolling: 'Últimas 24 horas' },
      week: { last: 'Semana passada', this: 'Esta semana', rolling: 'Últimos 7 dias' },
      month: { last: 'Mês passado', this: 'Este mês', rolling: 'Últimos 30 dias' },
      year: { last: 'Ano passado', this: 'Este ano', rolling: 'Últimos 12 meses' },
    },
    allTime: 'Desde o início',
    monthOf: (date) => `${format.monthsShort[date.getMonth()]} ${date.getFullYear()}`,
    versus: (period, which) =>
      period === 'all'
        ? ''
        : by(period, which, {
            this: { day: 'vs. ontem', week: 'vs. semana passada', month: 'vs. mês passado', year: 'vs. ano passado' },
            last: { day: 'vs. dia anterior', week: 'vs. semana anterior', month: 'vs. mês anterior', year: 'vs. ano anterior' },
            rolling: {
              day: 'vs. 24 horas anteriores',
              week: 'vs. 7 dias anteriores',
              month: 'vs. 30 dias anteriores',
              year: 'vs. 12 meses anteriores',
            },
            all: '',
          }),
  },

  duration: {
    seconds: (seconds) => `${seconds}s`,
    minutes: (minutes) => `${minutes}min`,
    hours: (hours) => `${hours}h`,
    hoursMinutes: (hours, minutes) => `${hours}h ${minutes}min`,
  },

  figures: {
    plays: 'Reproduções',
    minutes: 'Minutos',
    listened: 'Ouvido',
    tracks: 'Faixas',
    artists: 'Artistas',
    finished: 'Completas',
    aDay: 'Por dia',
    peakHour: 'Hora de pico',
    streak: 'Sequência',
    days: (count) => `${count} ${oneOrMany(count, 'dia', 'dias')}`,
  },

  chart: {
    day: (date) =>
      `${capitalised(weekdays[(date.getDay() + 6) % 7]!)}, ${date.getDate()} de ${months[date.getMonth()]}`,
    month: (date) => `${capitalised(months[date.getMonth()]!)} de ${date.getFullYear()}`,
    date: (date) => `${date.getDate()} de ${months[date.getMonth()]}`,
    monthName: (date) => months[date.getMonth()]!,
  },

  screen: {
    emptyTitle: 'Nada ouvido ainda.',
    emptyBody:
      'Uma faixa conta depois que você ouve trinta segundos dela, ou metade, se ela tiver menos de um minuto.',
    recap: 'Retrospectiva',
    openRecap: 'Abrir sua retrospectiva',
    changeFigure: (change) => `${arrow(change)} ${Math.abs(change)}%`,
    against: (comparison, before) => (before ? `${comparison} · ${before}` : comparison),
    nothingYet: 'Nada ainda neste período',
    time: 'Tempo',
    plays: 'Reproduções',
    playsCount: (count) => `${count} ${oneOrMany(count, 'reprodução', 'reproduções')}`,
    was: (before) => `antes: ${before}`,
    lists: { tracks: 'Faixas', artists: 'Artistas', genres: 'Gêneros' },
    lookUpForGenres: 'Consulte as faixas para reunir gêneros.',
    nothingInPeriod: 'Nada neste período.',
  },

  report: {
    tracksHeading: 'Suas faixas mais ouvidas',
    tracksLead: (period, which) => `O que você mais ouviu ${when(period, which)}`,
    artistsHeading: 'Seus artistas mais ouvidos',
    artistsLead: (period, which) => `Quem esteve com você ${when(period, which)}`,
    genresHeading: 'Seu som',
    genresLead: (period, which) =>
      by(period, which, {
        this: { day: 'A cara de hoje', week: 'A cara desta semana', month: 'A cara deste mês', year: 'A cara deste ano' },
        last: {
          day: 'A cara de ontem',
          week: 'A cara da semana passada',
          month: 'A cara do mês passado',
          year: 'A cara do ano passado',
        },
        rolling: {
          day: 'A cara das últimas 24 horas',
          week: 'A cara dos últimos 7 dias',
          month: 'A cara dos últimos 30 dias',
          year: 'A cara dos últimos 12 meses',
        },
        all: 'A cara de tudo até agora',
      }),
    clockHeading: 'Seus horários',
    /* [hour] is `14:00`; one o'clock takes the singular, "da 01:00". */
    clockLead: (hour) => `Você ouviu mais por volta ${hour.startsWith('01:') ? 'da' : 'das'} ${hour}`,
    numbersHeading: 'Em números',
    tapesHeading: 'Suas fitas',
    tapesLead: 'O que você ouviu além de música',
    tapeLead: 'O mais ouvido além de música',
    streakDays: (count) => oneOrMany(count, '1 dia', `${count} dias`),
    firstHeading: {
      day: 'Seu dia começou com',
      week: 'Sua semana começou com',
      month: 'Seu mês começou com',
      year: 'Seu ano começou com',
      all: 'Tudo começou com',
    },
    obsessionHeading: 'Sua obsessão',
    newFacesHeading: 'Caras novas',
    albumHeading: {
      day: 'Seu álbum do dia',
      week: 'Seu álbum da semana',
      month: 'Seu álbum do mês',
      year: 'Seu álbum do ano',
      all: 'Seu álbum de todos os tempos',
    },
    monthsHeading: 'Mês a mês',
    listenerHeading: 'Seu tipo de ouvinte',
  },

  cards: {
    listenedFor: 'Você ouviu por',
    change: (change, comparison) => `${arrow(change)} ${Math.abs(change)}% ${comparison}`,
    numberOne: 'NÚMERO UM',
    plays: (count) => oneOrMany(count, '1 reprodução', `${count} reproduções`),
    minutesWord: (count) => oneOrMany(count, 'minuto', 'minutos'),
    minutesShort: (count) => `${count} min`,
    minutes: (count) => oneOrMany(count, '1 minuto', `${count} minutos`),
    perDay: (amount) => `Em média, ${amount} por dia`,
    total: (amount) => `${amount} no total`,
    mostPlayed: 'Mais tocada',
    mostPlayedArtist: 'Artista mais ouvido',
    tapesCount: (heard, finished) => `${oneOrMany(heard, '1 fita', `${heard} fitas`)}${finished > 0 ? ` · ${finished} terminadas` : ''}`,
    tapeFinished: 'terminada',
    episodes: (count) => oneOrMany(count, '1 episódio', `${count} episódios`),
    progressIn: (share) => `${share} ouvido`,
    andMore: (names) => `e ${names}`,
    photos: (count, names, licences) => `${count === 1 ? 'Foto' : 'Fotos'}: ${names ? `${names} · ` : ''}${licences}`,
    endedWith: (title, date) => `…e terminou com ${title}, em ${date}`,
    obsessionLine: (date, count) => `Em ${date}, você a ouviu ${count} vezes.`,
    obsessionOneDay: 'Num dia só.',
    newFacesWord: (count) => oneOrMany(count, 'artista que você ouviu pela primeira vez', 'artistas que você ouviu pela primeira vez'),
    stuck: 'A grande descoberta',
    biggestMonth: (month, amount) => `Seu mês mais intenso: ${month}, ${amount}`,
    mostIn: (month) => `O mais ouvido em ${month}`,
    listeners: {
      night: { name: 'Coruja', line: 'Sua música sai quando escurece.' },
      early: { name: 'Madrugador', line: 'Seu dia começa com uma música.' },
      devoted: { name: 'Fã fiel', line: 'Um artista tem o seu coração.' },
      repeat: { name: 'No repeat', line: 'Quando uma música te pega, você toca de novo.' },
      explorer: { name: 'Explorador', line: 'Sempre atrás de alguém novo.' },
      restless: { name: 'Inquieto', line: 'Próxima, próxima, próxima: você sabe o que quer.' },
      whole: { name: 'Até o fim', line: 'Você deixa cada música tocar até o fim.' },
      allRounder: { name: 'A mixtape', line: 'Nenhum hábito fixo: um pouco de tudo.' },
    },
    listenerChips: {
      night: (share) => `${share} à noite`,
      morning: (share) => `${share} de manhã`,
      top: (share) => `${share} um só artista`,
      replay: (share) => `${share} repetições`,
      fresh: (share) => `${share} artistas novos`,
      finished: (share) => `${share} terminadas`,
    },
  },

  customize: {
    title: 'Editar retrospectiva',
    content: 'Conteúdo',
    rank: 'Ordenado por',
    rankTime: 'Tempo',
    rankPlays: 'Reproduções',
    rows: 'As listas mostram',
    five: 'Top 5',
    ten: 'Top 10',
    time: 'Tempo em',
    minutes: 'Minutos',
    hours: 'Horas',
    plays: 'Reproduções nas linhas',
    playsNote: 'Quantas vezes, abaixo do tempo.',
    totals: 'Total abaixo das listas',
    totalsNote: 'O tempo total ouvido, abaixo das listas e das horas.',
    compare: 'Comparar com antes',
    compareNote: 'O primeiro cartão diz como o tempo ouvido mudou em relação ao período anterior.',
    daily: 'Média por dia',
    dailyNote: 'Abaixo das horas: quanto deu um dia em média.',
    minutesOnRows: 'Tempo nas linhas',
    minutesNote: 'Quanto cada um foi ouvido.',
    look: 'Aparência',
    wall: 'Mural de capas',
    wallOff: 'Não',
    wallFaint: 'Suave',
    wallNormal: 'Médio',
    wallStrong: 'Forte',
    colours: 'Cores',
    coloursCover: 'Capas',
    coloursPalette: 'Paleta',
    coloursTheme: 'Tema',
    backdrop: 'Fundo',
    backdropGradient: 'Degradê',
    backdropBlurred: 'Capa desfocada',
    backdropStripes: 'Listras',
    backdropGrooves: 'Sulcos',
    backdropWave: 'Onda sonora',
    backdropShapes: 'Formas',
    backdropDots: 'Retícula',
    backdropNote: 'O primeiro cartão, as músicas, os números e o último cartão mantêm o seu.',
    size: 'Tamanho',
    sizeStory: 'Story 9:16',
    sizePost: 'Post 4:5',
    sizeSquare: 'Quadrado',
    tapes: 'Fitas e podcasts',
    tapesCards: 'Cartões próprios no fim',
    tapesNote: 'Nunca contados com a música, seja qual for esta opção: um livro longo ficaria acima das músicas.',
    reset: 'Restaurar padrões',
    resetAsk: 'Voltar a retrospectiva ao padrão?',
    resetNote: 'Cada escolha volta ao padrão e cada título ao seu. O que está oculto continua oculto.',
    resetYes: 'Restaurar',
    photos: 'Fotos dos artistas',
    photosNote: 'As fotos levam o crédito no pé do cartão, como pedem as licenças. Desligado, o artista aparece com a capa da música mais ouvida.',
    words: 'Textos',
    headings: 'Títulos',
    headingHint: 'Se ficar vazio, o cartão usa o próprio.',
    name: 'JUKEBOX e o logo',
    date: 'Período',
    home: 'Endereço web',
    hidden: 'Ocultos',
    hiddenNote: 'Ficam fora das listas e do último cartão. Os totais ainda contam: foram ouvidos.',
    findToHide: 'Busque uma música ou um artista para ocultar',
    anArtist: 'Artista',
    hide: 'Ocultar',
    show: 'Mostrar',
    nothingHidden: 'Nada oculto.',
    cards: 'Cartões',
    cardsNote: 'Cada um só aparece quando há o bastante para contar: mês a mês para um ano ou tudo, caras novas quando há audições de antes.',
    cardFirst: 'A primeira música',
    cardObsession: 'Sua obsessão',
    cardNewFaces: 'Caras novas',
    cardAlbum: 'O álbum do período',
    cardMonths: 'Mês a mês',
    cardListener: 'Tipo de ouvinte',
  },

  yearRecap: {
    ready: (year) => `Sua retrospectiva ${year} está pronta`,
    see: 'Ver',
  },
  viewer: {
    share: 'Compartilhar',
    saved: 'Salvo na sua galeria.',
    cannotSave: 'Instale a versão atualizada para Android para salvar imagens.',
    cannotShare: 'Instale a versão atualizada para Android para compartilhar imagens.',
    whole: 'Ver em tela cheia',
    customize: 'Personalizar',
    which: (at, of) => `Cartão ${at} de ${of}`,
    failed: 'Não deu certo. Tente de novo.',
  },
};
