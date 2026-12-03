import { slotState } from '../album/fetch.ts';
import { findQuery } from '../discover/video.ts';
import { foldForMatch } from '../metadata/text.ts';
import type { DownloadJob, FindRequest, YouTubeVideo } from '../youtube/types.ts';
import { songFinder, songsByVideo, type HistorySource, type LibrarySong } from './import.ts';

/**
 * The songs listened to in another app and not on the phone, brought in with
 * its history (`absent:` ids), to be found and fetched (2 Dec, Kayra): which
 * they are, the download each would be, and which download is whose once it
 * is asked for. Nothing here reads the database or the queue; see
 * `history/index.ts` and `history/fetching.ts`.
 */

/** A song of the history that is not a file here, as the history has it: its latest name, how often and when last it was heard. */
export type HeardSong = {
  /** Its `absent:` id, which its listens are filed under. */
  id: string;
  title: string;
  artist: string | null;
  plays: number;
  lastAt: number;
  /** The YouTube video it was, where it was heard on YouTube Music. */
  videoId: string | null;
  source: HistorySource | null;
};

/**
 * Of [heard], the songs still not in the library, the most listened to
 * first, then the most lately: what is most missed. A song fetched since,
 * or put on the phone some other way, is in the library by its video or by
 * its name ({@link songFinder}), and is left out.
 */
export function missingSongs(heard: readonly HeardSong[], library: readonly LibrarySong[]): HeardSong[] {
  const find = songFinder(library);
  const byVideo = songsByVideo(library);
  return heard
    .filter((song) => !(song.videoId && byVideo.has(song.videoId)) && !find({ title: song.title, artist: song.artist, album: null }))
    .sort((a, b) => b.plays - a.plays || b.lastAt - a.lastAt || a.title.localeCompare(b.title));
}

/** How many listens a song has to have been heard to be ticked to fetch at first: more than once or twice. */
export const TICKED_FROM = 3;

/**
 * The download of [song]: of its very video, where the history says which
 * it was; otherwise asked for by its name, as a record's missing tracks are
 * (`album/fetch.ts`), and found by the queue. Either way the file is tagged
 * with the history's names for it, which is also how its download is known
 * for its own ({@link isFetchOf}).
 */
export function fetchFor(song: HeardSong): YouTubeVideo | (YouTubeVideo & { find: FindRequest }) {
  const artist = song.artist ?? '';
  const named = { discoveryTitle: song.title, ...(song.artist ? { discoveryArtist: song.artist } : {}) };
  if (song.videoId) {
    return { id: song.videoId, url: `https://www.youtube.com/watch?v=${song.videoId}`, title: song.title, channel: artist, thumbnail: null, duration: null, ...named };
  }
  return {
    id: '',
    url: '',
    // Shown in the queue until a video is found, as any job's are.
    title: song.title,
    channel: artist,
    thumbnail: null,
    duration: null,
    find: { query: findQuery(artist, song.title), artist, title: song.title, durationSec: null },
    ...named,
  };
}

/** Whether [job] is the download of [song]: of its video, or asked for under its names. */
export function isFetchOf(job: DownloadJob, song: { title: string; artist: string | null; videoId: string | null }): boolean {
  if (song.videoId && job.video.id === song.videoId) return true;
  const title = job.video.discoveryTitle;
  if (!title) return false;
  return foldForMatch(title) === foldForMatch(song.title) && foldForMatch(job.video.discoveryArtist ?? '') === foldForMatch(song.artist ?? '');
}

/** The latest download asked for of [song], which says how it stands (`slotState`); undefined where none was. */
export function latestFetch(jobs: readonly DownloadJob[], song: HeardSong): DownloadJob | undefined {
  let latest: DownloadJob | undefined;
  for (const job of jobs) {
    if (!isFetchOf(job, song)) continue;
    if (!latest || (job.createdAt ?? 0) >= (latest.createdAt ?? 0)) latest = job;
  }
  return latest;
}

/** A song of the history asked to be fetched, until its file is in: its listens to be filed under it, and the list it is to go in. */
export type Fetch = {
  id: string;
  title: string;
  artist: string | null;
  videoId: string | null;
  /** The list it goes in once it is here; null for none. */
  listId: number | null;
  /** When it was asked for. */
  at: number;
};

/** How long one is waited for: a download not settled in a month has been forgotten by the queue too. */
const WAITED_MS = 30 * 24 * 60 * 60_000;

/**
 * What the downloads say of [fetches]: those whose file is in (`joined`, with
 * the file it is), those given up on (`dropped`: not found, stopped, or waited
 * for too long), and those still to wait for (`kept`).
 */
export function settleFetches(
  fetches: readonly Fetch[],
  jobs: readonly DownloadJob[],
  now: number
): { joined: { fetch: Fetch; trackId: string }[]; dropped: Fetch[]; kept: Fetch[] } {
  const joined: { fetch: Fetch; trackId: string }[] = [];
  const dropped: Fetch[] = [];
  const kept: Fetch[] = [];
  for (const fetch of fetches) {
    const mine = jobs.filter((job) => isFetchOf(job, fetch));
    const done = mine.find((job) => job.status === 'done' && job.trackId);
    if (done?.trackId) {
      joined.push({ fetch, trackId: done.trackId });
      continue;
    }
    const states = mine.map((job) => slotState(job));
    const going = states.some((state) => state === 'waiting' || state === 'searching' || state === 'fetching');
    // Asked for and ended without a file, or not in the queue at all after a while.
    const ended = !going && (states.some((state) => state === 'notFound' || state === 'stopped') || (mine.length === 0 && now - fetch.at > 60_000));
    if (ended || now - fetch.at > WAITED_MS) dropped.push(fetch);
    else kept.push(fetch);
  }
  return { joined, dropped, kept };
}
