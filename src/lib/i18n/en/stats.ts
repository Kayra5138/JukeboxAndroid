import { format } from './format.ts';
import { oneOrMany } from '../write.ts';
import type { PeriodId, Which } from '../../stats/period.ts';

/*
  The periods are said three ways and each is its own line, because the next
  language inflects them differently in each place: `this week` as the end of
  a sentence, `vs last week` beside a percentage, `This week` as a title.
*/

/** What the period is called in the second person, on the cards themselves. */
function saidAs(period: PeriodId, which: Which): string {
  if (period === 'all') return 'so far';
  if (which === 'last') return { day: 'yesterday', week: 'last week', month: 'last month', year: 'last year' }[period];
  if (which === 'rolling') {
    return { day: 'the last 24 hours', week: 'the last 7 days', month: 'the last 30 days', year: 'the last 12 months' }[period];
  }
  return { day: 'today', week: 'this week', month: 'this month', year: 'this year' }[period];
}

const arrow = (change: number) => (change >= 0 ? '↑' : '↓');

/** Monday first. */
const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const months = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** The stats tab, its charts, and the recap cards. */
export const stats = {

  period: {
    labels: { day: 'Day', week: 'Week', month: 'Month', year: 'Year', all: 'All' },
    /**
     * The three readings of each period, as they are chosen between and, for
     * a day and a week, as the title over the figures. See `Which`.
     */
    which: {
      day: { last: 'Yesterday', this: 'Today', rolling: 'Last 24 hours' },
      week: { last: 'Last week', this: 'This week', rolling: 'Last 7 days' },
      month: { last: 'Last month', this: 'This month', rolling: 'Last 30 days' },
      year: { last: 'Last year', this: 'This year', rolling: 'Last 12 months' },
    },
    allTime: 'All time',
    /** A month as a title: `Sep 2026`. */
    monthOf: (date: Date) => `${format.monthsShort[date.getMonth()]} ${date.getFullYear()}`,
    /** What a total is being compared against. Nothing for all time, which has nothing before it. */
    versus: (period: PeriodId, which: Which): string => {
      if (period === 'all') return '';
      if (which === 'last') {
        return { day: 'vs the day before', week: 'vs the week before', month: 'vs the month before', year: 'vs the year before' }[period];
      }
      if (which === 'rolling') {
        return {
          day: 'vs the 24 hours before',
          week: 'vs the 7 days before',
          month: 'vs the 30 days before',
          year: 'vs the 12 months before',
        }[period];
      }
      return { day: 'vs yesterday', week: 'vs last week', month: 'vs last month', year: 'vs last year' }[period];
    },
  },

  /** `4h 12m`, `38m`, `45s`. */
  duration: {
    seconds: (seconds: number) => `${seconds}s`,
    minutes: (minutes: number) => `${minutes}m`,
    hours: (hours: number) => `${hours}h`,
    hoursMinutes: (hours: number, minutes: number) => `${hours}h ${minutes}m`,
  },

  /** The figures, named the same on the screen and on the card of them. */
  figures: {
    plays: 'Plays',
    minutes: 'Minutes',
    listened: 'Listened',
    tracks: 'Tracks',
    artists: 'Artists',
    finished: 'Finished',
    aDay: 'A day',
    peakHour: 'Peak hour',
    streak: 'Streak',
    days: (count: number) => `${count} ${oneOrMany(count, 'day', 'days')}`,
  },

  chart: {
    /** A column that is a day, said in full: `Thursday 24 September`. */
    day: (date: Date) =>
      `${weekdays[(date.getDay() + 6) % 7]} ${date.getDate()} ${months[date.getMonth()]}`,
    /** A column that is a month: `September 2026`. */
    month: (date: Date) => `${months[date.getMonth()]} ${date.getFullYear()}`,
    /** A day as running text says it, without its weekday: `14 March`. */
    date: (date: Date) => `${date.getDate()} ${months[date.getMonth()]}`,
    /** A month alone in running text: `July`. */
    monthName: (date: Date) => months[date.getMonth()]!,
  },

  screen: {
    emptyTitle: 'Nothing listened to yet.',
    emptyBody:
      'A track counts once you have heard thirty seconds of it, or half of it for anything under a minute.',
    recap: 'Recap',
    openRecap: 'Open your recap',
    /** `↑ 12%`, the half of the comparison that is coloured. */
    changeFigure: (change: number) => `${arrow(change)} ${Math.abs(change)}%`,
    /** The half that is not: [comparison] is `period.versus`, [before] the earlier figure. */
    against: (comparison: string, before: string | null) =>
      before ? `${comparison} · ${before}` : comparison,
    nothingYet: 'Nothing yet in this period',
    time: 'Time',
    plays: 'Plays',
    playsCount: (count: number) => `${count} ${oneOrMany(count, 'play', 'plays')}`,
    was: (before: string) => `was ${before}`,
    /** The headings of the three lists of what was played most. */
    lists: { tracks: 'Tracks', artists: 'Artists', genres: 'Genres' },
    lookUpForGenres: 'Look tracks up to collect genres.',
    nothingInPeriod: 'Nothing in this period.',
  },

  /** What the recap's cards are headed with; see `stats/report.ts`. */
  report: {
    tracksHeading: 'Your top tracks',
    tracksLead: (period: PeriodId, which: Which) =>
      `What you reached for ${which === 'rolling' && period !== 'all' ? 'in ' : ''}${saidAs(period, which)}`,
    artistsHeading: 'Your top artists',
    artistsLead: (period: PeriodId, which: Which) => `Who you spent ${saidAs(period, which)} with`,
    genresHeading: 'Your sound',
    genresLead: (period: PeriodId, which: Which) => `The shape of ${saidAs(period, which)}`,
    clockHeading: 'Your hours',
    clockLead: (hour: string) => `You listened most around ${hour}`,
    numbersHeading: 'By the numbers',
    tapesHeading: 'Your tapes',
    tapesLead: 'What you listened to besides music',
    tapeLead: 'Listened to most besides music',
    streakDays: (count: number) => oneOrMany(count, '1 day', `${count} days`),
    /** How the period began: one for each period, as each is named. */
    firstHeading: {
      day: 'Your day began with',
      week: 'Your week began with',
      month: 'Your month began with',
      year: 'Your year began with',
      all: 'It all began with',
    },
    obsessionHeading: 'Your obsession',
    newFacesHeading: 'New faces',
    albumHeading: {
      day: 'Your album of the day',
      week: 'Your album of the week',
      month: 'Your album of the month',
      year: 'Your album of the year',
      all: 'Your album of all time',
    },
    monthsHeading: 'Month by month',
    listenerHeading: 'Your listening type',
  },

  /** What is drawn on the cards themselves. */
  cards: {
    listenedFor: 'You listened for',
    /** `↑ 12% vs yesterday`; [comparison] is `period.versus`. */
    change: (change: number, comparison: string) =>
      `${arrow(change)} ${Math.abs(change)}% ${comparison}`,
    numberOne: 'NUMBER ONE',
    plays: (count: number) => oneOrMany(count, '1 play', `${count} plays`),
    /** The word under the number of minutes, the number itself drawn apart and larger. */
    minutesWord: (count: number) => oneOrMany(count, 'minute', 'minutes'),
    /** Minutes, short, beside a row of a chart. */
    minutesShort: (count: number) => `${count} min`,
    minutes: (count: number) => oneOrMany(count, '1 minute', `${count} minutes`),
    /** Under the hours' dial: how long a day comes to, in the recap's time (`amount` already written out). */
    perDay: (amount: string) => `${amount} a day on average`,
    /** Under a chart or the hours, where asked for: the time in all (`amount` written out). */
    total: (amount: string) => `${amount} in all`,
    mostPlayed: 'Most played',
    mostPlayedArtist: 'Most played artist',
    tapesCount: (heard: number, finished: number) =>
      `${oneOrMany(heard, '1 tape', `${heard} tapes`)}${finished > 0 ? ` · ${finished} finished` : ''}`,
    tapeFinished: 'finished',
    episodes: (count: number) => oneOrMany(count, '1 episode', `${count} episodes`),
    progressIn: (share: string) => `${share} in`,
    andMore: (names: string) => `and ${names}`,
    /**
     * The credit for a card's photographs, said once: the photographers and the
     * licences, which are theirs and go in as they are; only the word in front
     * is ours. [names] is null where Commons names nobody.
     */
    photos: (count: number, names: string | null, licences: string) =>
      `${count === 1 ? 'Photo' : 'Photos'}: ${names ? `${names} · ` : ''}${licences}`,
    /** Under the first song: the last, and the day it was played ([date] is `chart.date`). */
    endedWith: (title: string, date: string) => `…and ended with ${title}, ${date}`,
    /** Under the song played most in one day ([date] is `chart.date`). */
    obsessionLine: (date: string, count: number) => `On ${date} you played it ${count} times.`,
    /** The second sentence, on a line of its own under the first (3 Dec, Kayra: broken anywhere, it read badly). */
    obsessionOneDay: 'In one day.',
    /** Under the number of artists heard for the first time, drawn apart and larger. */
    newFacesWord: (count: number) => oneOrMany(count, 'artist you heard for the first time', 'artists you heard for the first time'),
    /** Over the new artist listened to longest. */
    stuck: 'The one who stuck',
    /** Under the months ([month] is `chart.monthName`, [amount] the time written out). */
    biggestMonth: (month: string, amount: string) => `Your biggest month: ${month}, ${amount}`,
    /** Over that month's song. */
    mostIn: (month: string) => `Most played in ${month}`,
    /** The kinds of listener, each its name and a line on why (`recapMore.ts`). */
    listeners: {
      night: { name: 'Night owl', line: 'Your music comes out after dark.' },
      early: { name: 'Early bird', line: 'Your day starts with a song.' },
      devoted: { name: 'The devotee', line: 'One artist has your heart.' },
      repeat: { name: 'On repeat', line: 'When a song gets you, you play it again.' },
      explorer: { name: 'The explorer', line: 'Always after someone new.' },
      restless: { name: 'Restless', line: 'Next, next, next: you know what you want.' },
      whole: { name: 'Start to finish', line: 'You let every song play to its end.' },
      allRounder: { name: 'The Mixtape', line: 'No one habit: a little of everything.' },
    },
    /** The measures on the listening type's chips, [share] a percentage written out. */
    listenerChips: {
      night: (share: string) => `${share} at night`,
      morning: (share: string) => `${share} in the morning`,
      top: (share: string) => `${share} on one artist`,
      replay: (share: string) => `${share} replays`,
      fresh: (share: string) => `${share} new artists`,
      finished: (share: string) => `${share} finished`,
    },
  },

  /** The recap's own page of choices, under the pencil (`RecapSettings`). */
  customize: {
    title: 'Edit recap',
    content: 'Content',
    rank: 'Ranked by',
    rankTime: 'Time',
    rankPlays: 'Plays',
    rows: 'Charts list',
    five: 'Top 5',
    ten: 'Top 10',
    time: 'Time in',
    minutes: 'Minutes',
    hours: 'Hours',
    plays: 'Plays on the rows',
    playsNote: 'How many times, under the time.',
    totals: 'Total under the charts',
    totalsNote: 'The time listened in all, under the charts and the hours.',
    compare: 'Compared with before',
    compareNote: 'The first card says how the time listened compares with the period before.',
    daily: 'A day on average',
    dailyNote: 'Under the hours: how long a day came to.',
    minutesOnRows: 'Time on the rows',
    minutesNote: 'How long each was listened to.',
    look: 'Look',
    wall: 'Wall of covers',
    wallOff: 'Off',
    wallFaint: 'Faint',
    wallNormal: 'Medium',
    wallStrong: 'Strong',
    colours: 'Colours',
    coloursCover: 'Covers',
    coloursPalette: 'Palette',
    coloursTheme: 'Theme',
    backdrop: 'Background',
    backdropGradient: 'Gradient',
    backdropBlurred: 'Blurred cover',
    backdropStripes: 'Stripes',
    backdropGrooves: 'Grooves',
    backdropWave: 'Sound wave',
    backdropShapes: 'Shapes',
    backdropDots: 'Halftone',
    backdropNote: 'The first card, the songs, the figures and the last card keep their own.',
    size: 'Size',
    sizeStory: 'Story 9:16',
    sizePost: 'Post 4:5',
    sizeSquare: 'Square',
    tapes: 'Tapes and podcasts',
    tapesCards: 'Cards of their own at the end',
    tapesNote: 'Never counted with the music, whichever way this is: a long book would stand at the top of the songs.',
    reset: 'Reset to defaults',
    resetAsk: 'Put the recap back as it comes?',
    resetNote: 'Every choice goes back to how the recap comes, and every heading to its own. What is hidden stays hidden.',
    resetYes: 'Reset',
    photos: 'Artist photos',
    photosNote: 'Photos carry their credit at the foot of the card, as their licences ask. Off, an artist is shown by the cover of their most played song.',
    words: 'Words',
    headings: 'Headings',
    headingHint: 'Left empty, the card keeps its own.',
    name: 'JUKEBOX and its mark',
    date: 'Period',
    home: 'Web address',
    hidden: 'Hidden',
    hiddenNote: 'Kept off the charts and the last card. The totals still count them: they were listened to.',
    findToHide: 'Find a song or an artist to hide',
    anArtist: 'Artist',
    hide: 'Hide',
    show: 'Show',
    nothingHidden: 'Nothing is hidden.',
    cards: 'Cards',
    cardsNote: 'Each is shown only where there is enough to say: month by month for a year or all time, new faces where there is listening from before.',
    cardFirst: 'The first song',
    cardObsession: 'Your obsession',
    cardNewFaces: 'New faces',
    cardAlbum: 'Album of the period',
    cardMonths: 'Month by month',
    cardListener: 'Listening type',
  },

  /** The year's recap, offered once a year at the foot of the screen (`YearRecapOffer`). */
  yearRecap: {
    ready: (year: number) => `Your ${year} recap is ready`,
    see: 'See it',
  },
  viewer: {
    share: 'Share',
    saved: 'Saved to your gallery.',
    cannotSave: 'Install the updated Android build to save pictures.',
    cannotShare: 'Install the updated Android build to share pictures.',
    whole: 'Show full screen',
    customize: 'Customize',
    /** Which card is showing, said aloud for the dots that count them. */
    which: (at: number, of: number) => `Card ${at} of ${of}`,
    failed: 'That did not work. Please try again.',
  },
};
