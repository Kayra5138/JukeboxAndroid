import { useSyncExternalStore } from 'react';

import type { Track } from '../types.ts';
import { createStore } from '../ui/store.ts';
import { isDealt, startsWith } from './dealt.ts';

/*
  What is in the player, outside its state, for a screen too large to be drawn
  again each time that changes. The library is one: it held the player's state
  to have these to hand at a press, and every change of song, and each step of
  one starting, was all of it drawn again as somebody scrolled it. Set by
  `PlayerProvider`.
*/

/** The id of the track in the player, playing or paused; null with none. */
export const currentTrack = createStore<string | null>(null);

/** The same while it plays or is about to; null while it is paused. */
export const playingTrack = createStore<string | null>(null);

/** The queue as it stands, to be read at a press. */
export const queueNow = createStore<readonly Track[]>([]);

/**
 * Whether [trackId] is the track in the player. A row of a long list asks
 * this rather than being told it by the list: told, every row the list holds
 * was drawn again each time the song changed, which is the moment somebody
 * is often scrolling; asked, only the two rows whose answer changed are.
 */
export function useIsCurrent(trackId: string | null | undefined): boolean {
  return useSyncExternalStore(currentTrack.subscribe, () => trackId != null && currentTrack.get() === trackId);
}

/**
 * Whether the track in the player is among [tracks]: for something standing
 * for several of them, a record, an artist, a folder. Asked again only when
 * the track in the player changes, and answering the same for a row whose
 * record it was not before or after draws that row nothing again.
 */
export function useHoldsCurrent(tracks: readonly { id: string }[] | null | undefined): boolean {
  return useSyncExternalStore(currentTrack.subscribe, () => {
    const id = currentTrack.get();
    return id != null && tracks != null && tracks.some((track) => track.id === id);
  });
}

/** The id of the track in the player, for what depends on it and draws little. */
export function useCurrentId(): string | null {
  return useSyncExternalStore(currentTrack.subscribe, currentTrack.get);
}

/** Whether there is a track in the player at all, which changes far less often than which one it is. */
export function useHasCurrent(): boolean {
  return useSyncExternalStore(currentTrack.subscribe, () => currentTrack.get() != null);
}

/** The id of the track playing, null while paused. */
export function usePlayingId(): string | null {
  return useSyncExternalStore(playingTrack.subscribe, playingTrack.get);
}

/*
  The speed and pitch the player is at, outside its state as well: the speed
  slider moves them some twenty-five times a second, and held in the state
  that was every reader of the player drawn again as often -- the whole
  player, and a playing bar in every tab -- for the two or three things that
  show them.
*/

/** The player's speed, 1 for as recorded. */
export const playbackSpeed = createStore(1);

/** The player's pitch as a ratio, 1 for as recorded. */
export const playbackPitch = createStore(1);

export function useSpeed(): number {
  return useSyncExternalStore(playbackSpeed.subscribe, playbackSpeed.get);
}

export function usePitch(): number {
  return useSyncExternalStore(playbackPitch.subscribe, playbackPitch.get);
}

/** Whether anything is playing: for what moves only while it does (`PlayingMark`). */
export function useSomethingPlaying(): boolean {
  return useSyncExternalStore(playingTrack.subscribe, () => playingTrack.get() != null);
}

/*
  Asked by every record's buttons on the screen at each drawing: worked out
  once for each queue and record, and kept while both stand.
*/
const dealtCache = new WeakMap<readonly Track[], WeakMap<readonly { id: string }[], boolean>>();

/** Whether [tracks] are what is playing shuffled (`isDealt`): for their shuffle button, lit while they are. */
export function useDealt(tracks: readonly { id: string }[]): boolean {
  return useSyncExternalStore(queueNow.subscribe, () => {
    const queue = queueNow.get();
    let byTracks = dealtCache.get(queue);
    if (!byTracks) {
      byTracks = new WeakMap();
      dealtCache.set(queue, byTracks);
    }
    let dealt = byTracks.get(tracks);
    if (dealt === undefined) {
      dealt = isDealt(queue, tracks);
      byTracks.set(tracks, dealt);
    }
    return dealt;
  });
}

/**
 * What a play button last started (`PlayButtons` [from]): the name it gave
 * and the tracks it played, as they were at the press. A shelf's tracks
 * change under it as it plays -- a song never played is played, and leaves
 * the shelf of those -- and the shelf is still what is playing.
 */
export const startedFrom = createStore<{ from: string; ids: ReadonlySet<string> } | null>(null);

const watchPlaying = (listener: () => void) => {
  const stops = [currentTrack.subscribe(listener), queueNow.subscribe(listener), startedFrom.subscribe(listener)];
  return () => stops.forEach((stop) => stop());
};

/** The ids of [tracks] as a set, kept while the list stands. */
const idSets = new WeakMap<readonly { id: string }[], ReadonlySet<string>>();
function idsOf(tracks: readonly { id: string }[]): ReadonlySet<string> {
  let ids = idSets.get(tracks);
  if (!ids) {
    ids = new Set(tracks.map((track) => track.id));
    idSets.set(tracks, ids);
  }
  return ids;
}

/**
 * Whether what is in the player was started from [tracks] and is one of
 * them: a shelf's, a record's or a list's play button showing pause only
 * for its own, not for every song of its that is playing from elsewhere (27
 * Nov, Kayra). Started by a button that names itself [from], as that button
 * last played them; otherwise as the queue begins (`startsWith`), which is
 * how a song tapped on a record's own page plays the record.
 */
export function usePlayingFrom(tracks: readonly { id: string }[], from?: string): boolean {
  return useSyncExternalStore(watchPlaying, () => {
    const id = currentTrack.get();
    if (id == null) return false;
    const queue = queueNow.get();
    const started = startedFrom.get();
    if (from != null && started?.from === from) return started.ids.has(id) && startsWith(queue, started.ids);
    const ids = idsOf(tracks);
    return ids.has(id) && startsWith(queue, ids);
  });
}
