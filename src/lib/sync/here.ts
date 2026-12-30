import shared from '../../../data/sync-settings.json';
import JukeboxAudio from '../../../modules/jukebox-audio/index.ts';
import { db, readSetting, removeSettingOrThrow, settingsChangedElsewhere, SETTINGS, writeSetting, writeSettingOrThrow } from '../db/index.ts';
import { strings } from '../i18n/index';
import { libraryState } from '../library/index';
import { isTapeFolder } from '../tapes/rule.ts';
import { downloads } from '../youtube/native';
import { createStore } from '../ui/store.ts';
import type { SyncDb } from './log.ts';
import { syncNative } from './native.ts';
import { syncStore, type SyncStore, type Watched } from './store.ts';

/**
 * The sync's store on this phone: its database, its device id, its files'
 * fingerprints read by the native side, and the marks of what it has logged.
 * Made once, at the first sync, and kept: it holds the clock.
 */
let made: SyncStore | null = null;

const MARKS: Record<Watched, string> = {
  plays: SETTINGS.syncLoggedPlays,
  skips: SETTINGS.syncLoggedSkips,
  tapes: SETTINGS.syncLoggedTapes,
  lyrics: SETTINGS.syncLoggedLyrics,
};

/** A song's file as the media store serves it, where its id is the media store's. */
function uriOf(track: string): string | null {
  return /^\d+$/.test(track) ? `content://media/external/audio/media/${track}` : null;
}

export function syncHere(): SyncStore | null {
  const native = syncNative;
  if (!native) return null;
  if (made) return made;
  const database = db();
  const adapter: SyncDb = {
    all: <T,>(sql: string, ...params: (string | number | null)[]) => database.getAllSync<T>(sql, params),
    run: (sql, ...params) => {
      database.runSync(sql, params);
    },
    transaction: (work) => database.withTransactionSync(work),
  };
  made = syncStore(adapter, {
    me: native.syncMe().id,
    now: () => Date.now(),
    newId: () => native.syncNewId(),
    prints: async (tracks) => {
      const uris = tracks.map(uriOf);
      const read = await native.syncTailsAsync(uris.filter((uri): uri is string => uri != null));
      let at = 0;
      return uris.map((uri) => (uri ? (read[at++] ?? null) : null));
    },
    mark: (what) => Number(readSetting(MARKS[what]) ?? 0) || 0,
    // Written with the rows it marks, in their transaction: a mark kept for rows rolled back would leave them unlogged.
    setMark: (what, row) => writeSettingOrThrow(MARKS[what], String(row)),
    sharing: shared.keys as Record<string, string>,
    apart: () => apartGroups(),
    setting: readSetting,
    setSetting: (key, value) => (value == null ? removeSettingOrThrow(key) : writeSettingOrThrow(key, value)),
    favoritesName: () => strings().lists.favorites.name,
    tapePlaces: async () => (await JukeboxAudio.getTapePlacesAsync?.()) ?? {},
    bringTapePlaces: async (places) => {
      await JukeboxAudio.bringTapePlacesAsync?.(places, false);
    },
    isTape: (folder) => isTapeFolder(folder, readSetting(SETTINGS.libraryRoot) ?? 'Music'),
    pictureHashes: (uris) => native.syncPictureHashesAsync(uris),
    addedOf: (track) => addedAt().get(track) ?? null,
    downloadSleeves: async () => {
      const jobs = (await downloads?.getJobsAsync(false).catch(() => null)) ?? [];
      // The latest download of a song is the one whose picture it wears (DownloadStore.artwork); the list is newest first.
      const sleeves = new Map<string, string>();
      for (const job of jobs)
        if (job.status === 'done' && job.trackId && !sleeves.has(job.trackId)) sleeves.set(job.trackId, job.artworkUri ?? '');
      for (const [track, uri] of sleeves) if (!uri.startsWith('file://')) sleeves.delete(track);
      return [...sleeves].map(([track, uri]) => ({ track, uri }));
    },
  });
  return made;
}

/** The groups of shared settings this phone keeps apart (Settings › Sync). */
export function apartGroups(): string[] {
  try {
    const kept = JSON.parse(readSetting(SETTINGS.syncApart) ?? '[]') as unknown;
    return Array.isArray(kept) ? kept.filter((group): group is string => typeof group === 'string') : [];
  } catch {
    return [];
  }
}

/** The groups kept apart, watched: the switches on Settings › Sync. */
export const apartWatched = createStore<string[] | null>(null);

export function apartNow(): string[] {
  let now = apartWatched.get();
  if (now == null) {
    now = apartGroups();
    apartWatched.set(now);
  }
  return now;
}

/**
 * A group of shared settings kept apart on this phone, or shared again
 * (§5.2): shared again, the latest of its settings held from the computer
 * is taken, and shown at once.
 */
export function setGroupApart(group: string, apart: boolean): void {
  const next = apart ? [...new Set([...apartNow(), group])] : apartNow().filter((one) => one !== group);
  writeSetting(SETTINGS.syncApart, JSON.stringify(next));
  apartWatched.set(next);
  if (apart) return;
  const store = syncHere();
  if (!store) return;
  const changed = store.joinGroup(group);
  if (changed.length > 0) settingsChangedElsewhere(changed);
}

/** When each song came into the library, as the library last read says, kept while it is the same reading. */
let added: { tracks: unknown; at: Map<string, number> } | null = null;
function addedAt(): Map<string, number> {
  const state = libraryState();
  const tracks = state.kind === 'library' ? state.tracks : null;
  if (!added || added.tracks !== tracks) {
    const at = new Map<string, number>();
    for (const track of tracks ?? []) if (track.addedAt != null) at.set(track.id, track.addedAt);
    added = { tracks, at };
  }
  return added.at;
}
