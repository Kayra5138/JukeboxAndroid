import { useMemo, useSyncExternalStore } from 'react';

import { db } from '../db/index';
import { playedSec, trimWithin, type Trim } from '../media/trim';
import { createStore } from '../ui/store';
import { subscribeLibrary } from './index';
import { trimNative } from './trimNative';

/**
 * Every song's trim (`media/trim.ts`), read from its table once and kept
 * here, and handed to the player whole each time any of them changes, which
 * keeps them for when none of this is running.
 */
const held = createStore<ReadonlyMap<string, Trim> | null>(null);

function read(): ReadonlyMap<string, Trim> {
  try {
    const rows = db().getAllSync<{ track_id: string; from_ms: number; to_ms: number | null }>('SELECT track_id, from_ms, to_ms FROM song_trims ORDER BY track_id');
    return new Map(rows.map((row) => [row.track_id, { from: row.from_ms, to: row.to_ms }]));
  } catch {
    // A database that will not open has nothing trimmed that can be known.
    return new Map();
  }
}

const said = (trims: ReadonlyMap<string, Trim>) => JSON.stringify([...trims]);

function tellPlayer(trims: ReadonlyMap<string, Trim>): void {
  void trimNative?.setTrimsAsync(Object.fromEntries(trims)).catch((error: unknown) => console.warn('The player was not told of the trims', error));
}

function trims(): ReadonlyMap<string, Trim> {
  const now = held.get();
  if (now) return now;
  const loaded = read();
  held.set(loaded);
  return loaded;
}

/** Read again, after the table was written by anything but [setTrim]: a sync, a backup restored, a song's id moved with its file. */
export function trimsChanged(): void {
  const before = trims();
  const fresh = read();
  if (said(fresh) === said(before)) return;
  held.set(fresh);
  tellPlayer(fresh);
}

/** Followed from the app's start: the player's copy brought level, and the table read again whenever the library is. */
export function watchTrims(): () => void {
  tellPlayer(trims());
  return subscribeLibrary(trimsChanged);
}

export const trimOf = (trackId: string): Trim | null => trims().get(trackId) ?? null;

/**
 * A place in a song's file, in seconds, as the player counts it: from where
 * the song begins, and its beginning for a place outside what is played of
 * it. What the computer says of a song is in the file's time (protocol §5.4).
 */
export function placeInSong(track: { id: string; durationSec: number } | undefined, fileSec: number): number {
  const trim = track && trimWithin(trimOf(track.id), track.durationSec * 1000);
  if (trim?.to != null && fileSec * 1000 >= trim.to) return 0;
  return Math.max(0, fileSec - (trim ? trim.from / 1000 : 0));
}

export function useTrim(trackId: string | null | undefined): Trim | null {
  return useSyncExternalStore(held.subscribe, () => (trackId ? trimOf(trackId) : null));
}

/** How long [tracks] play for one after another, each as it is trimmed. */
function playedFor(tracks: readonly { id: string; durationSec: number }[]): number {
  return tracks.reduce((sum, track) => sum + Math.max(0, playedSec(track.durationSec ?? 0, trimOf(track.id))), 0);
}

/** {@link playedFor}, a new one whenever a trim changes, so that what was added up with it is added up again. */
export function usePlayedFor(): typeof playedFor {
  const now = useSyncExternalStore(held.subscribe, trims);
  // Bound to what it was read from: the compiler keeps it until that is another.
  return useMemo(() => (now ? (tracks) => playedFor(tracks) : playedFor), [now]);
}

/** The song played from [trim] on, from the next time it is started; whole, for null. */
export function setTrim(trackId: string, trim: Trim | null): void {
  if (trim) db().runSync('INSERT OR REPLACE INTO song_trims (track_id, from_ms, to_ms) VALUES (?, ?, ?)', trackId, Math.round(trim.from), trim.to == null ? null : Math.round(trim.to));
  else db().runSync('DELETE FROM song_trims WHERE track_id = ?', trackId);
  trimsChanged();
}
