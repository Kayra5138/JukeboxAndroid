import { SETTINGS, whenChangedElsewhere } from '../db/index';
import { choiceSetting } from '../ui/choiceSetting';
import { switchSetting } from '../ui/switchSetting';
import { useMemo, useSyncExternalStore } from 'react';

import type { RankBy } from './artists';
import { readSetting, writeSetting } from '../db/index';
import { createStore } from '../ui/store';
import { foldForMatch } from '../metadata/text';
import { mix } from '../theme/colour';
import { useColours } from '../theme/index';
import { legibleStops } from './cardPalette';
import { GROUNDS, type Ground } from './ground';
import type { Headed, RecapHidden, RecapLook, RecapSize } from './report';
import type { MoreCard } from './recapMore';

/**
 * What the recap can be told, on its own page (the pencil under its cards,
 * 2 Dec, Kayra). Every choice holds for every card: a card that needs one,
 * reads it, and none is asked again card by card.
 */

/**
 * Every choice as the recap comes, in one place: what each choice starts at,
 * and what Reset puts them all back to (`resetRecapChoices`).
 */
export const RECAP_DEFAULTS = {
  rank: 'time',
  rows: '5',
  time: 'minutes',
  // Off unless chosen (2 Dec, Kayra): the time is what the rows say.
  plays: false,
  minutes: true,
  wall: 'normal',
  colours: 'cover',
  backdrop: 'gradient',
  size: 'story',
  tapes: true,
  // The time in all under the charts and the hours, and the opening's comparison with the period before: choices, off (2 Dec, Kayra).
  totals: false,
  compare: false,
  // How long a day came to, under the hours' dial: on unless turned off (2 Dec, Kayra).
  daily: true,
  photos: true,
  name: true,
  date: true,
  home: true,
  // The later cards, each on as the recap comes (2 Dec, Kayra), and each shown only where it has something to say.
  first: true,
  obsession: true,
  newFaces: true,
  album: true,
  months: true,
  listener: true,
} as const;

/** What the charts are ranked by: the time listened, or how many times. */
export const recapRank = choiceSetting<RankBy>(SETTINGS.recapRank, ['time', 'plays'], RECAP_DEFAULTS.rank);

/** How many each chart lists. */
export const recapRows = choiceSetting<'5' | '10'>(SETTINGS.recapRows, ['5', '10'], RECAP_DEFAULTS.rows);

/** How the time listened is written: minutes, the figure people post, or hours and minutes. */
export const recapTime = choiceSetting<'minutes' | 'hours'>(SETTINGS.recapTime, ['minutes', 'hours'], RECAP_DEFAULTS.time);

/** Whether a chart's rows say how many times, under the time. */
export const recapPlays = switchSetting(SETTINGS.recapPlays, RECAP_DEFAULTS.plays);

/** Whether a chart's rows say the time listened. */
export const recapMinutes = switchSetting(SETTINGS.recapMinutes, RECAP_DEFAULTS.minutes);

/** Whether the charts and the hours have the time listened in all under them. */
export const recapTotals = switchSetting(SETTINGS.recapTotals, RECAP_DEFAULTS.totals);

/** Whether the opening card says how the period compares with the one before. */
export const recapCompare = switchSetting(SETTINGS.recapCompare, RECAP_DEFAULTS.compare);

/** Whether the hours' card says how long a day came to on average. */
export const recapDaily = switchSetting(SETTINGS.recapDaily, RECAP_DEFAULTS.daily);

/** How strong the wall of covers is, or none. */
export const recapWall = choiceSetting<'off' | 'faint' | 'normal' | 'strong'>(SETTINGS.recapWall, ['off', 'faint', 'normal', 'strong'], RECAP_DEFAULTS.wall);
const WALL_STRENGTH = { off: 0, faint: 0.1, normal: 0.18, strong: 0.3 } as const;

/** What the cards are coloured by: the cover, the card's own palette, or the app's theme. */
export const recapColours = choiceSetting<'cover' | 'palette' | 'theme'>(SETTINGS.recapColours, ['cover', 'palette', 'theme'], RECAP_DEFAULTS.colours);

/** What is behind the writing: a gradient of the colours, the cover's colours as a mesh, the period as stripes, or the cover out of focus (`ground.ts`). */
export const recapBackdrop = choiceSetting<Ground>(SETTINGS.recapBackdrop, GROUNDS, RECAP_DEFAULTS.backdrop);

/** The shape the cards are drawn and written out at: a story, a post, a square. */
export const recapSize = choiceSetting<RecapSize>(SETTINGS.recapSize, ['story', 'post', 'square'], RECAP_DEFAULTS.size);

/** Whether the period's tapes have their cards at the end. Never counted in the music's either way. */
export const recapTapes = switchSetting(SETTINGS.recapTapes, RECAP_DEFAULTS.tapes);

/** Whether an artist is drawn by a photograph, which brings its credit with it, or by a cover. */
export const recapPhotos = switchSetting(SETTINGS.recapPhotos, RECAP_DEFAULTS.photos);

/** Whether the app's mark and name, the period, and the address are on the cards. */
export const recapName = switchSetting(SETTINGS.recapName, RECAP_DEFAULTS.name);
export const recapDate = switchSetting(SETTINGS.recapDate, RECAP_DEFAULTS.date);
export const recapHome = switchSetting(SETTINGS.recapHome, RECAP_DEFAULTS.home);

/** Whether each of the later cards is in the recap (`MoreCard`). */
export const recapCards: Record<MoreCard, ReturnType<typeof switchSetting>> = {
  first: switchSetting(SETTINGS.recapFirst, RECAP_DEFAULTS.first),
  obsession: switchSetting(SETTINGS.recapObsession, RECAP_DEFAULTS.obsession),
  newFaces: switchSetting(SETTINGS.recapNewFaces, RECAP_DEFAULTS.newFaces),
  album: switchSetting(SETTINGS.recapAlbum, RECAP_DEFAULTS.album),
  months: switchSetting(SETTINGS.recapMonths, RECAP_DEFAULTS.months),
  listener: switchSetting(SETTINGS.recapListener, RECAP_DEFAULTS.listener),
};

/** Which of the later cards are on, one object while nothing changes. */
export function useRecapCards(): Record<MoreCard, boolean> {
  const first = recapCards.first.useOn();
  const obsession = recapCards.obsession.useOn();
  const newFaces = recapCards.newFaces.useOn();
  const album = recapCards.album.useOn();
  const months = recapCards.months.useOn();
  const listener = recapCards.listener.useOn();
  return useMemo(() => ({ first, obsession, newFaces, album, months, listener }), [first, obsession, newFaces, album, months, listener]);
}

/** Headings written over the cards' own, kept as one JSON object by card. */
const headings = createStore<Partial<Record<Headed, string>> | null>(null);
function headingsNow(): Partial<Record<Headed, string>> {
  let now = headings.get();
  if (now == null) {
    try {
      now = JSON.parse(readSetting(SETTINGS.recapHeadings) ?? '{}') as Partial<Record<Headed, string>>;
    } catch {
      now = {};
    }
    headings.set(now);
  }
  return now;
}
// Written on the computer (a sync): read again at the next asking.
whenChangedElsewhere([SETTINGS.recapHeadings], () => headings.set(null));
export function useRecapHeadings(): Partial<Record<Headed, string>> {
  return useSyncExternalStore(headings.subscribe, headingsNow);
}
/** Writes [card]'s heading over its own, or with nothing, gives it its own back. */
export function setRecapHeading(card: Headed, text: string): void {
  const next = { ...headingsNow() };
  if (text.trim()) next[card] = text.trim();
  else delete next[card];
  headings.set(next);
  writeSetting(SETTINGS.recapHeadings, JSON.stringify(next));
}

/** The cards' look as chosen, one object while nothing changes (`RecapLook`). */
export function useRecapLook(): RecapLook {
  const time = recapTime.useChoice();
  const plays = recapPlays.useOn();
  const minutes = recapMinutes.useOn();
  const rows = Number(recapRows.useChoice());
  const wall = WALL_STRENGTH[recapWall.useChoice()];
  const name = recapName.useOn();
  const date = recapDate.useOn();
  const home = recapHome.useOn();
  const colours = recapColours.useChoice();
  const backdrop = recapBackdrop.useChoice();
  const size = recapSize.useChoice();
  const totals = recapTotals.useOn();
  const compare = recapCompare.useOn();
  const daily = recapDaily.useOn();
  const c = useColours();
  // The theme as three stops a card's white writing reads on: its accent, darkened toward the top.
  const themed = useMemo(
    () => legibleStops([mix(c.accent, '#000000', 0.7), mix(c.accent, '#000000', 0.4), c.accent] as const),
    [c.accent]
  );
  return useMemo(
    () => ({ time, plays, minutes, rows, wall, name, date, home, colours: colours === 'theme' ? themed : colours, accent: c.accent, backdrop, size, totals, compare, daily }),
    [time, plays, minutes, rows, wall, name, date, home, colours, themed, c.accent, backdrop, size, totals, compare, daily]
  );
}

/** A song kept off the recap, by id, with what it is called for the page to name it. */
export type HiddenSong = { id: string; title: string; artist: string | null };
type Hidden = { songs: HiddenSong[]; artists: string[] };

/** What is kept off the recap's charts (`RecapHidden`), as one JSON object. */
const hidden = createStore<Hidden | null>(null);
function hiddenNow(): Hidden {
  let now = hidden.get();
  if (now == null) {
    try {
      const read = JSON.parse(readSetting(SETTINGS.recapHidden) ?? '{}') as Partial<Hidden>;
      now = { songs: read.songs ?? [], artists: read.artists ?? [] };
    } catch {
      now = { songs: [], artists: [] };
    }
    hidden.set(now);
  }
  return now;
}
whenChangedElsewhere([SETTINGS.recapHidden], () => hidden.set(null));
function keepHidden(next: Hidden): void {
  hidden.set(next);
  writeSetting(SETTINGS.recapHidden, JSON.stringify(next));
}
export function useRecapHiddenList(): Hidden {
  return useSyncExternalStore(hidden.subscribe, hiddenNow);
}
/** The same as the report reads it: ids and names. */
export function useRecapHidden(): RecapHidden {
  const now = useRecapHiddenList();
  return useMemo(() => ({ tracks: now.songs.map((song) => song.id), artists: now.artists }), [now]);
}
export function hideSong(song: HiddenSong): void {
  const now = hiddenNow();
  if (now.songs.some((one) => one.id === song.id)) return;
  keepHidden({ ...now, songs: [...now.songs, song] });
}
export function showSong(id: string): void {
  const now = hiddenNow();
  keepHidden({ ...now, songs: now.songs.filter((one) => one.id !== id) });
}
export function hideArtist(name: string): void {
  const now = hiddenNow();
  if (now.artists.some((one) => foldForMatch(one) === foldForMatch(name))) return;
  keepHidden({ ...now, artists: [...now.artists, name] });
}
export function showArtist(name: string): void {
  const now = hiddenNow();
  keepHidden({ ...now, artists: now.artists.filter((one) => foldForMatch(one) !== foldForMatch(name)) });
}

/**
 * Every choice back as the recap comes, and the headings its own (2 Dec,
 * Kayra). What is hidden stays hidden: that is a list of songs and artists
 * somebody made, not a way of drawing the cards.
 */
export function resetRecapChoices(): void {
  recapRank.set(RECAP_DEFAULTS.rank);
  recapRows.set(RECAP_DEFAULTS.rows);
  recapTime.set(RECAP_DEFAULTS.time);
  recapPlays.set(RECAP_DEFAULTS.plays);
  recapMinutes.set(RECAP_DEFAULTS.minutes);
  recapTotals.set(RECAP_DEFAULTS.totals);
  recapCompare.set(RECAP_DEFAULTS.compare);
  recapDaily.set(RECAP_DEFAULTS.daily);
  recapWall.set(RECAP_DEFAULTS.wall);
  recapColours.set(RECAP_DEFAULTS.colours);
  recapBackdrop.set(RECAP_DEFAULTS.backdrop);
  recapSize.set(RECAP_DEFAULTS.size);
  recapTapes.set(RECAP_DEFAULTS.tapes);
  recapPhotos.set(RECAP_DEFAULTS.photos);
  recapName.set(RECAP_DEFAULTS.name);
  recapDate.set(RECAP_DEFAULTS.date);
  recapHome.set(RECAP_DEFAULTS.home);
  for (const card of Object.keys(recapCards) as MoreCard[]) recapCards[card].set(RECAP_DEFAULTS[card]);
  headings.set({});
  writeSetting(SETTINGS.recapHeadings, '{}');
}
