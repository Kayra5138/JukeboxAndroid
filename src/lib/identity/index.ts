import JukeboxAudio from '../../../modules/jukebox-audio/index.ts';
import { db } from '../db/index.ts';
import { playsMoved } from '../db/playsMoved.ts';
import { refreshTapePlaces } from '../tapes/places.ts';
import type { Cell } from '../backup/format.ts';
import type { BackupDb } from '../backup/store.ts';
import { artworkChanged } from '../media/artworkEvents.ts';
import { downloads } from '../youtube/native.ts';
import { downloadsToRejoin, type DownloadRecord } from './downloads.ts';
import { takeIn, type Memory } from './pass.ts';
import { describe, type Pair, type Scanned } from './plan.ts';
import {
  dropPairs,
  forgetFiles,
  notePairs,
  readdress,
  readFiles,
  openPairs,
  suggestions,
  writeFiles,
  type Suggestion,
} from './store.ts';

export type { Side, Suggestion } from './store.ts';

/**
 * Keeping a song's history with the song when its file is given a new id.
 *
 * This file is only the errands, as the backup's is: it holds the database
 * and what is remembered between one scan and the next. What counts as the
 * same file, and what may be done about it without asking, is decided beside
 * it, where it can be tested.
 */

function open(): BackupDb {
  const database = db();
  return {
    all: <T,>(sql: string, ...params: Cell[]) => database.getAllSync<T>(sql, params),
    run: (sql: string, ...params: Cell[]) => {
      database.runSync(sql, params);
    },
    transaction: (work: () => void) => database.withTransactionSync(work),
  };
}

/** What is carried from one scan to the next. Let go of whenever the tables are written. */
const memory: Memory = { files: null, pairs: null, weighed: false };

/** What the last scan returned, for telling a file that is here from one that is not. */
let last: Scanned[] | null = null;

/** Takes in what a scan returned. See [takeIn] for what that comes to. */
export function recognise(tracks: Scanned[]): void {
  if (tracks.length === 0) return;
  last = tracks;
  const moved = takeIn(open(), tracks, memory, Date.now());
  void followDownloads(tracks, moved);
  void followPlaces(moved);
}

/**
 * Where each tape was left taken to its file's new name, as its marks are in
 * the database (`readdress`): the places are the player's, kept apart from it.
 */
async function followPlaces(moved: Pair[]): Promise<void> {
  if (moved.length === 0) return;
  try {
    await JukeboxAudio.moveTapePlacesAsync?.(Object.fromEntries(moved.map((pair) => [pair.from, pair.to])));
    refreshTapePlaces();
  } catch (error) {
    console.warn('Tapes could not be taken along to their files.', error);
  }
}

/**
 * Takes the downloads along to their files' new numbers, and with them their
 * covers, which the phone keeps on the download and looks up by the number:
 * see `downloads.ts`. After every scan, since a file can have been moved
 * before this was done, and a download that has followed is not looked for
 * again. Asks the database only when some download's number is not here.
 *
 * Never throws: a cover not found this time is looked for on the next scan.
 */
async function followDownloads(tracks: Scanned[], moved: Pair[]): Promise<void> {
  try {
    if (!downloads?.rejoinAsync) return;
    const jobs = (await downloads.getJobsAsync(false)) as unknown as DownloadRecord[];
    const here = new Set(tracks.map((track) => track.id));
    const astray = (job: DownloadRecord) =>
      (job.status === 'done' || job.status === 'missing') && !job.discoverKey && !(job.trackId && here.has(job.trackId));
    if (moved.length === 0 && !jobs.some(astray)) return;
    const rejoins = downloadsToRejoin(
      jobs,
      tracks,
      readFiles(open()),
      new Map(moved.map((pair) => [pair.from, pair.to]))
    );
    if (rejoins.length === 0) return;
    const count = await downloads.rejoinAsync(Object.fromEntries(rejoins.map((rejoin) => [rejoin.job, rejoin.track])));
    if (count > 0) artworkChanged();
  } catch (error) {
    console.warn('Downloads could not be taken along to their files.', error);
  }
}

/**
 * The same, later and without fail.
 *
 * Every screen that reads the library ends up here, and none of them should
 * wait for it or be brought down by it: the list of songs is already on its
 * way to the screen, and a history that is not rejoined this time is rejoined
 * the next.
 */
export function recogniseLater(tracks: Scanned[]): void {
  setTimeout(() => {
    try {
      recognise(tracks);
    } catch (error) {
      console.warn('The library could not be compared with what was known of it.', error);
    }
  }, 0);
}

/** The pairs of files that might be one song, for the user to decide. */
export function sameSongs(): Suggestion[] {
  return suggestions(open());
}

/** How many of them there are, for a row to say so: without describing each. */
export function pendingPairCount(): number {
  return openPairs(open()).length;
}

/**
 * Joins the two: everything filed under the first is filed under the second.
 *
 * All of it or none. The first file's description is kept only while the file
 * itself is still in the library, where it is a file like any other.
 */
export function mergeSongs(from: string, to: string, follow = true): void {
  const database = open();
  // Before any scan has been taken in there is no saying whether the file is
  // here, and keeping a description that is not needed costs nothing.
  const stays = (id: string) => last?.some((track) => track.id === id) ?? true;
  database.transaction(() => {
    dropPairs(database, [{ from, to }]);
    readdress(database, [{ from, to }], stays);
  });
  playsMoved();
  memory.files = null;
  memory.pairs = null;
  if (follow) followAll([{ from, to }]);
}

/** The downloads and the places in tapes of files joined, sent after them, all in one go. */
function followAll(moves: { from: string; to: string }[]): void {
  if (moves.length === 0) return;
  if (last) void followDownloads(last, moves);
  void followPlaces(moves);
}

/**
 * The same answer to many pairs at once, one pair at a time, and how it went.
 *
 * Each is asked again before it is answered: joining one pair can settle
 * another — the same old file asked about against two new ones — and a pair
 * no longer in question is passed over rather than answered twice. A pair
 * that cannot be written stops nothing; each write is all or nothing, so it
 * has changed nothing, and the rest are still answered.
 */
export function answerPairs(
  pairs: readonly Suggestion[],
  join: boolean
): { done: number; skipped: number; failed: string | null; joined: string[] } {
  /** The first file of each pair joined, whose history has gone to the second. */
  const joined: string[] = [];
  const moved: { from: string; to: string }[] = [];
  let done = 0;
  let skipped = 0;
  let failed: string | null = null;
  const key = (pair: { from: { id: string }; to: { id: string } }) => `${pair.from.id}\u0000${pair.to.id}`;
  for (const pair of pairs) {
    const still = new Set(openPairs(open()).map((open) => `${open.from}\u0000${open.to}`));
    if (!still.has(key(pair))) {
      skipped += 1;
      continue;
    }
    try {
      if (join) {
        mergeSongs(pair.from.id, pair.to.id, false);
        joined.push(pair.from.id);
        moved.push({ from: pair.from.id, to: pair.to.id });
      } else keepApart(pair.from.id, pair.to.id);
      done += 1;
    } catch (error) {
      failed ??= String(error);
    }
  }
  // Once for all of them: the downloads' record is read and written whole each time.
  followAll(moved);
  return { done, skipped, failed, joined };
}

/** Remembers that the two are different songs, so that nobody is asked again. */
export function keepApart(from: string, to: string): void {
  const database = open();
  database.transaction(() => notePairs(database, [{ from, to }], 'apart', Date.now()));
  memory.pairs = null;
}

/**
 * Stops looking for files the app has just erased.
 *
 * The one way a description goes without its history having been moved. A
 * file the user erased here is not coming back under another number, and one
 * that turned up later looking like it would be a different copy.
 *
 * Runs inside the caller's transaction.
 */
export function forgetErased(trackIds: string[]): void {
  forgetFiles(open(), trackIds);
  memory.files = null;
  memory.pairs = null;
}

/**
 * Writes down a file again after the app itself has changed it.
 *
 * Writing a track's details into its file makes the file a different size and
 * gives the media store a different title and artist to report, and all three
 * are in the description. The id and the name have not changed, so the next
 * scan would have taken it for the same file retagged and corrected the
 * description itself; this only means there is never a scan at which what is
 * written down is wrong.
 */
export function rewritten(track: Scanned): void {
  writeFiles(open(), [describe(track)], Date.now());
  memory.files = null;
}
