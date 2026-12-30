import { fromItunesGenre } from './genres.ts';
import { isAbortError } from './http.ts';
import { lookupTrack as lookupItunes, searchAlbumCover, type ItunesMatch } from './itunes.ts';
import { lookupTrack as lookupMusicBrainz, lookupTrackNamed, type MusicBrainzMatch } from './musicbrainz.ts';
import { canonicalLabel } from './text.ts';
import type { TagEdit, TagSource } from '../db/tags.ts';
import { strings, type Strings } from '../i18n/languages.ts';
import type { Track } from '../types.ts';

/**
 * Looking one track up because somebody asked, a part of it at a time.
 *
 * The sweep over a library (`pipeline.ts`) asks one question and writes the
 * answer down: what genre is this, and whatever else came with it. The details
 * screen asks two, separately, and writes nothing: who and what is this, and
 * what is it like. Each is shown to the person who asked, to keep or to
 * correct, so neither stops at the first catalogue that had half an answer.
 */

/** The two catalogues, passed in so the rules below can be tried without them. */
export type Catalogues = {
  musicbrainz: (track: Track, signal?: AbortSignal) => Promise<MusicBrainzMatch | null>;
  itunes: (track: Track, signal?: AbortSignal) => Promise<ItunesMatch | null>;
  /** MusicBrainz asked for names and a year alone, in fewer questions (`lookupTrackNamed`); [musicbrainz] where not given. */
  named?: (track: Track, signal?: AbortSignal) => Promise<MusicBrainzMatch | null>;
};

const REAL: Catalogues = { musicbrainz: lookupMusicBrainz, itunes: lookupItunes, named: lookupTrackNamed };

export type FoundGeneral = {
  /** Every catalogue that had something, in the order they were asked. */
  sources: ('musicbrainz' | 'itunes')[];
  title: string | null;
  artist: string | null;
  album: string | null;
  /** Whoever the record in `album` is by, as Apple names it. */
  albumArtist: string | null;
  year: number | null;
  trackNumber: number | null;
  discNumber: number | null;
  artworkUrl: string | null;
  /** What MusicBrainz learned about the credit, for whoever counts artists. */
  credit: { text: string; oneArtist: boolean } | null;
  /** The MusicBrainz release group the recording is on, where it said: for a cover when no catalogue sold one (`recordCoverUrl`). */
  releaseGroup: string | null;
};

export type FoundTags = { tags: string[]; source: Exclude<TagSource, 'manual'> };

/**
 * Asks one catalogue and lets the other still be asked if it fails.
 *
 * A stop is a stop and goes straight up. Anything else is kept to one side:
 * MusicBrainz being down is no reason not to hear from Apple, and it only
 * becomes the answer when nobody had anything to say.
 */
async function asked<T>(
  ask: () => Promise<T | null>,
  failures: unknown[],
  signal?: AbortSignal
): Promise<T | null> {
  try {
    return await ask();
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) throw error;
    failures.push(error);
    return null;
  }
}

/**
 * Who and what a track is: its names, its record and its cover.
 *
 * Both catalogues, always. MusicBrainz is the better judge of who made a
 * recording and when, and knows nothing of the release it is on; Apple has the
 * album, the place on it and the cover. The sweep stops at MusicBrainz when
 * that had a genre, which is right for a sweep and would leave this screen
 * with no album and no picture for exactly the tracks it found best.
 *
 * Null when neither had anything. Throws when neither could be reached.
 */
export async function lookUpGeneral(
  track: Track,
  signal?: AbortSignal,
  catalogues: Catalogues = REAL,
  /**
   * Told what Apple had as soon as it is in, where MusicBrainz is still being
   * asked (4 Dec, Kayra: a lookup took fifteen to thirty seconds, nearly all
   * of it MusicBrainz, which Apple answers in under a second). The answer
   * returned is still both together.
   */
  first?: (found: FoundGeneral) => void
): Promise<FoundGeneral | null> {
  const failures: unknown[] = [];
  // Both at once: neither waits on the other, and Apple's is shown while MusicBrainz is still on its way.
  let brainzDone = false;
  const brainz = asked(() => (catalogues.named ?? catalogues.musicbrainz)(track, signal), failures, signal).finally(() => {
    brainzDone = true;
  });
  // Seen to while Apple is waited for, so a stop that comes back first is not taken for one nobody caught.
  brainz.catch(() => {});
  const apple = asked(() => catalogues.itunes(track, signal), failures, signal);
  const itunes = await apple;
  if (itunes && !brainzDone && first) first(together(null, itunes));
  const musicbrainz = await brainz;

  if (!musicbrainz && !itunes) {
    if (failures.length > 0) throw failures[0];
    return null;
  }
  return together(musicbrainz, itunes);
}

/** What the two catalogues said, as one answer: see {@link lookUpGeneral}. */
function together(musicbrainz: MusicBrainzMatch | null, itunes: ItunesMatch | null): FoundGeneral {
  const sources: FoundGeneral['sources'] = [];
  if (musicbrainz) sources.push('musicbrainz');
  if (itunes) sources.push('itunes');

  return {
    sources,
    title: musicbrainz?.title ?? itunes?.title ?? null,
    artist: musicbrainz?.artist ?? itunes?.artist ?? null,
    album: itunes?.album ?? null,
    albumArtist: itunes?.albumArtist ?? null,
    // MusicBrainz dates the recording; Apple dates the release it is selling,
    // which for a reissue is decades late.
    year: musicbrainz?.year ?? itunes?.year ?? null,
    trackNumber: itunes?.trackNumber ?? null,
    discNumber: itunes?.discNumber ?? null,
    artworkUrl: itunes?.artworkUrl ?? null,
    credit:
      musicbrainz && musicbrainz.oneArtist != null
        ? { text: musicbrainz.artist, oneArtist: musicbrainz.oneArtist }
        : null,
    releaseGroup: musicbrainz?.release?.groupId ?? null,
  };
}

/**
 * A cover for a song whose lookup found none, by its record (13 Dec, Kayra,
 * the same on the computer): Apple's albums searched by the record's name,
 * [tracks] being how many of it the library has, and then the Cover Art
 * Archive's front of the release group MusicBrainz found the song on. Apple's
 * song search lists only some of a record's songs: a band's own track was not
 * there, and only an instrumental and other artists' songs were. An address
 * to fetch, or null.
 */
export async function recordCoverUrl(
  album: string | null,
  artist: string | null,
  tracks: number,
  releaseGroup: string | null,
  signal?: AbortSignal,
  search: typeof searchAlbumCover = searchAlbumCover
): Promise<string | null> {
  if (album) {
    const sold = await search(album, artist, Math.max(1, tracks), signal).catch((error: unknown) => {
      if (signal?.aborted || isAbortError(error)) throw error;
      return null;
    });
    if (sold) return sold;
  }
  return releaseGroup ? `https://coverartarchive.org/release-group/${encodeURIComponent(releaseGroup)}/front-500` : null;
}

/**
 * What a track is like: its tags, best first.
 *
 * MusicBrainz first, because it ranks several where Apple names one, and Apple
 * only when MusicBrainz had none: the two do not use the same words, and both
 * together is the same genre twice under two spellings.
 */
export async function lookUpTags(
  track: Track,
  signal?: AbortSignal,
  catalogues: Catalogues = REAL
): Promise<FoundTags | null> {
  const failures: unknown[] = [];
  const musicbrainz = await asked(() => catalogues.musicbrainz(track, signal), failures, signal);
  if (musicbrainz && musicbrainz.genres.length > 0) {
    return { tags: musicbrainz.genres, source: 'musicbrainz' };
  }

  const itunes = await asked(() => catalogues.itunes(track, signal), failures, signal);
  const tags = itunes?.genre ? fromItunesGenre(itunes.genre) : [];
  if (tags.length > 0) return { tags, source: 'itunes' };

  if (!musicbrainz && !itunes && failures.length > 0) throw failures[0];
  return null;
}

/**
 * A list being edited, with what a lookup found put into it.
 *
 * The rule a sweep follows when it writes (`saveLookupTags`), applied to a list
 * nobody has saved yet: tags somebody typed stay, in the order they were left
 * in, and everything a catalogue said before is replaced by what it says now.
 */
export function withLookupTags(current: TagEdit[], found: FoundTags): TagEdit[] {
  const kept = current.filter((entry) => entry.source === 'manual');
  const taken = new Set(kept.map((entry) => entry.tag));
  const added: TagEdit[] = [];
  for (const raw of found.tags) {
    const tag = canonicalLabel(raw);
    if (!tag || taken.has(tag)) continue;
    taken.add(tag);
    added.push({ tag, source: found.source });
  }
  return [...kept, ...added];
}

/**
 * What counts as a year. The phonograph is the earliest anything could have
 * been recorded, and next year is a date releases are routinely announced for.
 */
const FIRST_YEAR = 1877;

/** The year typed into a field, or null when it is not one. */
export function typedYear(text: string, now = new Date()): number | null {
  const trimmed = text.trim();
  if (!/^\d{4}$/.test(trimmed)) return null;
  const year = Number.parseInt(trimmed, 10);
  return year >= FIRST_YEAR && year <= now.getFullYear() + 1 ? year : null;
}

/** A place on a record typed into a field: a whole number from one up, or null. */
export function typedPlace(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  const place = Number.parseInt(trimmed, 10);
  return place >= 1 ? place : null;
}

/** What a field that takes a number is told about what is in it, or null if it is fine. */
export function numberComplaint(
  text: string,
  kind: 'year' | 'place',
  t: Strings = strings()
): string | null {
  if (text.trim() === '') return null;
  if (kind === 'year') return typedYear(text) == null ? t.details.general.notAYear : null;
  return typedPlace(text) == null ? t.details.general.notAPlace : null;
}
