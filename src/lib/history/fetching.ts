import { db, readSetting, writeSetting } from '../db/index';
import { addToPlaylist, createPlaylist, playlist, setListOrigin } from '../db/playlists';
import { mergeSongs } from '../identity/index';
import { listsChanged } from '../playlists/listEvents';
import type { DownloadJob } from '../youtube/types';
import { settleFetches, type Fetch, type HeardSong } from './missing.ts';

/**
 * The songs of a history being fetched, written down before they are asked
 * for, so that a download that lands when this screen, or the app, is long
 * gone still finds what it was for: the listens to be filed under its file,
 * which were the reason it was fetched, and the list it was to go in.
 */
const KEY = 'history:fetching:v1';

/** As written down: a record that will not parse is none, rather than one that breaks every settling after it. */
function read(): Fetch[] {
  try {
    const value: unknown = JSON.parse(readSetting(KEY) ?? '[]');
    return Array.isArray(value) ? (value as Fetch[]) : [];
  } catch {
    return [];
  }
}

function write(fetches: readonly Fetch[]): void {
  writeSetting(KEY, JSON.stringify(fetches));
}

/**
 * A new list for [songs] to go in as they land, named [name]: made now, and
 * empty until the first does. Brought in, as the Lists tab's chips have it.
 */
export function listForFetches(name: string): number {
  const id = createPlaylist(name, Date.now());
  setListOrigin(id, 'import');
  listsChanged();
  return id;
}

/** Writes [songs] down as being fetched, to go in the list [listId] where there is one. Before they are asked for. */
export function noteFetches(songs: readonly HeardSong[], listId: number | null): void {
  const at = Date.now();
  const asked = new Set(songs.map((song) => song.id));
  write([
    // Asked again, a song is asked for afresh, into the newer list.
    ...read().filter((fetch) => !asked.has(fetch.id)),
    ...songs.map((song) => ({ id: song.id, title: song.title, artist: song.artist, videoId: song.videoId, listId, at })),
  ]);
}

/**
 * What the downloads say of the songs being fetched, done: the listens of
 * each whose file is in filed under that file (`mergeSongs`), as a copy of a
 * song is joined to it, and the file put in its list; those given up on let
 * go. True where anything was joined, for the screens to read the library
 * again. Run on every new reading of the queue (`DownloadsProvider`).
 */
export function settleHistoryFetches(jobs: readonly DownloadJob[]): boolean {
  const fetches = read();
  if (fetches.length === 0) return false;
  const { joined, dropped, kept } = settleFetches(fetches, jobs, Date.now());
  if (joined.length === 0 && dropped.length === 0) return false;

  const lists = new Map<number, string[]>();
  for (const { fetch, trackId } of joined) {
    // One that cannot be joined keeps its listens where they were, and is not asked about again.
    try {
      mergeSongs(fetch.id, trackId);
      db().runSync('DELETE FROM history_videos WHERE track_id = ?', fetch.id);
    } catch (failure) {
      console.warn('Could not join a fetched song to its listens', failure);
    }
    if (fetch.listId != null) lists.set(fetch.listId, [...(lists.get(fetch.listId) ?? []), trackId]);
  }
  for (const [listId, trackIds] of lists) {
    // A list deleted while its songs were on their way is not made again.
    if (playlist(listId)) addToPlaylist(listId, trackIds, Date.now());
  }
  if (lists.size > 0) listsChanged();
  write(kept);
  return joined.length > 0;
}
