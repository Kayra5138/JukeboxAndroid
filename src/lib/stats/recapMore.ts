import { tallyArtists, type CreditListens } from './artists.ts';
import { foldForMatch, plainTitle } from '../metadata/text.ts';
import { hidesSong, type RecapHidden } from './report.ts';
import type { PeriodId, Range } from './period.ts';

/**
 * What the recap's later cards say (2 Dec, Kayra): how the period began and
 * ended, the song played most in one day, the artists heard for the first
 * time, the album, the months, and what kind of listener the period makes of
 * somebody. All of it from the period's listens as they are (`heardIn`),
 * worked out here rather than in SQL, because a local day and a local month
 * are the phone's zone and who a credit names is a question of its own
 * (`creditReader`), and both are better checked on a desk.
 */

/** One listen of the period, as `heardIn` reads it. */
export type HeardPlay = {
  id: string;
  at: number;
  seconds: number;
  completed: number;
  title: string | null;
  artist: string | null;
};

/** When a credit, with the title it was heard under, was first heard at all (`firstHeardByCredit`). */
export type CreditFirst = { artist: string; title: string | null; first: number };

/** Who a listen names: the credit's names and the guests in the title (`creditReader`). */
export type NamesOn = (listen: { artist: string; title?: string | null }) => readonly string[];

/** A song as a card names it. */
export type Song = { id: string; title: string; artist: string | null };

/** The record a track is on, as the library has it, or nothing for one it does not hold. */
export type AlbumOf = (id: string) => { key: string; name: string; artist: string | null } | null;

/** What a card can measure a listener by, each a share of nought to one. */
export type Measure = 'night' | 'morning' | 'top' | 'replay' | 'fresh' | 'finished';

/** The kinds of listener a period can make of somebody, the last being whoever is none of the others. */
export const LISTENERS = ['night', 'early', 'devoted', 'repeat', 'explorer', 'restless', 'whole', 'allRounder'] as const;
export type Listener = (typeof LISTENERS)[number];

export type Measures = Record<Exclude<Measure, 'fresh'>, number> & {
  /** Only where there is listening from before the period to tell a new artist by. */
  fresh: number | null;
  plays: number;
};

export type RecapMore = {
  first: { song: Song; at: number; last: (Song & { at: number }) | null } | null;
  obsession: { song: Song; day: number; count: number } | null;
  newFaces: { count: number; stuck: { name: string; seconds: number; sample: string | null } | null } | null;
  album: {
    name: string;
    artist: string | null;
    seconds: number;
    plays: number;
    tracks: number;
    /** Its track listened to longest, for its cover. */
    sample: string;
    /** The next albums, for their covers. */
    rest: { key: string; name: string; sample: string }[];
  } | null;
  months: { months: { start: number; seconds: number }[]; peak: number; song: Song | null; going: number | null } | null;
  listener: {
    type: Listener;
    chips: { measure: Measure; share: number }[];
    /** What the kind's picture shows of the period: its songs' covers, or artists by photograph or cover (`listenerPictures`). */
    pictures: ListenerPicture[];
    /** On repeat, how many times its song was played in the one day it was played most. */
    times: number | null;
  } | null;
};

/** A song's cover ([sample]) or an artist ([name]) with a song to fall back on for a cover. */
export type ListenerPicture = { sample: string | null; name: string | null };

/** The fewest times a song has to be played in one day to be called an obsession (2 Dec, Kayra). */
export const OBSESSION_LEAST = 3;

/** How much of the period's time a single record must have had, where only one of its songs was played, to be its album. */
export const ALBUM_SHARE = 0.1;

/** How many albums are shown small after the first. */
export const ALBUMS_AFTER = 4;

/** The fewest listens a period needs before it says what kind of listener it makes. */
export const LISTENER_LEAST_PLAYS = 20;

/** The hours counted as night, 22:00 to 04:00, and as morning, 05:00 to 10:00. */
const NIGHT = new Set([22, 23, 0, 1, 2, 3]);
const MORNING = new Set([5, 6, 7, 8, 9]);

/** Midnight of the local day [at] is in. */
export function dayOf(at: number): number {
  const date = new Date(at);
  date.setHours(0, 0, 0, 0);
  return +date;
}

/** The first of the local month [at] is in. */
function monthOf(at: number): Date {
  const date = new Date(at);
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/**
 * The song a listen was of, under the name it goes by now where the library
 * still has it, as the charts are named (`namedNow`).
 */
function songOf(play: HeardPlay, now: (id: string) => { title: string; artist: string | null } | null): Song {
  const track = now(play.id);
  if (track) return { id: play.id, title: track.title, artist: track.artist ?? play.artist };
  return { id: play.id, title: plainTitle(play.title ?? '', play.artist), artist: play.artist };
}

/**
 * The first listen of the period and the last, of songs not kept off the
 * recap. The last is left out where it is the same song as the first: a
 * period that began and ended with one song says so by its first alone.
 */
export function firstAndLast(plays: readonly HeardPlay[], shown: (play: HeardPlay) => boolean): { first: HeardPlay; last: HeardPlay | null } | null {
  let first: HeardPlay | null = null;
  let last: HeardPlay | null = null;
  for (const play of plays) {
    if (!shown(play)) continue;
    if (!first || play.at < first.at) first = play;
    if (!last || play.at >= last.at) last = play;
  }
  if (!first) return null;
  return { first, last: last && last.id !== first.id ? last : null };
}

/**
 * The song played the most times within one local day, and that day: the
 * more time listened breaking a tie, then the earlier day. Nothing where no
 * song was played [OBSESSION_LEAST] times in a day.
 */
export function obsessionOf(plays: readonly HeardPlay[], shown: (play: HeardPlay) => boolean): { play: HeardPlay; day: number; count: number } | null {
  const days = new Map<string, { play: HeardPlay; day: number; count: number; seconds: number }>();
  for (const play of plays) {
    if (!shown(play)) continue;
    const day = dayOf(play.at);
    const key = `${day}\u0000${play.id}`;
    const now = days.get(key) ?? { play, day, count: 0, seconds: 0 };
    now.count += 1;
    now.seconds += play.seconds;
    days.set(key, now);
  }
  let best: { play: HeardPlay; day: number; count: number; seconds: number } | null = null;
  for (const one of days.values()) {
    if (!best || one.count > best.count || (one.count === best.count && (one.seconds > best.seconds || (one.seconds === best.seconds && one.day < best.day)))) best = one;
  }
  return best && best.count >= OBSESSION_LEAST ? { play: best.play, day: best.day, count: best.count } : null;
}

/**
 * When each artist was first heard, by their folded name, from when each
 * credit was: a credit of two is the first listen of both.
 */
export function firstHeardByName(firsts: readonly CreditFirst[], namesOn: NamesOn): Map<string, number> {
  const out = new Map<string, number>();
  for (const row of firsts) {
    for (const name of namesOn(row)) {
      const key = foldForMatch(name);
      if (!key) continue;
      const known = out.get(key);
      if (known == null || row.first < known) out.set(key, row.first);
    }
  }
  return out;
}

/** The period's listens as a chart of artists wants them: one row a credit, title and track (`CreditListens`). */
function creditListens(plays: readonly HeardPlay[]): CreditListens[] {
  const rows = new Map<string, CreditListens>();
  for (const play of plays) {
    if (!play.artist) continue;
    const key = `${play.artist}\u0000${play.title ?? ''}\u0000${play.id}`;
    const row = rows.get(key) ?? { artist: play.artist, title: play.title, trackId: play.id, plays: 0, seconds: 0 };
    row.plays += 1;
    row.seconds += play.seconds;
    rows.set(key, row);
  }
  return [...rows.values()];
}

/**
 * How many artists were heard for the first time ever in [range], and of them
 * the one listened to longest in it, not one kept off the recap. Nothing where
 * there is no listening from before the period to tell a new one by, which
 * all time never has, or where nobody was new.
 */
export function newFacesOf(
  plays: readonly HeardPlay[],
  firsts: ReadonlyMap<string, number>,
  range: Range,
  namesOn: NamesOn,
  hiddenArtist: (name: string) => boolean
): RecapMore['newFaces'] {
  if (!hasBefore(firsts, range)) return null;
  const isNew = (key: string) => {
    const first = firsts.get(key);
    return first != null && first >= range.since && first < range.until;
  };
  const tally = tallyArtists(creditListens(plays), namesOn, Number.MAX_SAFE_INTEGER, 'time');
  const fresh = tally.filter((artist) => isNew(foldForMatch(artist.key)));
  if (fresh.length === 0) return null;
  const stuck = fresh.find((artist) => !hiddenArtist(artist.key));
  return {
    count: fresh.length,
    stuck: stuck ? { name: stuck.label, seconds: stuck.totalSeconds, sample: stuck.sample } : null,
  };
}

/** Whether anything was heard before [range] began. */
function hasBefore(firsts: ReadonlyMap<string, number>, range: Range): boolean {
  for (const first of firsts.values()) if (first < range.since) return true;
  return false;
}

/**
 * The record listened to longest, with its songs that the library still has
 * (`albumOf`): a song gone from it cannot be put on a record. The first only
 * where more than one of its songs was played, or where the one had a real
 * share of the period ([ALBUM_SHARE]): a single song played a few times is
 * the song of the period, not its album.
 */
export function albumOfPeriod(plays: readonly HeardPlay[], albumOf: AlbumOf, shown: (play: HeardPlay) => boolean): RecapMore['album'] {
  type Running = { key: string; name: string; artist: string | null; seconds: number; plays: number; tracks: Map<string, number> };
  const albums = new Map<string, Running>();
  let total = 0;
  for (const play of plays) {
    total += play.seconds;
    if (!shown(play)) continue;
    const album = albumOf(play.id);
    if (!album) continue;
    const now = albums.get(album.key) ?? { key: album.key, name: album.name, artist: album.artist, seconds: 0, plays: 0, tracks: new Map() };
    now.seconds += play.seconds;
    now.plays += 1;
    now.tracks.set(play.id, (now.tracks.get(play.id) ?? 0) + play.seconds);
    albums.set(album.key, now);
  }
  const ranked = [...albums.values()].sort((a, b) => b.seconds - a.seconds || b.plays - a.plays || a.name.localeCompare(b.name));
  const top = ranked[0];
  if (!top || !(top.tracks.size >= 2 || (total > 0 && top.seconds / total >= ALBUM_SHARE))) return null;
  const sampleOf = (album: Running) => [...album.tracks.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  return {
    name: top.name,
    artist: top.artist,
    seconds: top.seconds,
    plays: top.plays,
    tracks: top.tracks.size,
    sample: sampleOf(top),
    rest: ranked.slice(1, 1 + ALBUMS_AFTER).map((album) => ({ key: album.key, name: album.name, sample: sampleOf(album) })),
  };
}

/**
 * Twelve calendar months of time listened, ending with the month [range]
 * ends in, or the month of [at] where the range runs on past it: a year's
 * twelve, or the twelve months up to now. Never from before the month the
 * range begins in, so this year seen in March is January to December, the
 * months still to come empty. The busiest month, and its song listened to
 * longest, not one kept off the recap. Nothing where fewer than two months
 * had anything in them: one column is not a chart.
 */
export function monthsOf(
  plays: readonly HeardPlay[],
  range: Range,
  at: number,
  shown: (play: HeardPlay) => boolean
): { months: { start: number; seconds: number }[]; peak: number; play: HeardPlay | null; going: number | null } | null {
  const end = monthOf(Math.min(range.until - 1, at));
  let start = new Date(end.getFullYear(), end.getMonth() - 11, 1);
  const since = monthOf(range.since);
  if (since > start) start = since;
  const months = Array.from({ length: 12 }, (_, index) => ({ start: +new Date(start.getFullYear(), start.getMonth() + index, 1), seconds: 0 }));
  const index = (when: number) => {
    const date = new Date(when);
    return (date.getFullYear() - start.getFullYear()) * 12 + (date.getMonth() - start.getMonth());
  };
  for (const play of plays) {
    const at = index(play.at);
    if (at >= 0 && at < 12) months[at]!.seconds += play.seconds;
  }
  if (months.filter((month) => month.seconds > 0).length < 2) return null;
  let peak = 0;
  for (let at = 1; at < 12; at += 1) if (months[at]!.seconds > months[peak]!.seconds) peak = at;
  const songs = new Map<string, { play: HeardPlay; seconds: number }>();
  for (const play of plays) {
    if (index(play.at) !== peak || !shown(play)) continue;
    const song = songs.get(play.id) ?? { play, seconds: 0 };
    song.seconds += play.seconds;
    songs.set(play.id, song);
  }
  const best = [...songs.values()].sort((a, b) => b.seconds - a.seconds)[0];
  // The month the period is still in when it is read, if it is: its column is not the whole month yet (3 Dec, Kayra).
  const going = at < range.until ? index(at) : null;
  return { months, peak, play: best?.play ?? null, going: going != null && going >= 0 && going < 12 ? going : null };
}

/**
 * What a period's listening is like, each a share of nought to one: of the
 * time, how much was at night and in the morning and on the one artist heard
 * longest, and on artists heard for the first time in it where that can be
 * told ([isNew]); of the listens, how many were a song played again the same
 * day and how many ran to the end. Shares of the whole, so that a week and a
 * year are measured alike: a year has more listens to each song than a week
 * without being any more a year of repeats.
 */
export function measuresOf(plays: readonly HeardPlay[], namesOn: NamesOn, isNew: ((key: string) => boolean) | null): Measures {
  let total = 0;
  let night = 0;
  let morning = 0;
  let fresh = 0;
  let replays = 0;
  let finished = 0;
  const seen = new Set<string>();
  for (const play of plays) {
    total += play.seconds;
    const hour = new Date(play.at).getHours();
    if (NIGHT.has(hour)) night += play.seconds;
    if (MORNING.has(hour)) morning += play.seconds;
    const key = `${dayOf(play.at)}\u0000${play.id}`;
    if (seen.has(key)) replays += 1;
    else seen.add(key);
    if (play.completed) finished += 1;
    if (isNew && play.artist && namesOn({ artist: play.artist, title: play.title }).some((name) => isNew(foldForMatch(name)))) fresh += play.seconds;
  }
  const top = tallyArtists(creditListens(plays), namesOn, 1, 'time')[0]?.totalSeconds ?? 0;
  const share = (part: number) => (total > 0 ? part / total : 0);
  const count = plays.length;
  return {
    night: share(night),
    morning: share(morning),
    top: share(top),
    replay: count > 0 ? replays / count : 0,
    finished: count > 0 ? finished / count : 0,
    fresh: isNew ? share(fresh) : null,
    plays: count,
  };
}

/**
 * Each kind of listener, the measure it is known by, and how strongly a
 * period is that kind: one is where the measure starts to say it, and the
 * strongest is the one named, from three quarters of the way there
 * (`NAMED_FROM`), counted from where most listeners are (`beyond`). Each line
 * where its measure starts to say something (2 Dec): a
 * third of the time at night is a night; a quarter of it on one artist is
 * devotion; a song again the same day in a third of the listens is a song on
 * repeat; nine in ten seen through is somebody who lets a song finish, and
 * under half seen through is somebody who does not.
 */
const RULES: { type: Exclude<Listener, 'allRounder'>; measure: Measure; score: (m: Measures) => number }[] = [
  { type: 'night', measure: 'night', score: (m) => beyond(m.night, 0.1, 0.3) },
  { type: 'early', measure: 'morning', score: (m) => beyond(m.morning, 0.1, 0.35) },
  { type: 'devoted', measure: 'top', score: (m) => beyond(m.top, 0.08, 0.25) },
  { type: 'repeat', measure: 'replay', score: (m) => beyond(m.replay, 0.1, 0.35) },
  { type: 'explorer', measure: 'fresh', score: (m) => (m.fresh == null ? 0 : beyond(m.fresh, 0.1, 0.3)) },
  { type: 'restless', measure: 'finished', score: (m) => beyond(m.finished, 0.82, 0.6) },
  { type: 'whole', measure: 'finished', score: (m) => beyond(m.finished, 0.82, 0.95) },
];

/**
 * How far [value] is from what most listeners' is ([usual]) towards the line
 * that names a kind ([line]): nought at the usual, one at the line, either
 * side of it. Measured from the usual and not from nothing (3 Dec, Kayra):
 * most let most songs play to the end, and counted from nothing a usual
 * eighty-odd in a hundred was nearly the whole way to letting every song
 * play out, and everybody was told they did.
 */
function beyond(value: number, usual: number, line: number): number {
  return Math.max(0, (value - usual) / (line - usual));
}

/**
 * How strong the strongest kind must be to be named, where one is its measure
 * at the line it is drawn at and nought at the usual (`beyond`): below it, an
 * all-rounder. Half the way from the usual, not the whole of it (3 Dec, Kayra:
 * called an all-rounder, as most would have been, when something about the
 * year still stood out more than the rest).
 */
const NAMED_FROM = 0.5;

/** How telling a measure is: the strongest any kind known by it makes of it. */
function tellingOf(measure: Measure, m: Measures): number {
  return Math.max(0, ...RULES.filter((rule) => rule.measure === measure).map((rule) => rule.score(m)));
}

const MEASURES: Measure[] = ['night', 'morning', 'top', 'replay', 'fresh', 'finished'];

/**
 * The kind of listener [m] makes, and three measures for the card's chips:
 * its own first, then the two that say most after it. An all-rounder, where
 * nothing is strong enough, has the three that come nearest. Nothing for a
 * period of fewer than [LISTENER_LEAST_PLAYS] listens, which is too little to
 * call anybody anything.
 */
export function listenerOf(m: Measures): Omit<NonNullable<RecapMore['listener']>, 'pictures' | 'times'> | null {
  if (m.plays < LISTENER_LEAST_PLAYS) return null;
  let best: (typeof RULES)[number] | null = null;
  let strongest = NAMED_FROM;
  for (const rule of RULES) {
    const score = rule.score(m);
    // The first listed wins a tie: the order is how much each says.
    if (score >= strongest && (!best || score > strongest)) {
      best = rule;
      strongest = score;
    }
  }
  const valueOf = (measure: Measure) => (measure === 'fresh' ? m.fresh : m[measure]);
  const others = MEASURES.filter((measure) => measure !== best?.measure && valueOf(measure) != null).sort((a, b) => tellingOf(b, m) - tellingOf(a, m));
  const chosen = best ? [best.measure, ...others.slice(0, 2)] : others.slice(0, 3);
  return {
    type: best?.type ?? 'allRounder',
    chips: chosen.map((measure) => ({ measure, share: valueOf(measure) ?? 0 })),
  };
}

/** Which of the later cards a recap has, each switched on or off on its page (`recapSettings`). */
export const MORE_CARDS = ['first', 'obsession', 'newFaces', 'album', 'months', 'listener'] as const;
export type MoreCard = (typeof MORE_CARDS)[number];

/**
 * Everything the later cards say, from the period's listens and when each
 * credit was first heard. [now] is the library's word on a track's name,
 * [albumOf] its record; [hidden] is kept off what the cards name, as off the
 * charts, while every measure still counts it: it was listened to.
 */
export function recapMoreOf(input: {
  plays: readonly HeardPlay[];
  firsts: readonly CreditFirst[];
  range: Range;
  at: number;
  period: PeriodId;
  namesOn: NamesOn;
  albumOf: AlbumOf;
  now: (id: string) => { title: string; artist: string | null } | null;
  hidden?: RecapHidden;
}): RecapMore {
  const { plays, range, namesOn, now } = input;
  const hides = hidesSong(input.hidden);
  const shown = (play: HeardPlay) => !hides(play.id, play.artist);
  const hiddenNames = new Set((input.hidden?.artists ?? []).map(foldForMatch));
  const firsts = firstHeardByName(input.firsts, namesOn);
  const before = hasBefore(firsts, range);
  const isNew = (key: string) => {
    const first = firsts.get(key);
    return first != null && first >= range.since && first < range.until;
  };

  const kind = listenerOf(measuresOf(plays, namesOn, before ? isNew : null));
  const hiddenArtist = (name: string) => hiddenNames.has(foldForMatch(name));
  const ends = firstAndLast(plays, shown);
  const obsession = obsessionOf(plays, shown);
  const months = input.period === 'year' || input.period === 'all' ? monthsOf(plays, range, input.at, shown) : null;
  return {
    first: ends
      ? { song: songOf(ends.first, now), at: ends.first.at, last: ends.last ? { ...songOf(ends.last, now), at: ends.last.at } : null }
      : null,
    obsession: obsession ? { song: songOf(obsession.play, now), day: obsession.day, count: obsession.count } : null,
    newFaces: newFacesOf(plays, firsts, range, namesOn, (name) => hiddenNames.has(foldForMatch(name))),
    album: albumOfPeriod(plays, input.albumOf, shown),
    months: months ? { months: months.months, peak: months.peak, song: months.play ? songOf(months.play, now) : null, going: months.going } : null,
    listener: withPictures(kind, plays, shown, namesOn, hiddenArtist, before ? isNew : null),
  };
}

/** The hours that are night and morning to a listener, as the measures count them. */
const inHours = (hours: ReadonlySet<number>) => (play: HeardPlay) => hours.has(new Date(play.at).getHours());

/** The [many] songs listened to longest among [plays] that pass [where], by id. */
function topSongs(plays: readonly HeardPlay[], where: (play: HeardPlay) => boolean, many: number): string[] {
  const time = new Map<string, number>();
  for (const play of plays) if (where(play)) time.set(play.id, (time.get(play.id) ?? 0) + play.seconds);
  return [...time.entries()].sort((a, b) => b[1] - a[1]).slice(0, many).map(([id]) => id);
}

/**
 * The kind of listener with the pictures its card draws, each from the
 * period itself (3 Dec, Kayra: every card at least one picture of what was
 * heard): the song most heard at night or in the morning, the artist most
 * heard, the song most replayed in a day, the new artists heard most, the
 * songs most heard.
 */
export function withPictures(
  kind: ReturnType<typeof listenerOf>,
  plays: readonly HeardPlay[],
  shown: (play: HeardPlay) => boolean,
  namesOn: NamesOn,
  hiddenArtist: (name: string) => boolean,
  isNew: ((key: string) => boolean) | null
): RecapMore['listener'] {
  if (!kind) return null;
  const songs = (where: (play: HeardPlay) => boolean, many: number): ListenerPicture[] =>
    topSongs(plays, (play) => shown(play) && where(play), many).map((sample) => ({ sample, name: null }));
  const artists = (where: (key: string) => boolean, many: number): ListenerPicture[] =>
    tallyArtists(creditListens(plays), namesOn, Number.MAX_SAFE_INTEGER, 'time')
      .filter((artist) => !hiddenArtist(artist.key) && where(foldForMatch(artist.key)))
      .slice(0, many)
      .map((artist) => ({ sample: artist.sample, name: artist.label }));
  const all = () => true;
  let times: number | null = null;
  const pictures: ListenerPicture[] = (() => {
    switch (kind.type) {
      case 'night':
        return songs(inHours(NIGHT), 1);
      case 'early':
        return songs(inHours(MORNING), 1);
      case 'devoted':
        return artists(all, 1);
      case 'repeat': {
        const most = obsessionOf(plays, shown);
        times = most?.count ?? null;
        return most ? [{ sample: most.play.id, name: null }] : songs(all, 1);
      }
      case 'explorer':
        return isNew ? artists(isNew, 3) : songs(all, 3);
      case 'restless':
        return songs(all, 4);
      case 'whole':
        return songs(all, 1);
      case 'allRounder':
        return songs(all, 9);
    }
  })();
  // Every kind has a picture of the period, the song heard longest where its own has none.
  return { ...kind, pictures: pictures.length > 0 ? pictures : songs(all, 1), times };
}
