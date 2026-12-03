import { format, NNBSP } from './format.ts';
import type { Strings } from '../en/index.ts';
import { oneOrMany } from '../write.ts';
import type { PeriodId, Which } from '../../stats/period.ts';

/*
  In the recap's sentences a period is an adverbial — "heute", "letzte Woche",
  "in den letzten 7 Tagen", "bisher" — and every sentence below is built so
  that this one form fits it. The comparison beside a percentage is its own
  table, because there it is "zum Vortag", "zur Vorwoche" and so on.
*/
function saidAs(period: PeriodId, which: Which): string {
  if (period === 'all') return 'bisher';
  if (which === 'last') {
    return { day: 'gestern', week: 'letzte Woche', month: 'letzten Monat', year: 'letztes Jahr' }[period];
  }
  if (which === 'rolling') {
    return {
      day: 'in den letzten 24 Stunden',
      week: 'in den letzten 7 Tagen',
      month: 'in den letzten 30 Tagen',
      year: 'in den letzten 12 Monaten',
    }[period];
  }
  return { day: 'heute', week: 'diese Woche', month: 'diesen Monat', year: 'dieses Jahr' }[period];
}

const arrow = (change: number) => (change >= 0 ? '↑' : '↓');

const weekdays = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const months = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
];

export const stats: Strings['stats'] = {

  period: {
    labels: { day: 'Tag', week: 'Woche', month: 'Monat', year: 'Jahr', all: 'Gesamt' },
    which: {
      day: { last: 'Gestern', this: 'Heute', rolling: 'Letzte 24 Stunden' },
      week: { last: 'Letzte Woche', this: 'Diese Woche', rolling: 'Letzte 7 Tage' },
      month: { last: 'Letzter Monat', this: 'Dieser Monat', rolling: 'Letzte 30 Tage' },
      year: { last: 'Letztes Jahr', this: 'Dieses Jahr', rolling: 'Letzte 12 Monate' },
    },
    allTime: 'Gesamtzeitraum',
    monthOf: (date) => `${format.monthsShort[date.getMonth()]} ${date.getFullYear()}`,
    /*
      Today is set against yesterday, this week against the one before it:
      the day, week, month or year before the one shown is what "Vortag",
      "Vorwoche", "Vormonat" and "Vorjahr" mean, whichever of the two
      readings is on screen.
    */
    versus: (period, which) => {
      if (period === 'all') return '';
      if (which === 'rolling') {
        return {
          day: 'zu den vorherigen 24 Stunden',
          week: 'zu den vorherigen 7 Tagen',
          month: 'zu den vorherigen 30 Tagen',
          year: 'zu den vorherigen 12 Monaten',
        }[period];
      }
      return { day: 'zum Vortag', week: 'zur Vorwoche', month: 'zum Vormonat', year: 'zum Vorjahr' }[period];
    },
  },

  /* `4 h 12 min`, with narrow spaces that keep it nearly as tight as the English. */
  duration: {
    seconds: (seconds) => `${seconds}${NNBSP}s`,
    minutes: (minutes) => `${minutes}${NNBSP}min`,
    hours: (hours) => `${hours}${NNBSP}h`,
    hoursMinutes: (hours, minutes) => `${hours}${NNBSP}h ${minutes}${NNBSP}min`,
  },

  figures: {
    plays: 'Wiedergaben',
    minutes: 'Minuten',
    listened: 'Gehört',
    tracks: 'Titel',
    artists: 'Künstler',
    finished: 'Ganz gehört',
    aDay: 'Pro Tag',
    peakHour: 'Top-Stunde',
    streak: 'Serie',
    days: (count) => `${format.number(count)} ${oneOrMany(count, 'Tag', 'Tage')}`,
  },

  chart: {
    /** `Donnerstag, 24. September`. */
    day: (date) =>
      `${weekdays[(date.getDay() + 6) % 7]}, ${date.getDate()}. ${months[date.getMonth()]}`,
    month: (date) => `${months[date.getMonth()]} ${date.getFullYear()}`,
    /** `14. März`. */
    date: (date) => `${date.getDate()}. ${months[date.getMonth()]}`,
    monthName: (date) => months[date.getMonth()]!,
  },

  screen: {
    emptyTitle: 'Noch nichts gehört.',
    emptyBody:
      'Ein Titel zählt, sobald du dreißig Sekunden davon gehört hast – bei allem unter einer Minute die Hälfte.',
    recap: 'Rückblick',
    openRecap: 'Deinen Rückblick öffnen',
    changeFigure: (change) => `${arrow(change)} ${Math.abs(change)}${NNBSP}%`,
    against: (comparison, before) => (before ? `${comparison} · ${before}` : comparison),
    nothingYet: 'In diesem Zeitraum noch nichts',
    time: 'Zeit',
    plays: 'Wiedergaben',
    playsCount: (count) => `${format.number(count)} ${oneOrMany(count, 'Wiedergabe', 'Wiedergaben')}`,
    was: (before) => `vorher ${before}`,
    lists: { tracks: 'Titel', artists: 'Künstler', genres: 'Genres' },
    lookUpForGenres: 'Schlag Titel nach, um Genres zu sammeln.',
    nothingInPeriod: 'Nichts in diesem Zeitraum.',
  },

  report: {
    tracksHeading: 'Deine Top-Titel',
    tracksLead: (period, which) => `Was du ${saidAs(period, which)} am liebsten gehört hast`,
    artistsHeading: 'Deine Top-Künstler',
    artistsLead: (period, which) => `Mit wem du ${saidAs(period, which)} Zeit verbracht hast`,
    genresHeading: 'Dein Sound',
    genresLead: (period, which) => `Was ${saidAs(period, which)} den Ton angab`,
    clockHeading: 'Deine Hörzeiten',
    clockLead: (hour) => `Am meisten hast du gegen ${hour} Uhr gehört`,
    numbersHeading: 'In Zahlen',
    tapesHeading: 'Deine Tapes',
    tapesLead: 'Was du außer Musik gehört hast',
    tapeLead: 'Außer Musik am meisten gehört',
    streakDays: (count) => oneOrMany(count, '1 Tag', `${format.number(count)} Tage`),
    firstHeading: {
      day: 'Dein Tag begann mit',
      week: 'Deine Woche begann mit',
      month: 'Dein Monat begann mit',
      year: 'Dein Jahr begann mit',
      all: 'Alles begann mit',
    },
    obsessionHeading: 'Deine Obsession',
    newFacesHeading: 'Neue Gesichter',
    albumHeading: {
      day: 'Dein Album des Tages',
      week: 'Dein Album der Woche',
      month: 'Dein Album des Monats',
      year: 'Dein Album des Jahres',
      all: 'Dein Album aller Zeiten',
    },
    monthsHeading: 'Monat für Monat',
    listenerHeading: 'Dein Hörtyp',
  },

  cards: {
    listenedFor: 'Deine Hörzeit',
    change: (change, comparison) => `${arrow(change)} ${Math.abs(change)}${NNBSP}% ${comparison}`,
    numberOne: 'NUMMER EINS',
    plays: (count) => oneOrMany(count, '1 Wiedergabe', `${format.number(count)} Wiedergaben`),
    minutesWord: (count) => oneOrMany(count, 'Minute', 'Minuten'),
    minutesShort: (count) => `${count} Min.`,
    minutes: (count) => oneOrMany(count, '1 Minute', `${count} Minuten`),
    perDay: (amount) => `Im Schnitt ${amount} am Tag`,
    total: (amount) => `Insgesamt ${amount}`,
    mostPlayed: 'Meistgehört',
    mostPlayedArtist: 'Meistgehörter Künstler',
    tapesCount: (heard, finished) => `${oneOrMany(heard, '1 Tape', `${heard} Tapes`)}${finished > 0 ? ` · ${finished} beendet` : ''}`,
    tapeFinished: 'beendet',
    episodes: (count) => oneOrMany(count, '1 Folge', `${count} Folgen`),
    progressIn: (share) => `${share} gehört`,
    andMore: (names) => `und ${names}`,
    photos: (count, names, licences) => `${count === 1 ? 'Foto' : 'Fotos'}: ${names ? `${names} · ` : ''}${licences}`,
    endedWith: (title, date) => `…und endete am ${date} mit ${title}`,
    obsessionLine: (date, count) => `Am ${date} hast du ihn ${count}-mal gehört.`,
    obsessionOneDay: 'An einem Tag.',
    newFacesWord: () => 'Künstler zum ersten Mal gehört',
    stuck: 'Hängen geblieben',
    biggestMonth: (month, amount) => `Dein stärkster Monat: ${month}, ${amount}`,
    mostIn: (month) => `Am meisten gehört im ${month}`,
    listeners: {
      night: { name: 'Nachteule', line: 'Deine Musik kommt nach Einbruch der Dunkelheit.' },
      early: { name: 'Frühaufsteher', line: 'Dein Tag beginnt mit einem Song.' },
      devoted: { name: 'Treuer Fan', line: 'Ein Name hat dein Herz.' },
      repeat: { name: 'Auf Repeat', line: 'Packt dich ein Song, spielst du ihn gleich noch mal.' },
      explorer: { name: 'Entdecker', line: 'Immer auf der Suche nach Neuem.' },
      restless: { name: 'Rastlos', line: 'Weiter, weiter, weiter: Du weißt, was du willst.' },
      whole: { name: 'Bis zum Schluss', line: 'Du lässt jeden Song zu Ende laufen.' },
      allRounder: { name: 'Das Mixtape', line: 'Keine feste Gewohnheit: von allem etwas.' },
    },
    listenerChips: {
      night: (share) => `${share} nachts`,
      morning: (share) => `${share} morgens`,
      top: (share) => `${share} ein Künstler`,
      replay: (share) => `${share} Wiederholungen`,
      fresh: (share) => `${share} neue Künstler`,
      finished: (share) => `${share} zu Ende gehört`,
    },
  },

  customize: {
    title: 'Rückblick bearbeiten',
    content: 'Inhalt',
    rank: 'Sortiert nach',
    rankTime: 'Zeit',
    rankPlays: 'Wiedergaben',
    rows: 'Listen zeigen',
    five: 'Top 5',
    ten: 'Top 10',
    time: 'Zeit in',
    minutes: 'Minuten',
    hours: 'Stunden',
    plays: 'Wiedergaben in den Zeilen',
    playsNote: 'Wie oft, unter der Zeit.',
    totals: 'Gesamtzeit unter den Listen',
    totalsNote: 'Die gesamte Hörzeit, unter den Listen und den Stunden.',
    compare: 'Mit vorher vergleichen',
    compareNote: 'Die erste Karte zeigt, wie sich die Hörzeit zum vorigen Zeitraum verändert hat.',
    daily: 'Durchschnitt pro Tag',
    dailyNote: 'Unter den Stunden: wie lange ein Tag im Schnitt war.',
    minutesOnRows: 'Zeit in den Zeilen',
    minutesNote: 'Wie lange jedes gehört wurde.',
    look: 'Aussehen',
    wall: 'Cover-Wand',
    wallOff: 'Aus',
    wallFaint: 'Schwach',
    wallNormal: 'Mittel',
    wallStrong: 'Stark',
    colours: 'Farben',
    coloursCover: 'Cover',
    coloursPalette: 'Palette',
    coloursTheme: 'Design',
    backdrop: 'Hintergrund',
    backdropGradient: 'Verlauf',
    backdropBlurred: 'Unscharfes Cover',
    backdropStripes: 'Streifen',
    backdropGrooves: 'Rillen',
    backdropWave: 'Klangwelle',
    backdropShapes: 'Formen',
    backdropDots: 'Raster',
    backdropNote: 'Die erste Karte, die Songs, die Zahlen und die letzte Karte behalten ihren eigenen.',
    size: 'Größe',
    sizeStory: 'Story 9:16',
    sizePost: 'Beitrag 4:5',
    sizeSquare: 'Quadrat',
    tapes: 'Tapes und Podcasts',
    tapesCards: 'Eigene Karten am Ende',
    tapesNote: 'Nie mit der Musik gezählt, wie auch immer dies steht: ein langes Hörbuch stünde sonst über den Songs.',
    reset: 'Auf Standard zurücksetzen',
    resetAsk: 'Rückblick auf Standard zurücksetzen?',
    resetNote: 'Jede Auswahl kehrt zum Anfang zurück, jede Überschrift zu ihrer eigenen. Ausgeblendetes bleibt ausgeblendet.',
    resetYes: 'Zurücksetzen',
    photos: 'Künstlerfotos',
    photosNote: 'Fotos tragen ihre Quellenangabe unten auf der Karte, wie ihre Lizenzen es verlangen. Aus: ein Künstler wird mit dem Cover seines meistgespielten Songs gezeigt.',
    words: 'Texte',
    headings: 'Überschriften',
    headingHint: 'Leer gelassen behält die Karte ihre eigene.',
    name: 'JUKEBOX und Logo',
    date: 'Zeitraum',
    home: 'Webadresse',
    hidden: 'Ausgeblendet',
    hiddenNote: 'Erscheint nicht in den Listen und auf der letzten Karte. Die Summen zählen sie trotzdem: Sie wurden gehört.',
    findToHide: 'Song oder Künstler zum Ausblenden suchen',
    anArtist: 'Künstler',
    hide: 'Ausblenden',
    show: 'Zeigen',
    nothingHidden: 'Nichts ausgeblendet.',
    cards: 'Karten',
    cardsNote: 'Jede erscheint nur, wo es genug zu sagen gibt: Monat für Monat für ein Jahr oder alles, neue Gesichter, wo es schon früher Gehörtes gibt.',
    cardFirst: 'Der erste Song',
    cardObsession: 'Deine Obsession',
    cardNewFaces: 'Neue Gesichter',
    cardAlbum: 'Album des Zeitraums',
    cardMonths: 'Monat für Monat',
    cardListener: 'Hörtyp',
  },

  yearRecap: {
    ready: (year) => `Dein Rückblick ${year} ist fertig`,
    see: 'Ansehen',
  },
  viewer: {
    share: 'Teilen',
    saved: 'In deiner Galerie gespeichert.',
    cannotSave: 'Installiere die aktualisierte Android-Version, um Bilder zu speichern.',
    cannotShare: 'Installiere die aktualisierte Android-Version, um Bilder zu teilen.',
    whole: 'Im Vollbild zeigen',
    customize: 'Anpassen',
    which: (at, of) => `Karte ${at} von ${of}`,
    failed: 'Das hat nicht geklappt. Bitte versuch es erneut.',
  },
};
