import type { ListeningSummary, TopEntry } from '../db/history.ts';
import { heavier, type RankBy } from './artists.ts';
import type { TapeLine, TapesRecap } from './tapesRecap.ts';
import type { Ground } from './ground.ts';
import type { Listener, ListenerPicture, Measure, MoreCard, RecapMore, Song } from './recapMore.ts';
import { foldForMatch, plainTitle } from '../metadata/text.ts';
import { splitCredit } from '../metadata/credit.ts';
import { strings, type Strings } from '../i18n/languages.ts';
import {
  busiestHour,
  changeBetween,
  comparisonOf,
  formatDuration,
  formatHour,
  longestStreak,
  titleOf,
  type Listen,
  type Range,
  type PeriodId,
  type Which,
} from './period.ts';

/**
 * How many entries a chart of the period's best gets.
 *
 * Five, which is what every recap of this kind settles on. Enough that the
 * order says something, few enough that the card can be read rather than
 * studied — the whole list is already a scroll away on the screen behind this.
 */
export const RANKED = 5;

/** How many sounds the recap shows, whatever the charts are set to: the golden rectangle's squares (2 Dec, Kayra). */
export const GENRES_SHOWN = 10;

/**
 * A chart of tracks under the names they go by now (1 Dec, Kayra): a track
 * still in the library is called what the library calls it, so a title put
 * right after it was played is put right here as well. One no longer there is
 * called what it was when last played, less an "Artist - " in front of the
 * title, which downloads used to carry. [now] is the library's word on a track.
 */
export function namedNow(
  entries: TopEntry[],
  now: (id: string) => { title: string; artist: string | null } | null
): TopEntry[] {
  return entries.map((entry) => {
    const track = now(entry.key);
    if (track) return { ...entry, label: track.title, detail: track.artist ?? entry.detail ?? null };
    // Without what an upload said of itself, as a history from YouTube Music has it: `I Don't Know (Lyrics)` is `I Don't Know` (3 Dec, Kayra).
    return { ...entry, label: plainTitle(entry.label, entry.detail ?? null) };
  });
}

/**
 * How a recap's cards are drawn, as chosen on its page (`recapSettings.ts`):
 * the time listened in minutes or in hours and minutes, whether a chart's rows
 * say how many times, and how many rows a chart has.
 */
export type RecapLook = {
  time: 'minutes' | 'hours';
  plays: boolean;
  /** Whether a chart's rows say the time listened. */
  minutes: boolean;
  rows: number;
  /** How strong the wall of covers is behind the opening and the figures, nought for none. */
  wall: number;
  /** Whether the app's mark and name, the period, and the address are drawn. */
  name: boolean;
  date: boolean;
  home: boolean;
  /**
   * What a card is coloured by: the cover it is about, the card's own fixed
   * palette, or three stops worked out from the app's theme.
   */
  colours: 'cover' | 'palette' | readonly [string, string, string];
  /** The theme's accent, for the bright field of a card whose cover has no colour of its own to make it from (3 Dec, Kayra). */
  accent: string;
  /**
   * What is behind the writing on a card without a ground of its own: the
   * colours as a gradient, the cover's colours as a mesh, the period as
   * stripes, or the cover itself out of focus under them (`ground.ts`).
   */
  backdrop: Ground;
  /** The picture's shape (`RECAP_SIZES`). */
  size: RecapSize;
  /** Whether the charts and the hours have the time listened in all under them. */
  totals: boolean;
  /** Whether the opening card says how the period compares with the one before. */
  compare: boolean;
  /** Whether the hours' card says how long a day came to on average. */
  daily: boolean;
};

/**
 * The shapes a recap can be written out as (2 Dec, Kayra): a story, a post as
 * Instagram shows it largest, and a square. Only a story has a name laid over
 * its top and a box over its foot, so only a story keeps its ends clear.
 */
export const RECAP_SIZES = {
  story: { width: 1080, height: 1920 },
  post: { width: 1080, height: 1350 },
  square: { width: 1080, height: 1080 },
} as const;
export type RecapSize = keyof typeof RECAP_SIZES;

/** As the recap is drawn when nothing has been chosen. */
export const PLAIN_LOOK: RecapLook = {
  time: 'minutes',
  plays: false,
  minutes: true,
  rows: RANKED,
  wall: 0.18,
  name: true,
  date: true,
  home: true,
  colours: 'cover',
  accent: '#8E36D9',
  backdrop: 'gradient',
  size: 'story',
  totals: false,
  compare: false,
  daily: true,
};

/**
 * What is kept off a recap's charts and its last card (2 Dec, Kayra): songs
 * by id and artists by name, folded so a spelling does not let one back in,
 * an artist's songs with them. The totals still count them: they were
 * listened to.
 */
export type RecapHidden = { tracks: readonly string[]; artists: readonly string[] };

/**
 * Whether a song is kept off the recap, by its id or by an artist its credit
 * names: a song goes with its artist, so an artist kept off the recap is kept
 * off its songs as well.
 */
export function hidesSong(hidden: RecapHidden | undefined): (id: string, credit: string | null | undefined) => boolean {
  if (!hidden || (hidden.tracks.length === 0 && hidden.artists.length === 0)) return () => false;
  const ids = new Set(hidden.tracks);
  const names = new Set(hidden.artists.map(foldForMatch));
  return (id, credit) => ids.has(id) || splitCredit(credit).some((name) => names.has(foldForMatch(name)));
}

/** The charts without what is hidden. */
export function withoutHidden(entries: TopEntry[], of: 'tracks' | 'artists', hidden: RecapHidden | undefined): TopEntry[] {
  if (!hidden) return entries;
  if (of === 'tracks') {
    const hides = hidesSong(hidden);
    return entries.filter((entry) => !hides(entry.key, entry.detail));
  }
  const names = new Set(hidden.artists.map(foldForMatch));
  return names.size === 0 ? entries : entries.filter((entry) => !names.has(foldForMatch(entry.key)));
}

/** The cards whose heading can be written over, by what each is about. */
export const HEADED = ['first', 'tracks', 'obsession', 'artists', 'newFaces', 'album', 'genres', 'clock', 'months', 'numbers', 'listener'] as const;
export type Headed = (typeof HEADED)[number];

/**
 * Each card's own heading in [t], for what a heading written over it falls
 * back to. Two of them name the period, `Your year began with`, and are said
 * for [period]; the page of choices, which is for every period, says them for
 * a year.
 */
export function headingOf(card: Headed, t: Strings, period: PeriodId = 'year'): string {
  const said = t.stats.report;
  return {
    first: said.firstHeading[period],
    tracks: said.tracksHeading,
    obsession: said.obsessionHeading,
    artists: said.artistsHeading,
    newFaces: said.newFacesHeading,
    album: said.albumHeading[period],
    genres: said.genresHeading,
    clock: said.clockHeading,
    months: said.monthsHeading,
    numbers: said.numbersHeading,
    listener: said.listenerHeading,
  }[card];
}

/**
 * What a recap is made from, as the statistics screen read it: the period and
 * what it holds, without its charts, which the recap reads in its own order
 * and its own length (`recapSettings.ts`). [played] is more of the most played
 * than any chart, for the wall of covers to find enough albums among.
 */
export type RecapSource = Pick<ReportInput, 'period' | 'which' | 'at' | 'summary' | 'before' | 'listens' | 'days'> & {
  range: Range;
  played: TopEntry[];
};

/** Whole minutes in [seconds], as a recap counts them. */
export function minutesIn(seconds: number): number {
  return Math.round(seconds / 60);
}

/** Nothing worth calling a report, so the button has nothing to offer. */
const ENOUGH_PLAYS = 3;

export type RankedEntry = {
  key: string;
  label: string;
  detail: string | null;
  plays: number;
  seconds: number;
  /** Share of the leader, 0..1, for however the card chooses to draw it. */
  share: number;
  /** A track to take a cover from, where the row has one to borrow. */
  sample: string | null;
};

/**
 * One card of the report.
 *
 * Each says one thing. That is the whole convention these recaps are built on
 * and the reason they are read at all: a card carrying two ideas is a slide,
 * and nobody shares a slide.
 */
/**
 * The cover a card takes its colours from, where it has one.
 *
 * Named here rather than worked out while drawing, so the reader can see at a
 * glance which picture each card is dressed in: the charts wear their own
 * leader, and the two cards about the whole period wear the track that led it.
 */
export type ReportCard = { tint?: string | null } & (
  | {
      kind: 'opening';
      title: string;
      seconds: number;
      /** Per cent against the period before, where there was one. */
      change: number | null;
      /** What that is against, as the whole phrase: `vs yesterday`. */
      comparison: string;
      /** Covers to tile behind the number, most played first. */
      wall: string[];
    }
  | {
      kind: 'ranking';
      of: 'tracks' | 'artists' | 'genres';
      heading: string;
      lead: string;
      entries: RankedEntry[];
      /** The time listened in all in the period, for under the chart. */
      total: number;
    }
  | {
      kind: 'clock';
      heading: string;
      lead: string;
      /** Seconds listened in each of the twenty-four hours. */
      hours: number[];
      peak: number | null;
      /** How long a day of the period came to, on average; null where it has no days. */
      daily: number | null;
      /** The time listened in all in the period, for under the dial. */
      total: number;
    }
  | {
      kind: 'numbers';
      heading: string;
      items: { label: string; value: string }[];
      /** Covers to tile behind the figures, as on the opening card. */
      wall: string[];
    }
  | {
      kind: 'closing';
      title: string;
      seconds: number;
      track: string | null;
      artist: string | null;
      /** How long each of those was listened to. */
      trackSeconds: number;
      artistSeconds: number;
      /** The cover of the most played track. */
      sample: string | null;
      /**
       * And of the most played artist, where it is a different picture. The
       * same one twice is not a pair, so it collapses to one.
       */
      artistSample: string | null;
    }
  | {
      /** The period's first song, and its last (`RecapMore.first`). */
      kind: 'first';
      heading: string;
      song: Song;
      at: number;
      last: (Song & { at: number }) | null;
    }
  | {
      /** The song played the most times in one day, and that day (`RecapMore.obsession`). */
      kind: 'obsession';
      heading: string;
      song: Song;
      day: number;
      count: number;
    }
  | {
      /** How many artists were heard for the first time, and the one of them listened to longest (`RecapMore.newFaces`). */
      kind: 'newFaces';
      heading: string;
      count: number;
      stuck: { name: string; seconds: number; sample: string | null } | null;
    }
  | {
      /** The record listened to longest, and the next ones small (`RecapMore.album`). */
      kind: 'album';
      heading: string;
      name: string;
      artist: string | null;
      seconds: number;
      sample: string;
      rest: { key: string; name: string; sample: string }[];
    }
  | {
      /** Twelve months of time listened, the busiest one and its song (`RecapMore.months`). */
      kind: 'months';
      heading: string;
      months: { start: number; seconds: number }[];
      peak: number;
      song: Song | null;
      /** The month the period is still in, whose column is not the whole of it; the months after it are still to come. */
      going: number | null;
    }
  | {
      /** What kind of listener the period makes, and the measures that say so (`RecapMore.listener`). */
      kind: 'listener';
      heading: string;
      type: Listener;
      chips: { measure: Measure; share: number }[];
      /** What its picture shows of the period (`RecapMore.listener`). */
      pictures: ListenerPicture[];
      times: number | null;
    }
  | {
      /** The period's tapes as a list: the time, how many and how many finished, the three listened to longest. */
      kind: 'tapes';
      heading: string;
      lead: string;
      seconds: number;
      heard: number;
      finished: number;
      lines: TapeLine[];
    }
  | {
      /** The tape listened to longest, as itself: its picture large, the rest named under it. */
      kind: 'tape';
      heading: string;
      lead: string;
      seconds: number;
      line: TapeLine;
      rest: string[];
    }
);

export type ReportInput = {
  period: PeriodId;
  /** Which reading of it: see `Which`. Left out, the one being lived through. */
  which?: Which;
  at: number;
  summary: ListeningSummary;
  before: ListeningSummary | null;
  listens: Listen[];
  tracks: TopEntry[];
  artists: TopEntry[];
  genres: TopEntry[];
  /** Days the period has actually covered, for the daily average. */
  days: number;
  /**
   * What the charts are ranked by: the time listened, unless asked otherwise
   * (`RankBy`). The lists above are to have been fetched in the same order,
   * or the top of the chart may be missing from them.
   */
  rankBy?: RankBy;
  /** How the cards are drawn, which says how many each chart lists and how the headline time is written. */
  look?: RecapLook;
  /** Headings written over the cards' own, by card; one left out or empty is the card's own. */
  headings?: Partial<Record<Headed, string>>;
  /** Songs, by id, and artists, by name, left out of the charts and the last card (`RecapHidden`). */
  hidden?: RecapHidden;
  /** The period's tapes, for their cards at the end; none, or nothing heard, and there are none. */
  tapes?: TapesRecap | null;
  /** What the later cards say (`recapMoreOf`); left out, there are none of them. */
  more?: RecapMore | null;
  /** Those of the later cards turned off on the recap's page; one left out is on. */
  cardsOn?: Partial<Record<MoreCard, boolean>>;
  /**
   * The covers behind the opening card and the figures, as tracks: the most
   * played, one to an album (`wallOf`). Left out, the top tracks are used.
   */
  wall?: string[];
};

/**
 * A recap card's shape, tall over wide, and the picture it is written out as:
 * an Instagram story's, nine by sixteen at 1080 by 1920 (2 Dec, Kayra).
 *
 * Not the phone's own screen, which it was for a day: a story is that shape
 * on every phone, set in the middle of a taller screen with the app's own bars
 * round it, and a taller picture had its top and foot cut off to fit.
 */
export const STORY_SHAPE = 16 / 9;
export const STORY_PIXELS = { width: 1080, height: 1920 } as const;

/**
 * How much of the top and the foot of a card a story covers, as shares of its
 * height: the bar of progress and the name over the top, the box to reply in
 * over the foot. Meta asks for 250 of the 1920 to be left free at each end;
 * nothing that has to be read is put there.
 */
export const STORY_TOP = 250 / 1920;
export const STORY_FOOT = 250 / 1920;

/** How many rows of three the wall of covers is, for its tiles to be as near square as a card of [shape] lets them. */
export function wallRows(shape: number): number {
  return Math.max(5, Math.round(3 * shape));
}

/**
 * The tracks whose covers make the wall: in the order given, the first of each
 * album, as many as [count]. Two songs off one album are one cover twice, and
 * a wall of the same few covers over and over looks like it failed to load
 * (1 Dec, Kayra). [albumOf] names a track's album, or nothing where it has
 * none, and then the track is a cover of its own.
 */
export function wallOf(ids: readonly string[], albumOf: (id: string) => string | null, count: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (out.length >= count) break;
    const album = albumOf(id);
    const key = album ? `album\u0000${album}` : `track\u0000${id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(id);
  }
  return out;
}

/** The wall a recap was given, or else its top tracks', without the songs hidden from it. */
function wallFor(input: ReportInput): string[] {
  const all =
    input.wall && input.wall.length > 0
      ? input.wall
      : input.tracks.map((entry) => entry.sample ?? null).filter((id): id is string => id != null);
  const hidden = new Set(input.hidden?.tracks ?? []);
  return hidden.size === 0 ? [...all] : all.filter((id) => !hidden.has(id));
}

/**
 * The top of a chart, in the order [by] (`RankBy`), each with its share of
 * the leader by the same measure. Ordered here as well as by the query that
 * fetched them, so a chart can never be read by one measure and drawn by the
 * other.
 */
function rank(entries: TopEntry[], by: RankBy, rows: number): RankedEntry[] {
  const weighed = (entry: TopEntry) => ({ plays: entry.playCount, seconds: entry.totalSeconds });
  const top = [...entries].sort((a, b) => heavier(by)(weighed(a), weighed(b))).slice(0, rows);
  const measure = (entry: TopEntry | undefined) => (entry ? (by === 'time' ? entry.totalSeconds : entry.playCount) : 0);
  const leader = measure(top[0]);
  return top.map((entry) => ({
    key: entry.key,
    label: entry.label,
    detail: entry.detail ?? null,
    plays: entry.playCount,
    seconds: entry.totalSeconds,
    share: leader > 0 ? measure(entry) / leader : 0,
    sample: entry.sample ?? null,
  }));
}

/** Seconds listened in each hour of the day, summed across the period. */
export function hoursOf(listens: Listen[]): number[] {
  const hours = new Array<number>(24).fill(0);
  for (const listen of listens) {
    hours[new Date(listen.at).getHours()] += listen.seconds;
  }
  return hours;
}

/**
 * Whether there is a report worth offering at all.
 *
 * A single play makes a set of cards that all say the same thing, which is a
 * worse answer than not offering them.
 */
export function worthReporting(summary: ListeningSummary): boolean {
  return summary.playCount >= ENOUGH_PLAYS;
}

/**
 * The cards for a period, in the order they are read.
 *
 * Cards with nothing behind them are left out rather than shown empty: a genre
 * card reading "nothing yet" is worse than a report that does not mention
 * genres, and only tracks that have been looked up carry one at all.
 *
 * [t] is the language the cards are worded in; a screen passes its own.
 */
export function buildReport(input: ReportInput, t: Strings = strings()): ReportCard[] {
  const { summary, period, at } = input;
  const which = input.which ?? 'this';
  const cards: ReportCard[] = [];
  const said = t.stats.report;
  const figures = t.stats.figures;

  const by = input.rankBy ?? 'time';
  const titled = (card: Headed) => input.headings?.[card]?.trim() || headingOf(card, t, period);
  // The later cards, each where it has something to say and is not turned off (2 Dec, Kayra).
  const more = input.more ?? null;
  const on = (card: MoreCard) => input.cardsOn?.[card] !== false;
  const look = input.look ?? PLAIN_LOOK;
  const tracks = rank(withoutHidden(input.tracks, 'tracks', input.hidden), by, look.rows);

  cards.push({
    kind: 'opening',
    title: titleOf(period, at, t, which),
    seconds: summary.totalSeconds,
    change: input.before ? changeBetween(summary.totalSeconds, input.before.totalSeconds) : null,
    comparison: comparisonOf(period, t, which),
    tint: tracks[0]?.sample ?? null,
    wall: wallFor(input),
  });
  if (more?.first && on('first')) {
    cards.push({ kind: 'first', heading: titled('first'), ...more.first, tint: more.first.song.id });
  }
  if (tracks.length > 0) {
    cards.push({
      kind: 'ranking',
      of: 'tracks',
      heading: titled('tracks'),
      lead: said.tracksLead(period, which),
      entries: tracks,
      total: summary.totalSeconds,
      tint: tracks[0].sample,
    });
  }

  if (more?.obsession && on('obsession')) {
    cards.push({ kind: 'obsession', heading: titled('obsession'), ...more.obsession, tint: more.obsession.song.id });
  }

  const artists = rank(withoutHidden(input.artists, 'artists', input.hidden), by, look.rows);
  if (artists.length > 0) {
    cards.push({
      kind: 'ranking',
      of: 'artists',
      heading: titled('artists'),
      lead: said.artistsLead(period, which),
      entries: artists,
      total: summary.totalSeconds,
      tint: artists[0].sample,
    });
  }

  if (more?.newFaces && on('newFaces')) {
    cards.push({ kind: 'newFaces', heading: titled('newFaces'), ...more.newFaces, tint: more.newFaces.stuck?.sample ?? null });
  }
  if (more?.album && on('album')) {
    const album = more.album;
    cards.push({
      kind: 'album',
      heading: titled('album'),
      name: album.name,
      artist: album.artist,
      seconds: album.seconds,
      sample: album.sample,
      rest: album.rest,
      tint: album.sample,
    });
  }

  // Ten whatever the charts are set to: the golden rectangle's squares want the turns (2 Dec, Kayra).
  const genres = rank(input.genres, by, GENRES_SHOWN);
  if (genres.length > 0) {
    cards.push({
      kind: 'ranking',
      of: 'genres',
      heading: titled('genres'),
      lead: said.genresLead(period, which),
      entries: genres,
      total: summary.totalSeconds,
      tint: genres[0].sample,
    });
  }

  const hours = hoursOf(input.listens);
  const peak = busiestHour(input.listens);
  /*
    Only where the day has some shape to it. Every hour alike is a flat row of
    columns saying nothing, which is most of what a single day's listening
    looks like.
  */
  if (hours.some((seconds) => seconds > 0) && peak != null) {
    cards.push({
      kind: 'clock',
      heading: titled('clock'),
      lead: said.clockLead(formatHour(peak)),
      hours,
      peak,
      daily: input.days > 0 ? summary.totalSeconds / input.days : null,
      total: summary.totalSeconds,
      // The runner-up, so two cards in a row are not the same colour.
      tint: tracks[1]?.sample ?? tracks[0]?.sample ?? null,
    });
  }

  if (more?.months && on('months')) {
    cards.push({ kind: 'months', heading: titled('months'), ...more.months, tint: more.months.song?.id ?? tracks[0]?.sample ?? null });
  }

  const streak = longestStreak(input.listens);
  const items: { label: string; value: string }[] = [
    // The time first, the headline: in minutes, the figure people post (1 Dec, Kayra), unless hours are asked for.
    look.time === 'hours'
      ? { label: figures.listened, value: formatDuration(summary.totalSeconds, t) }
      : { label: figures.minutes, value: String(minutesIn(summary.totalSeconds)) },
    { label: figures.plays, value: String(summary.playCount) },
    { label: figures.tracks, value: String(summary.distinctTracks) },
    { label: figures.artists, value: String(summary.distinctArtists) },
  ];
  if (summary.playCount > 0) {
    items.push({
      label: figures.finished,
      value: t.format.percent(Math.round((summary.completedCount / summary.playCount) * 100)),
    });
  }
  if (input.days > 0) {
    const daily = summary.totalSeconds / input.days;
    // In the recap's time as the rest are, minutes ungrouped (2 Dec, Kayra: 7197, not 7,197).
    // Short, as its tile is narrow (2 Dec, Kayra: "22 minutes" was too long for it).
    items.push({ label: figures.aDay, value: look.time === 'hours' ? formatDuration(daily, t) : t.stats.cards.minutesShort(minutesIn(daily)) });
  }
  // A streak is only a fact worth printing once it is longer than the one day
  // any listening at all produces.
  if (streak > 1) {
    items.push({ label: figures.streak, value: said.streakDays(streak) });
  }
  cards.push({
    kind: 'numbers',
    heading: titled('numbers'),
    items,
    tint: tracks[2]?.sample ?? tracks[0]?.sample ?? null,
    // The same wall the opening card uses, for something to look at behind
    // a card that is otherwise all figures.
    wall: wallFor(input),
  });

  if (more?.listener && on('listener')) {
    cards.push({ kind: 'listener', heading: titled('listener'), ...more.listener, tint: tracks[3]?.sample ?? tracks[0]?.sample ?? null });
  }

  cards.push({
    kind: 'closing',
    title: titleOf(period, at, t, which),
    seconds: summary.totalSeconds,
    track: tracks[0]?.label ?? null,
    artist: artists[0]?.label ?? null,
    trackSeconds: tracks[0]?.seconds ?? 0,
    artistSeconds: artists[0]?.seconds ?? 0,
    sample: tracks[0]?.sample ?? null,
    artistSample:
      artists[0]?.sample && artists[0].sample !== tracks[0]?.sample ? artists[0].sample : null,
    tint: tracks[0]?.sample ?? null,
  });

  /*
    The tapes at the end, on cards of their own (2 Dec, Kayra): kept out of
    every card before, so a long book does not stand at the top of the songs
    or fill the hours, and shown here where they were listened to.
  */
  const tapes = input.tapes;
  if (tapes && tapes.lines.length > 0) {
    const top = tapes.lines[0]!;
    cards.push({
      kind: 'tapes',
      heading: said.tapesHeading,
      lead: said.tapesLead,
      seconds: tapes.seconds,
      heard: tapes.heard,
      finished: tapes.finished,
      lines: tapes.lines.slice(0, TAPES_LISTED),
      tint: top.sample,
    });
    cards.push({
      kind: 'tape',
      heading: said.tapesHeading,
      lead: said.tapeLead,
      seconds: tapes.seconds,
      line: top,
      rest: tapes.lines.slice(1).map((line) => line.name),
      tint: top.sample,
    });
  }

  return cards;
}

/** How many tapes the list of them names. */
const TAPES_LISTED = 3;
