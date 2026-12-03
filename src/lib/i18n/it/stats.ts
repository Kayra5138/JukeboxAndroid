import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import { oneOrMany } from '../write.ts';
import type { PeriodId, Which } from '../../stats/period.ts';

/*
  A period takes a different preposition and article in each sentence it
  goes into ("oggi", "rispetto a ieri", "dell’anno scorso"), so every
  sentence is written out for every period, as the Turkish file does.
*/
type Said = Record<Exclude<PeriodId, 'all'>, string>;

/** One wording for each reading of each period, and one for all time, which has a single reading. */
const by = (period: PeriodId, which: Which, said: Record<Which, Said> & { all: string }) =>
  period === 'all' ? said.all : said[which][period];

const arrow = (change: number) => (change >= 0 ? '↑' : '↓');

/* Lower case in running text, as Italian writes them; raised where a line starts with one. */
const weekdays = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];
const months = [
  'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
];
const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export const stats: Strings['stats'] = {

  period: {
    /* Five to a bar on a narrow phone, about 60 points each: "Settimana" does not fit, so it is shortened. */
    labels: { day: 'Giorno', week: 'Sett.', month: 'Mese', year: 'Anno', all: 'Tutto' },
    which: {
      day: { last: 'Ieri', this: 'Oggi', rolling: 'Ultime 24 ore' },
      week: { last: 'Settimana scorsa', this: 'Questa settimana', rolling: 'Ultimi 7 giorni' },
      month: { last: 'Mese scorso', this: 'Questo mese', rolling: 'Ultimi 30 giorni' },
      year: { last: 'Anno scorso', this: 'Quest’anno', rolling: 'Ultimi 12 mesi' },
    },
    allTime: 'Da sempre',
    monthOf: (date) => `${format.monthsShort[date.getMonth()]} ${date.getFullYear()}`,
    versus: (period, which) =>
      period === 'all'
        ? ''
        : by(period, which, {
            this: {
              day: 'rispetto a ieri',
              week: 'rispetto alla settimana scorsa',
              month: 'rispetto al mese scorso',
              year: 'rispetto all’anno scorso',
            },
            last: {
              day: 'rispetto al giorno prima',
              week: 'rispetto alla settimana prima',
              month: 'rispetto al mese prima',
              year: 'rispetto all’anno prima',
            },
            rolling: {
              day: 'rispetto alle 24 ore precedenti',
              week: 'rispetto ai 7 giorni precedenti',
              month: 'rispetto ai 30 giorni precedenti',
              year: 'rispetto ai 12 mesi precedenti',
            },
            all: '',
          }),
  },

  duration: {
    seconds: (seconds) => `${seconds} s`,
    minutes: (minutes) => `${minutes} min`,
    hours: (hours) => `${hours} h`,
    hoursMinutes: (hours, minutes) => `${hours} h ${minutes} min`,
  },

  figures: {
    plays: 'Ascolti',
    minutes: 'Minuti',
    listened: 'Ascoltato',
    tracks: 'Brani',
    artists: 'Artisti',
    finished: 'Completati',
    aDay: 'Al giorno',
    peakHour: 'Ora di punta',
    streak: 'Serie',
    days: (count) => `${count} ${oneOrMany(count, 'giorno', 'giorni')}`,
  },

  chart: {
    day: (date) =>
      `${capital(weekdays[(date.getDay() + 6) % 7]!)} ${date.getDate()} ${months[date.getMonth()]}`,
    month: (date) => `${capital(months[date.getMonth()]!)} ${date.getFullYear()}`,
    date: (date) => `${date.getDate()} ${months[date.getMonth()]}`,
    monthName: (date) => months[date.getMonth()]!,
  },

  screen: {
    emptyTitle: 'Ancora nessun ascolto.',
    emptyBody:
      'Un brano conta quando ne hai ascoltato trenta secondi, o metà se dura meno di un minuto.',
    recap: 'Riepilogo',
    openRecap: 'Apri il tuo riepilogo',
    changeFigure: (change) => `${arrow(change)} ${Math.abs(change)}%`,
    against: (comparison, before) => (before ? `${comparison} · ${before}` : comparison),
    nothingYet: 'Ancora niente in questo periodo',
    time: 'Tempo',
    plays: 'Ascolti',
    playsCount: (count) => `${count} ${oneOrMany(count, 'ascolto', 'ascolti')}`,
    was: (before) => `prima: ${before}`,
    lists: { tracks: 'Brani', artists: 'Artisti', genres: 'Generi' },
    lookUpForGenres: 'Cerca le informazioni dei brani per raccogliere i generi.',
    nothingInPeriod: 'Niente in questo periodo.',
  },

  report: {
    tracksHeading: 'I tuoi brani top',
    tracksLead: (period, which) =>
      by(period, which, {
        this: {
          day: 'Quello che hai ascoltato di più oggi',
          week: 'Quello che hai ascoltato di più questa settimana',
          month: 'Quello che hai ascoltato di più questo mese',
          year: 'Quello che hai ascoltato di più quest’anno',
        },
        last: {
          day: 'Quello che hai ascoltato di più ieri',
          week: 'Quello che hai ascoltato di più la settimana scorsa',
          month: 'Quello che hai ascoltato di più il mese scorso',
          year: 'Quello che hai ascoltato di più l’anno scorso',
        },
        rolling: {
          day: 'Quello che hai ascoltato di più nelle ultime 24 ore',
          week: 'Quello che hai ascoltato di più negli ultimi 7 giorni',
          month: 'Quello che hai ascoltato di più negli ultimi 30 giorni',
          year: 'Quello che hai ascoltato di più negli ultimi 12 mesi',
        },
        all: 'Quello che hai ascoltato di più finora',
      }),
    artistsHeading: 'I tuoi artisti top',
    artistsLead: (period, which) =>
      by(period, which, {
        this: {
          day: 'Con chi hai passato la giornata',
          week: 'Con chi hai passato la settimana',
          month: 'Con chi hai passato il mese',
          year: 'Con chi hai passato l’anno',
        },
        last: {
          day: 'Con chi hai passato la giornata di ieri',
          week: 'Con chi hai passato la settimana scorsa',
          month: 'Con chi hai passato il mese scorso',
          year: 'Con chi hai passato l’anno scorso',
        },
        rolling: {
          day: 'Con chi hai passato le ultime 24 ore',
          week: 'Con chi hai passato gli ultimi 7 giorni',
          month: 'Con chi hai passato gli ultimi 30 giorni',
          year: 'Con chi hai passato gli ultimi 12 mesi',
        },
        all: 'Con chi hai passato il tempo finora',
      }),
    genresHeading: 'Il tuo suono',
    genresLead: (period, which) =>
      by(period, which, {
        this: {
          day: 'I generi di oggi',
          week: 'I generi di questa settimana',
          month: 'I generi di questo mese',
          year: 'I generi di quest’anno',
        },
        last: {
          day: 'I generi di ieri',
          week: 'I generi della settimana scorsa',
          month: 'I generi del mese scorso',
          year: 'I generi dell’anno scorso',
        },
        rolling: {
          day: 'I generi delle ultime 24 ore',
          week: 'I generi degli ultimi 7 giorni',
          month: 'I generi degli ultimi 30 giorni',
          year: 'I generi degli ultimi 12 mesi',
        },
        all: 'I generi di sempre',
      }),
    clockHeading: 'Le tue ore',
    /* [hour] is `21:00`; one o'clock takes the elided article, "all’01:00". */
    clockLead: (hour) =>
      `Hai ascoltato di più intorno ${hour.startsWith('01:') ? 'all’' : 'alle '}${hour}`,
    numbersHeading: 'In numeri',
    tapesHeading: 'Le tue cassette',
    tapesLead: 'Cosa hai ascoltato oltre alla musica',
    tapeLead: 'Il più ascoltato oltre alla musica',
    streakDays: (count) => oneOrMany(count, '1 giorno', `${count} giorni`),
    firstHeading: {
      day: 'La tua giornata è iniziata con',
      week: 'La tua settimana è iniziata con',
      month: 'Il tuo mese è iniziato con',
      year: 'Il tuo anno è iniziato con',
      all: 'Tutto è iniziato con',
    },
    obsessionHeading: 'La tua ossessione',
    newFacesHeading: 'Volti nuovi',
    albumHeading: {
      day: 'Il tuo album del giorno',
      week: 'Il tuo album della settimana',
      month: 'Il tuo album del mese',
      year: 'Il tuo album dell’anno',
      all: 'Il tuo album di sempre',
    },
    monthsHeading: 'Mese per mese',
    listenerHeading: 'Che ascoltatore sei',
  },

  cards: {
    listenedFor: 'Hai ascoltato per',
    change: (change, comparison) => `${arrow(change)} ${Math.abs(change)}% ${comparison}`,
    numberOne: 'NUMERO UNO',
    plays: (count) => oneOrMany(count, '1 ascolto', `${count} ascolti`),
    minutesWord: (count) => oneOrMany(count, 'minuto', 'minuti'),
    minutesShort: (count) => `${count} min`,
    minutes: (count) => oneOrMany(count, '1 minuto', `${count} minuti`),
    perDay: (amount) => `In media ${amount} al giorno`,
    total: (amount) => `${amount} in tutto`,
    mostPlayed: 'Brano più ascoltato',
    mostPlayedArtist: 'Artista più ascoltato',
    tapesCount: (heard, finished) => `${oneOrMany(heard, '1 cassetta', `${heard} cassette`)}${finished > 0 ? ` · ${finished} finite` : ''}`,
    tapeFinished: 'finita',
    episodes: (count) => oneOrMany(count, '1 episodio', `${count} episodi`),
    progressIn: (share) => `${share} ascoltato`,
    andMore: (names) => `e ${names}`,
    photos: (count, names, licences) => `Foto: ${names ? `${names} · ` : ''}${licences}`,
    endedWith: (title, date) => `…e per finire: ${title}, il ${date}`,
    obsessionLine: (date, count) => `Il ${date} l’hai ascoltata ${count} volte.`,
    obsessionOneDay: 'In un solo giorno.',
    newFacesWord: (count) => oneOrMany(count, 'artista ascoltato per la prima volta', 'artisti ascoltati per la prima volta'),
    stuck: 'La tua scoperta',
    biggestMonth: (month, amount) => `Il tuo mese più intenso: ${month}, ${amount}`,
    mostIn: (month) => `Il più ascoltato a ${month}`,
    listeners: {
      night: { name: 'Nottambulo', line: 'La tua musica esce quando fa buio.' },
      early: { name: 'Mattiniero', line: 'La tua giornata inizia con una canzone.' },
      devoted: { name: 'Fan fedele', line: 'Un artista ha il tuo cuore.' },
      repeat: { name: 'In loop', line: 'Quando una canzone ti prende, la rimetti.' },
      explorer: { name: 'Esploratore', line: 'Sempre a caccia di qualcuno di nuovo.' },
      restless: { name: 'Irrequieto', line: 'Avanti, avanti, avanti: sai cosa vuoi.' },
      whole: { name: 'Fino in fondo', line: 'Lasci finire ogni canzone.' },
      allRounder: { name: 'Il mixtape', line: 'Nessuna abitudine fissa: un po’ di tutto.' },
    },
    listenerChips: {
      night: (share) => `${share} di notte`,
      morning: (share) => `${share} di mattina`,
      top: (share) => `${share} un solo artista`,
      replay: (share) => `${share} riascolti`,
      fresh: (share) => `${share} artisti nuovi`,
      finished: (share) => `${share} finiti`,
    },
  },

  customize: {
    title: 'Modifica il riepilogo',
    content: 'Contenuto',
    rank: 'Ordinato per',
    rankTime: 'Tempo',
    rankPlays: 'Ascolti',
    rows: 'Le classifiche mostrano',
    five: 'Top 5',
    ten: 'Top 10',
    time: 'Tempo in',
    minutes: 'Minuti',
    hours: 'Ore',
    plays: 'Ascolti nelle righe',
    playsNote: 'Quante volte, sotto il tempo.',
    totals: 'Totale sotto le classifiche',
    totalsNote: 'Il tempo di ascolto totale, sotto le classifiche e le ore.',
    compare: 'Confronta con prima',
    compareNote: 'La prima scheda dice come è cambiato il tempo di ascolto rispetto al periodo precedente.',
    daily: 'Media al giorno',
    dailyNote: 'Sotto le ore: quanto è durato in media un giorno.',
    minutesOnRows: 'Tempo nelle righe',
    minutesNote: 'Quanto è stato ascoltato ciascuno.',
    look: 'Aspetto',
    wall: 'Muro di copertine',
    wallOff: 'No',
    wallFaint: 'Tenue',
    wallNormal: 'Medio',
    wallStrong: 'Marcato',
    colours: 'Colori',
    coloursCover: 'Copertine',
    coloursPalette: 'Tavolozza',
    coloursTheme: 'Tema',
    backdrop: 'Sfondo',
    backdropGradient: 'Sfumatura',
    backdropBlurred: 'Copertina sfocata',
    backdropStripes: 'Strisce',
    backdropGrooves: 'Solchi',
    backdropWave: 'Onda sonora',
    backdropShapes: 'Forme',
    backdropDots: 'Retino',
    backdropNote: 'La prima scheda, i brani, i numeri e l’ultima scheda mantengono il proprio.',
    size: 'Formato',
    sizeStory: 'Storia 9:16',
    sizePost: 'Post 4:5',
    sizeSquare: 'Quadrato',
    tapes: 'Cassette e podcast',
    tapesCards: 'Schede proprie alla fine',
    tapesNote: 'Mai contati con la musica, comunque sia questa opzione: un libro lungo finirebbe sopra i brani.',
    reset: 'Ripristina predefiniti',
    resetAsk: 'Riportare il riepilogo com’era?',
    resetNote: 'Ogni scelta torna com’era e ogni titolo al suo. Ciò che è nascosto resta nascosto.',
    resetYes: 'Ripristina',
    photos: 'Foto degli artisti',
    photosNote: 'Le foto portano la loro fonte in fondo alla scheda, come chiedono le licenze. Spento, un artista è mostrato con la copertina del suo brano più ascoltato.',
    words: 'Testi',
    headings: 'Titoli',
    headingHint: 'Se vuoto, la scheda tiene il suo.',
    name: 'JUKEBOX e il logo',
    date: 'Periodo',
    home: 'Indirizzo web',
    hidden: 'Nascosti',
    hiddenNote: 'Non compaiono nelle classifiche né nell’ultima scheda. I totali li contano comunque: sono stati ascoltati.',
    findToHide: 'Cerca un brano o un artista da nascondere',
    anArtist: 'Artista',
    hide: 'Nascondi',
    show: 'Mostra',
    nothingHidden: 'Niente di nascosto.',
    cards: 'Schede',
    cardsNote: 'Ognuna compare solo se c’è abbastanza da dire: mese per mese per un anno o per sempre, volti nuovi se ci sono ascolti di prima.',
    cardFirst: 'La prima canzone',
    cardObsession: 'La tua ossessione',
    cardNewFaces: 'Volti nuovi',
    cardAlbum: 'L’album del periodo',
    cardMonths: 'Mese per mese',
    cardListener: 'Che ascoltatore sei',
  },

  yearRecap: {
    ready: (year) => `Il tuo riepilogo ${year} è pronto`,
    see: 'Guarda',
  },
  viewer: {
    share: 'Condividi',
    saved: 'Salvato nella galleria.',
    cannotSave: 'Installa la versione Android aggiornata per salvare le immagini.',
    cannotShare: 'Installa la versione Android aggiornata per condividere le immagini.',
    whole: 'Mostra a schermo intero',
    customize: 'Personalizza',
    which: (at, of) => `Scheda ${at} di ${of}`,
    failed: 'Non ha funzionato. Riprova.',
  },
};
