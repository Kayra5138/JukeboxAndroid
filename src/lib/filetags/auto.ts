import { AppState } from 'react-native';
import { useSyncExternalStore } from 'react';

import { readMetadata } from '../db/metadata.ts';
import { readSetting, SETTINGS, whenChangedElsewhere, writeSetting } from '../db/index.ts';
import { findTrack } from '../media/library.ts';
import { withMetadata } from '../media/merge.ts';
import { currentTrackId } from '../player/nowPlaying.ts';
import { createStore } from '../ui/store.ts';
import { canWriteFiles, writeToFiles, type Outcome } from './index.ts';
import { tags } from './native.ts';

/**
 * Details written into the files without a button for it, where somebody
 * has said so: two settings, both off unless switched on.
 *
 *  - What somebody saves about a track — on its details, or for several at
 *    once — goes into the file as Save is pressed. Somebody is there, so
 *    the system may ask, and does, as the button would have.
 *  - What a lookup finds goes into the file once it is found, for a track
 *    the lookup matched and nobody has edited. Lookups run in the
 *    background, with the screen locked as often as not, where nothing can
 *    be asked. So Jukebox's own files, its downloads, which it may change
 *    without asking, are written at once; the rest wait, and are asked
 *    about together the next time the app is in front.
 *
 * Nothing makes the system stop asking about the others. Media management
 * would, but only for an app that may also see where photos were taken,
 * which Android 13 and later give only to apps that may read the photos:
 * not a thing for a music player to ask for. Tried, and taken out again.
 *
 * A track playing is never written, the player is reading it; it waits for
 * the next time.
 */

const on = (key: string) => {
  const store = createStore(false);
  let loaded = false;
  const get = (): boolean => {
    if (!loaded) {
      loaded = true;
      try {
        store.set(readSetting(key) === 'true');
      } catch {
        // Off, as on a new install.
      }
    }
    return store.get();
  };
  const set = (value: boolean) => {
    loaded = true;
    store.set(value);
    writeSetting(key, value ? 'true' : 'false');
  };
  // Turned on the computer (a sync): read again.
  whenChangedElsewhere([key], () => {
    loaded = false;
    get();
  });
  return { get, set, subscribe: store.subscribe };
};

const edits = on(SETTINGS.writeEdits);
const lookups = on(SETTINGS.writeLookups);

export const writeEditsOn = edits.get;
export const writeLookupsOn = lookups.get;
export const useWriteEdits = (): boolean => useSyncExternalStore(edits.subscribe, edits.get);
export const useWriteLookups = (): boolean => useSyncExternalStore(lookups.subscribe, lookups.get);
export const setWriteEdits = edits.set;

export function setWriteLookups(value: boolean): void {
  lookups.set(value);
  if (!value) keepWaiting([]);
}

/**
 * Writes what was just saved for [trackIds] into their files, where that
 * setting is on. Answers what became of each, or null where nothing was
 * tried: the setting off, the phone unable, or the system's question
 * answered no.
 */
export async function afterSaved(trackIds: readonly string[]): Promise<Outcome[] | null> {
  if (!edits.get() || !canWriteFiles() || trackIds.length === 0) return null;
  const tracks = await shown(trackIds);
  if (tracks.length === 0) return null;
  return writeToFiles(tracks, { playingId: currentTrackId() });
}

function readWaiting(): string[] {
  try {
    const kept: unknown = JSON.parse(readSetting(SETTINGS.writeWaiting) ?? '[]');
    return Array.isArray(kept) ? kept.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function keepWaiting(ids: readonly string[]): void {
  writeSetting(SETTINGS.writeWaiting, JSON.stringify([...new Set(ids)]));
}

/** How long after the last track a lookup found the files are written: a run finds one every few seconds. */
const SETTLE_MS = 4_000;
/** And how long after it the others are asked about, so that a run going on in front is asked about once, at its end. */
const ASK_AFTER_MS = 20_000;

let soon: ReturnType<typeof setTimeout> | null = null;
let later: ReturnType<typeof setTimeout> | null = null;
let working: Promise<void> | null = null;

/**
 * Says a lookup has saved what it found for [trackIds]. Where that setting
 * is on, they are written into their files shortly: see above.
 */
export function afterLookedUp(trackIds: readonly string[]): void {
  if (!lookups.get() || !canWriteFiles() || trackIds.length === 0) return;
  try {
    keepWaiting([...readWaiting(), ...trackIds]);
  } catch {
    return;
  }
  if (soon) clearTimeout(soon);
  soon = setTimeout(() => void settle(false), SETTLE_MS);
  if (later) clearTimeout(later);
  later = setTimeout(() => void settle(true), ASK_AFTER_MS);
}

/** The tracks waiting, each as the library shows it, where a lookup matched it and nobody has edited it since. */
async function shown(trackIds: readonly string[]): Promise<ReturnType<typeof withMetadata>> {
  const found = await Promise.all(trackIds.map((id) => findTrack(id).catch(() => null)));
  return withMetadata(found.filter((track) => track != null));
}

/**
 * Writes what is waiting. Jukebox's own files always; the others only with
 * [ask], and with the app in front, where the system may put its question.
 */
function settle(ask: boolean): Promise<void> {
  if (working) return working.then(() => settle(ask));
  /*
    Let go of in a callback and not at the end of the work itself: work that
    finds nothing to do ends before it has been handed back, and let go of
    there it would be let go of before it was held, and held for good.
  */
  const task = writeWaiting(ask).finally(() => {
    if (working === task) working = null;
  });
  working = task;
  return task;
}

async function writeWaiting(ask: boolean): Promise<void> {
  try {
    if (!lookups.get() || !canWriteFiles()) return;
    const waiting = readWaiting();
    if (waiting.length === 0) return;
    // Only what a lookup matched: a row somebody edited is theirs to write, and a miss says nothing.
    const matched = waiting.filter((id) => readMetadata(id)?.status === 'matched');
    const owned = new Set(await (tags?.ownedAsync?.(matched) ?? Promise.resolve([] as string[])));
    const front = AppState.currentState === 'active';
    const playing = currentTrackId();
    const now = matched.filter((id) => owned.has(id) && id !== playing);
    const asked = ask && front ? matched.filter((id) => !owned.has(id) && id !== playing) : [];
    const left = new Set(waiting.filter((id) => matched.includes(id)));

    if (now.length > 0) {
      const outcomes = await writeToFiles(await shown(now), {
        playingId: playing,
        unasked: true,
      });
      for (const outcome of outcomes ?? []) if (finished(outcome)) left.delete(outcome.id);
    }
    if (asked.length > 0) {
      const outcomes = await writeToFiles(await shown(asked), {
        playingId: playing,
      });
      // No is an answer: they are not asked about again until a lookup finds something new for them.
      if (outcomes == null) for (const id of asked) left.delete(id);
      for (const outcome of outcomes ?? []) if (finished(outcome)) left.delete(outcome.id);
    }
    keepWaiting([...left]);
  } catch (error) {
    console.warn('What lookups found could not be written into the files.', error);
  }
}

/** Whether a file is done with: written, already so, or never to be. Only a track that was playing waits. */
function finished(outcome: Outcome): boolean {
  return !(outcome.result.status === 'skipped' && outcome.result.why === 'playing');
}

/*
  Songs edited on the computer, brought by a sync: written into their files
  as an edit made here would be, where that setting is on, all of them with
  one question from the system, asked with the app in front (9 Dec, Kayra:
  one consent, not one a song). Those not written yet wait under
  `files:writeSynced` for the next time.
*/
function readSynced(): string[] {
  try {
    const kept: unknown = JSON.parse(readSetting(SETTINGS.writeSynced) ?? '[]');
    return Array.isArray(kept) ? kept.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

let writingSynced: Promise<void> | null = null;

/** Says a sync has written the computer's edits of [trackIds]; where edits go into the files, they are written. */
export function afterSynced(trackIds: readonly string[]): void {
  if (!edits.get() || !canWriteFiles() || trackIds.length === 0) return;
  writeSetting(SETTINGS.writeSynced, JSON.stringify([...new Set([...readSynced(), ...trackIds])]));
  if (AppState.currentState === 'active') void writeSynced();
}

function writeSynced(): Promise<void> {
  if (writingSynced) return writingSynced;
  const task = (async () => {
    const waiting = readSynced();
    if (waiting.length === 0 || !edits.get() || !canWriteFiles()) return;
    const playing = currentTrackId();
    const now = waiting.filter((id) => id !== playing);
    const outcomes = await writeToFiles(await shown(now), { playingId: playing });
    const left = new Set(waiting);
    // No is an answer, as for a lookup's: not asked again until the computer edits them again.
    if (outcomes == null) for (const id of now) left.delete(id);
    for (const outcome of outcomes ?? []) if (finished(outcome)) left.delete(outcome.id);
    writeSetting(SETTINGS.writeSynced, JSON.stringify([...left]));
  })()
    .catch((error: unknown) => console.warn('The computer’s edits could not be written into the files.', error))
    .finally(() => {
      writingSynced = null;
    });
  writingSynced = task;
  return task;
}

/*
  The app coming to the front is when the files that need asking are asked
  about, and when the ones written while it was away are caught up on.
*/
AppState.addEventListener('change', (state) => {
  if (state === 'active' && lookups.get()) void settle(true);
  if (state === 'active' && edits.get()) void writeSynced();
});

/*
  A track fetched to complete a record takes the record into its file as
  well, its names, number, disc, year and genre as the record spells them
  (13 Dec, Kayra, asked on the computer: such songs stood outside their
  record wherever only the file was read). Always, with no setting: the
  file is Jukebox's own download, being finished, and changed without
  asking. Each waits under `files:writePlaced` until its file is in the
  library and is not playing, a few days at most; a file that is not
  Jukebox's own, or a track whose row is no longer the record's, is let go.
*/
type Placed = [id: string, since: number];

/** How long a filed download waits for its file before it is given up. */
const PLACED_WAIT_MS = 3 * 24 * 60 * 60 * 1000;
/** How soon it is tried again while something waits: the library reads a new file within seconds. */
const PLACED_AGAIN_MS = 15_000;

function readPlaced(): Placed[] {
  try {
    const kept: unknown = JSON.parse(readSetting(SETTINGS.writePlaced) ?? '[]');
    return Array.isArray(kept)
      ? kept.filter((one): one is Placed => Array.isArray(one) && typeof one[0] === 'string' && typeof one[1] === 'number')
      : [];
  } catch {
    return [];
  }
}

let placedAgain: ReturnType<typeof setTimeout> | null = null;
let writingPlaced: Promise<void> | null = null;

/** Says [trackIds] were filed under a record they were fetched for: their files take its details shortly. */
export function afterPlaced(trackIds: readonly string[]): void {
  if (!canWriteFiles() || trackIds.length === 0) return;
  try {
    const now = Date.now();
    const kept = readPlaced().filter(([id]) => !trackIds.includes(id));
    writeSetting(SETTINGS.writePlaced, JSON.stringify([...kept, ...trackIds.map((id): Placed => [id, now])]));
  } catch {
    return;
  }
  void writePlaced();
}

/**
 * The downloads filed under a record before files took its details, given
 * once: [trackIds] are every such download still in the queue's history.
 */
export function placedBefore(trackIds: readonly string[]): void {
  try {
    if (readSetting(SETTINGS.writePlacedBefore) === 'true' || !canWriteFiles()) return;
    writeSetting(SETTINGS.writePlacedBefore, 'true');
  } catch {
    return;
  }
  afterPlaced(trackIds);
}

/** What waits written, where it can be now; tried again a while later for what cannot yet. */
export function writePlaced(): Promise<void> {
  if (writingPlaced) return writingPlaced;
  const task = (async () => {
    try {
      if (!canWriteFiles()) return;
      const waiting = readPlaced().filter(([, since]) => Date.now() - since < PLACED_WAIT_MS);
      if (waiting.length === 0) {
        writeSetting(SETTINGS.writePlaced, '[]');
        return;
      }
      // Only while its row is still the record's: edited since by somebody, it is theirs to write.
      const filed = waiting.filter(([id]) => readMetadata(id)?.status === 'manual');
      const found = await shown(filed.map(([id]) => id));
      const there = new Set(found.map((track) => track.id));
      const owned = new Set(await (tags?.ownedAsync?.([...there]) ?? Promise.resolve([] as string[])));
      const playing = currentTrackId();
      const now = found.filter((track) => owned.has(track.id) && track.id !== playing);
      const done = new Set<string>();
      if (now.length > 0) {
        const outcomes = await writeToFiles(now, { playingId: playing, unasked: true });
        for (const outcome of outcomes ?? []) if (finished(outcome)) done.add(outcome.id);
      }
      // Waiting still: a file not in the library yet, or one playing; a file found and not Jukebox's own is let go.
      const left = filed.filter(([id]) => !done.has(id) && !(there.has(id) && !owned.has(id)));
      writeSetting(SETTINGS.writePlaced, JSON.stringify(left));
      if (left.length > 0 && !placedAgain) {
        placedAgain = setTimeout(() => {
          placedAgain = null;
          void writePlaced();
        }, PLACED_AGAIN_MS);
      }
    } catch (error) {
      console.warn('A record could not be written into the files of its downloads.', error);
    }
  })().finally(() => {
    if (writingPlaced === task) writingPlaced = null;
  });
  writingPlaced = task;
  return task;
}

