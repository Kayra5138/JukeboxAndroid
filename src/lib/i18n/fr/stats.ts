import { format } from './format.ts';
import { one } from './grammar.ts';
import type { Strings } from '../en/index.ts';
import type { PeriodId, Which } from '../../stats/period.ts';
import { pad2 } from '../write.ts';

/*
  French can say every period as an adverb at the end of a sentence —
  « cette semaine », « hier », « ces 7 derniers jours », « jusqu’ici » — so the
  recap's leads are each one sentence ending in `saidAs`. The comparisons
  beside a percentage are their own lines, since « last week » is « la semaine
  dernière » there but « the week before » is « la semaine d’avant ».
*/
function saidAs(period: PeriodId, which: Which): string {
  if (period === 'all') return 'jusqu’ici';
  if (which === 'last') {
    return { day: 'hier', week: 'la semaine dernière', month: 'le mois dernier', year: 'l’an dernier' }[period];
  }
  if (which === 'rolling') {
    return {
      day: 'ces 24 dernières heures',
      week: 'ces 7 derniers jours',
      month: 'ces 30 derniers jours',
      year: 'ces 12 derniers mois',
    }[period];
  }
  return { day: 'aujourd’hui', week: 'cette semaine', month: 'ce mois-ci', year: 'cette année' }[period];
}

const arrow = (change: number) => (change >= 0 ? '↑' : '↓');

/** Lower-case in running French; `capital` raises the first letter where a line starts with one. */
const weekdays = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const months = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export const stats: Strings['stats'] = {

  period: {
    labels: { day: 'Jour', week: 'Semaine', month: 'Mois', year: 'Année', all: 'Tout' },
    which: {
      day: { last: 'Hier', this: 'Aujourd’hui', rolling: '24 dernières heures' },
      week: { last: 'Semaine dernière', this: 'Cette semaine', rolling: '7 derniers jours' },
      month: { last: 'Mois dernier', this: 'Ce mois-ci', rolling: '30 derniers jours' },
      year: { last: 'Année dernière', this: 'Cette année', rolling: '12 derniers mois' },
    },
    allTime: 'Depuis le début',
    monthOf: (date) => `${format.monthsShort[date.getMonth()]} ${date.getFullYear()}`,
    versus: (period, which) => {
      if (period === 'all') return '';
      if (which === 'last') {
        return {
          day: 'vs la veille',
          week: 'vs la semaine d’avant',
          month: 'vs le mois d’avant',
          year: 'vs l’année d’avant',
        }[period];
      }
      if (which === 'rolling') {
        return {
          day: 'vs les 24 heures d’avant',
          week: 'vs les 7 jours d’avant',
          month: 'vs les 30 jours d’avant',
          year: 'vs les 12 mois d’avant',
        }[period];
      }
      return { day: 'vs hier', week: 'vs la semaine dernière', month: 'vs le mois dernier', year: 'vs l’an dernier' }[period];
    },
  },

  /*
    The way French writes a running time, as on a film's listing: `4 h 12`,
    `38 min`, `45 s`, the spaces narrow and unbreakable so they stay compact.
  */
  duration: {
    seconds: (seconds) => `${seconds} s`,
    minutes: (minutes) => `${minutes} min`,
    hours: (hours) => `${hours} h`,
    hoursMinutes: (hours, minutes) => `${hours} h ${pad2(minutes)}`,
  },

  figures: {
    plays: 'Écoutes',
    minutes: 'Minutes',
    listened: 'Écouté',
    tracks: 'Titres',
    artists: 'Artistes',
    finished: 'Jusqu’au bout',
    aDay: 'Par jour',
    peakHour: 'Heure de pointe',
    streak: 'Série',
    days: (count) => `${count} ${one(count, 'jour', 'jours')}`,
  },

  chart: {
    day: (date) =>
      `${capital(weekdays[(date.getDay() + 6) % 7]!)} ${date.getDate() === 1 ? '1er' : date.getDate()} ${months[date.getMonth()]}`,
    month: (date) => `${capital(months[date.getMonth()]!)} ${date.getFullYear()}`,
    /** `14 mars`, `1er octobre`. */
    date: (date) => `${date.getDate() === 1 ? '1er' : date.getDate()} ${months[date.getMonth()]}`,
    monthName: (date) => months[date.getMonth()]!,
  },

  screen: {
    emptyTitle: 'Rien d’écouté pour l’instant.',
    emptyBody:
      'Un titre compte dès que tu en as écouté trente secondes, ou la moitié s’il dure moins d’une minute.',
    recap: 'Bilan',
    openRecap: 'Ouvrir ton bilan',
    changeFigure: (change) => `${arrow(change)} ${Math.abs(change)} %`,
    against: (comparison, before) => (before ? `${comparison} · ${before}` : comparison),
    nothingYet: 'Rien encore sur cette période',
    time: 'Durée',
    plays: 'Écoutes',
    playsCount: (count) => `${count} ${one(count, 'écoute', 'écoutes')}`,
    was: (before) => `avant : ${before}`,
    lists: { tracks: 'Titres', artists: 'Artistes', genres: 'Genres' },
    lookUpForGenres: 'Recherche les infos de tes titres pour collecter des genres.',
    nothingInPeriod: 'Rien sur cette période.',
  },

  report: {
    tracksHeading: 'Tes titres phares',
    tracksLead: (period, which) => `Ce que tu as le plus écouté ${saidAs(period, which)}`,
    artistsHeading: 'Tes artistes phares',
    artistsLead: (period, which) => `Ils t’ont tenu compagnie ${saidAs(period, which)}`,
    genresHeading: 'Ton son',
    genresLead: (period, which) => `Ta couleur musicale ${saidAs(period, which)}`,
    clockHeading: 'Tes heures',
    clockLead: (hour) => `Tu as le plus écouté vers ${hour}`,
    numbersHeading: 'En chiffres',
    tapesHeading: 'Tes cassettes',
    tapesLead: 'Ce que tu as écouté en plus de la musique',
    tapeLead: 'Le plus écouté en dehors de la musique',
    streakDays: (count) => `${count} ${one(count, 'jour', 'jours')}`,
    firstHeading: {
      day: 'Ta journée a commencé avec',
      week: 'Ta semaine a commencé avec',
      month: 'Ton mois a commencé avec',
      year: 'Ton année a commencé avec',
      all: 'Tout a commencé avec',
    },
    obsessionHeading: 'Ton obsession',
    newFacesHeading: 'Nouvelles têtes',
    albumHeading: {
      day: 'Ton album du jour',
      week: 'Ton album de la semaine',
      month: 'Ton album du mois',
      year: 'Ton album de l’année',
      all: 'Ton album de toujours',
    },
    monthsHeading: 'Mois par mois',
    listenerHeading: 'Ton profil d’écoute',
  },

  cards: {
    listenedFor: 'Tu as écouté pendant',
    change: (change, comparison) => `${arrow(change)} ${Math.abs(change)} % ${comparison}`,
    numberOne: 'NUMÉRO UN',
    plays: (count) => `${count} ${one(count, 'écoute', 'écoutes')}`,
    minutesWord: (count) => one(count, 'minute', 'minutes'),
    minutesShort: (count) => `${count} min`,
    minutes: (count) => `${count} ${one(count, 'minute', 'minutes')}`,
    perDay: (amount) => `En moyenne, ${amount} par jour`,
    total: (amount) => `${amount} au total`,
    mostPlayed: 'Le plus écouté',
    mostPlayedArtist: 'Artiste le plus écouté',
    tapesCount: (heard, finished) => `${heard} ${one(heard, 'cassette', 'cassettes')}${finished > 0 ? ` · ${finished} ${one(finished, 'terminée', 'terminées')}` : ''}`,
    tapeFinished: 'terminée',
    episodes: (count) => `${count} ${one(count, 'épisode', 'épisodes')}`,
    progressIn: (share) => `${share} écouté`,
    andMore: (names) => `et ${names}`,
    photos: (count, names, licences) => `${count === 1 ? 'Photo' : 'Photos'} : ${names ? `${names} · ` : ''}${licences}`,
    endedWith: (title, date) => `…et pour finir : ${title}, le ${date}`,
    obsessionLine: (date, count) => `Le ${date}, tu l’as écouté ${count} fois.`,
    obsessionOneDay: 'En une seule journée.',
    newFacesWord: (count) => one(count, 'artiste écouté pour la première fois', 'artistes écoutés pour la première fois'),
    stuck: 'Le coup de cœur',
    biggestMonth: (month, amount) => `Ton mois le plus intense : ${month}, ${amount}`,
    mostIn: (month) => `Le plus écouté en ${month}`,
    listeners: {
      night: { name: 'Oiseau de nuit', line: 'Ta musique sort à la nuit tombée.' },
      early: { name: 'Lève-tôt', line: 'Ta journée commence en chanson.' },
      devoted: { name: 'Fan fidèle', line: 'Un artiste a ton cœur.' },
      repeat: { name: 'En boucle', line: 'Quand un morceau te plaît, tu le remets.' },
      explorer: { name: 'Explorateur', line: 'Toujours en quête de nouveaux noms.' },
      restless: { name: 'Zappeur', line: 'Suivant, suivant, suivant : tu sais ce que tu veux.' },
      whole: { name: 'Jusqu’au bout', line: 'Tu laisses chaque morceau aller jusqu’au bout.' },
      allRounder: { name: 'La mixtape', line: 'Pas une seule habitude : un peu de tout.' },
    },
    listenerChips: {
      night: (share) => `${share} la nuit`,
      morning: (share) => `${share} le matin`,
      top: (share) => `${share} un seul artiste`,
      replay: (share) => `${share} de réécoutes`,
      fresh: (share) => `${share} nouveaux artistes`,
      finished: (share) => `${share} jusqu’au bout`,
    },
  },

  customize: {
    title: 'Modifier le récap',
    content: 'Contenu',
    rank: 'Classé par',
    rankTime: 'Durée',
    rankPlays: 'Écoutes',
    rows: 'Les listes montrent',
    five: 'Top 5',
    ten: 'Top 10',
    time: 'Durée en',
    minutes: 'Minutes',
    hours: 'Heures',
    plays: 'Écoutes sur les lignes',
    playsNote: 'Combien de fois, sous la durée.',
    totals: 'Total sous les classements',
    totalsNote: 'Le temps d’écoute total, sous les classements et les heures.',
    compare: 'Comparer à avant',
    compareNote: 'La première carte indique l’évolution du temps d’écoute par rapport à la période précédente.',
    daily: 'Moyenne par jour',
    dailyNote: 'Sous les heures : combien de temps par jour en moyenne.',
    minutesOnRows: 'Durée sur les lignes',
    minutesNote: 'Combien de temps chacun a été écouté.',
    look: 'Apparence',
    wall: 'Mur de pochettes',
    wallOff: 'Désactivé',
    wallFaint: 'Léger',
    wallNormal: 'Moyen',
    wallStrong: 'Marqué',
    colours: 'Couleurs',
    coloursCover: 'Pochettes',
    coloursPalette: 'Palette',
    coloursTheme: 'Thème',
    backdrop: 'Fond',
    backdropGradient: 'Dégradé',
    backdropBlurred: 'Pochette floue',
    backdropStripes: 'Rayures',
    backdropGrooves: 'Sillons',
    backdropWave: 'Onde sonore',
    backdropShapes: 'Formes',
    backdropDots: 'Trame',
    backdropNote: 'La première carte, les titres, les chiffres et la dernière carte gardent le leur.',
    size: 'Format',
    sizeStory: 'Story 9:16',
    sizePost: 'Publication 4:5',
    sizeSquare: 'Carré',
    tapes: 'Cassettes et podcasts',
    tapesCards: 'Leurs propres cartes à la fin',
    tapesNote: 'Jamais comptés avec la musique, quel que soit ce réglage : un long livre passerait devant les titres.',
    reset: 'Rétablir les réglages par défaut',
    resetAsk: 'Rétablir le récap par défaut ?',
    resetNote: 'Chaque choix revient à son état d’origine, chaque titre au sien. Ce qui est masqué reste masqué.',
    resetYes: 'Rétablir',
    photos: 'Photos des artistes',
    photosNote: 'Les photos portent leur crédit en bas de la carte, comme leurs licences le demandent. Désactivé, un artiste est montré par la pochette de son titre le plus écouté.',
    words: 'Textes',
    headings: 'Titres',
    headingHint: 'Laissé vide, la carte garde le sien.',
    name: 'JUKEBOX et son logo',
    date: 'Période',
    home: 'Adresse web',
    hidden: 'Masqués',
    hiddenNote: 'Absents des classements et de la dernière carte. Les totaux les comptent quand même : ils ont été écoutés.',
    findToHide: 'Chercher un titre ou un artiste à masquer',
    anArtist: 'Artiste',
    hide: 'Masquer',
    show: 'Afficher',
    nothingHidden: 'Rien n’est masqué.',
    cards: 'Cartes',
    cardsNote: 'Chacune n’apparaît que s’il y a assez à dire : mois par mois pour une année ou depuis le début, nouvelles têtes s’il y a des écoutes d’avant.',
    cardFirst: 'Le premier morceau',
    cardObsession: 'Ton obsession',
    cardNewFaces: 'Nouvelles têtes',
    cardAlbum: 'L’album de la période',
    cardMonths: 'Mois par mois',
    cardListener: 'Profil d’écoute',
  },

  yearRecap: {
    ready: (year) => `Ton récap ${year} est prêt`,
    see: 'Voir',
  },
  viewer: {
    share: 'Partager',
    saved: 'Image enregistrée dans ta galerie.',
    cannotSave: 'Installe la version Android à jour pour enregistrer des images.',
    cannotShare: 'Installe la version Android à jour pour partager des images.',
    whole: 'Afficher en plein écran',
    customize: 'Personnaliser',
    which: (at, of) => `Carte ${at} sur ${of}`,
    failed: 'Ça n’a pas marché. Réessaie.',
  },
};
