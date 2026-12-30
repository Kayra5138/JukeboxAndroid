import { readSetting, SETTINGS, writeSetting } from '../db/index';
import { refreshLibrary } from '../library/index';
import { createStore } from '../ui/store';
import { switchSetting } from '../ui/switchSetting';
import { syncHere } from './here';
import { syncNative } from './native';
import { linked, syncNow } from './session';
import type { SongItem } from './store';

/**
 * The computer's songs this phone does not have, and getting them (docs/sync-protocol.md
 * §8, Kayra 10 Dec: a row on the paired computer's card, a page to tick them
 * on): the list asked of the computer a page at a time over the open link,
 * what is here left out of it; those ticked fetched one after another, each
 * put at the same place under the library as it has on the computer, and
 * named by its sid from then on, so that its listens, lists and hearts find
 * it. Held here and not by the page, so that leaving the page does not stop
 * what is being fetched.
 */

/** What is known of the computer's songs this phone lacks: null until asked, the list once it came. */
export type There = { state: 'asking' } | { state: 'known'; songs: SongItem[] } | { state: 'failed' };

export const songsThere = createStore<There | null>(null);

/** How the fetching goes: the songs ticked, how many are in, which one is coming and how far, and those that would not come. */
export type Fetching = { all: SongItem[]; done: number; current: string | null; bytes: number; failed: string[] };

export const fetching = createStore<Fetching | null>(null);

/** Those of the last fetching that would not come. */
let fetchedNot: string[] = [];

/** How long a file's next chunk is waited for. */
const WAIT_MS = 60_000;

/** How long a page of the list is waited for: a computer whose Jukebox does not know the question says nothing at all. */
const PAGE_WAIT_MS = 30_000;

let pageWanted: ((frame: { items?: SongItem[]; next?: number | null }) => void) | null = null;

/** A page of the list, from the link (`session.ts`). */
export function songsArrived(frame: { items?: SongItem[]; next?: number | null }): void {
  pageWanted?.(frame);
}

function askPage(from: number): Promise<{ items: SongItem[]; next: number | null }> {
  const native = syncNative;
  if (!native) return Promise.reject(new Error('no sync'));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pageWanted = null;
      reject(new Error('timeout'));
    }, PAGE_WAIT_MS);
    pageWanted = (frame) => {
      clearTimeout(timer);
      pageWanted = null;
      resolve({ items: Array.isArray(frame.items) ? frame.items : [], next: frame.next ?? null });
    };
    void native.syncSendAsync(JSON.stringify({ t: 'songs?', from })).then((sent) => {
      if (!sent) {
        clearTimeout(timer);
        pageWanted = null;
        reject(new Error('closed'));
      }
    });
  });
}

/** The computer [id] asked for its songs, and those this phone lacks kept in `songsThere`. A link is opened where none is. */
export async function lookThere(id: string): Promise<void> {
  const store = syncHere();
  if (!store) return;
  songsThere.set({ state: 'asking' });
  try {
    if (!linked()) await syncNow(id);
    const all: SongItem[] = [];
    let from: number | null = 0;
    while (from != null) {
      const page = await askPage(from);
      all.push(...page.items);
      from = page.next;
    }
    songsThere.set({ state: 'known', songs: store.lacking(all) });
  } catch (error) {
    console.log(`sync: the computer's songs not had: ${String(error)}`);
    songsThere.set({ state: 'failed' });
  }
}

/** One file from the computer, a song by its sid or a picture by its hash, whole and checked; false where it would not come. */
function fetchOne(field: 'sid' | 'hash', key: string): Promise<boolean> {
  const native = syncNative;
  if (!native) return Promise.resolve(false);
  return new Promise((resolve) => {
    let timer = setTimeout(() => finish(false), WAIT_MS);
    const heard = native.addListener('onSyncFile', (event) => {
      if (event.key !== key) return;
      clearTimeout(timer);
      if (event.state === 'coming') {
        const now = fetching.get();
        if (now && field === 'sid') fetching.set({ ...now, bytes: event.bytes ?? 0 });
        timer = setTimeout(() => finish(false), WAIT_MS);
      } else finish(event.state === 'got');
    });
    const finish = (got: boolean) => {
      clearTimeout(timer);
      heard.remove();
      resolve(got);
    };
    void native.syncFetchAsync(field, key).then((sent) => {
      if (!sent) finish(false);
    });
  });
}

/**
 * [songs] fetched from the computer one after another and put in the
 * library: each at its place under the library's root as it is under the
 * computer's (§8.1). Answers how many came; those that did not are in
 * `fetching`'s failed.
 */
export async function fetchSongs(id: string, songs: SongItem[]): Promise<number> {
  const native = syncNative;
  const store = syncHere();
  if (!native || !store || fetching.get() != null || songs.length === 0) return 0;
  fetching.set({ all: songs, done: 0, current: null, bytes: 0, failed: [] });
  const root = (readSetting(SETTINGS.libraryRoot) ?? 'Music').replace(/^\/+|\/+$/g, '');
  let got = 0;
  try {
    if (!linked()) await syncNow(id);
    for (const item of songs) {
      fetching.set({ ...fetching.get()!, current: item.sid, bytes: native.syncHeld(item.sid) });
      let placed: string | null = null;
      if (linked() && (await fetchOne('sid', item.sid))) {
        // At its place there under the library's root; a tape in this phone's own tapes folder.
        const place = store.placeOf(item);
        const slash = place.lastIndexOf('/');
        const folder = [root, slash > 0 ? place.slice(0, slash) : ''].filter(Boolean).join('/');
        const filename = place.slice(slash + 1);
        placed = await native.syncPlaceSongAsync(item.sid, folder, filename).catch((error: unknown) => {
          console.warn('A song from the computer could not be put in the library.', error);
          return null;
        });
      }
      const now = fetching.get()!;
      if (placed) {
        store.received(item, placed);
        got += 1;
        fetching.set({ ...now, done: now.done + 1, current: null, bytes: 0 });
      } else {
        fetching.set({ ...now, done: now.done + 1, current: null, bytes: 0, failed: [...now.failed, item.sid] });
      }
    }
  } finally {
    const there = songsThere.get();
    const left = fetching.get()?.failed ?? [];
    if (there?.state === 'known') {
      const came = new Set(songs.map((one) => one.sid).filter((sid) => !left.includes(sid)));
      songsThere.set({ state: 'known', songs: there.songs.filter((one) => !came.has(one.sid)) });
    }
    fetchedNot = fetching.get()?.failed ?? [];
    fetching.set(null);
    // The new songs read into the library, and what waited for them made real at a sync.
    await refreshLibrary(true).catch(() => {});
    if (got > 0) void syncNow(id).catch(() => {});
  }
  return got;
}

let fetchingPictures = false;

/**
 * The pictures what arrived named and this phone has not got (a cover or a
 * list's picture of the computer's), fetched by their hash one after another
 * over the open link and kept with the app's covers; then made the songs'
 * and lists' they are. Answers whether any came.
 */
export async function fetchPictures(): Promise<boolean> {
  const native = syncNative;
  const store = syncHere();
  if (!native || !store || fetchingPictures || !linked()) return false;
  const hashes = store.picturesWanted();
  if (hashes.length === 0) return false;
  fetchingPictures = true;
  let got = 0;
  try {
    for (const hash of hashes) {
      if (!linked()) break;
      if (!(await fetchOne('hash', hash))) continue;
      const uri = await native.syncPlacePictureAsync(hash).catch(() => null);
      if (uri) {
        store.pictureReceived(hash, uri);
        got += 1;
      }
    }
  } finally {
    fetchingPictures = false;
  }
  return got > 0;
}

/** Whether the computer's new songs and tapes come by themselves (§8.2b; 11 Dec, Kayra): on unless turned off on Settings › Sync. */
export const autoFetch = switchSetting(SETTINGS.syncAutoFetch, true);

/** When this phone and the computer [id] first met, written at the first sync with it there is a record of; what is new is told by it. */
export function metWith(id: string): number {
  const key = `${SETTINGS.syncMet}:${id}`;
  const kept = Number(readSetting(key));
  if (kept > 0) return kept;
  const now = Date.now();
  writeSetting(key, String(now));
  return now;
}

/** How often each song brought by itself would not come: one that failed twice is left to the page. */
const failures = new Map<string, number>();

/**
 * The computer's songs and tapes that came into its library after the two
 * met and are not here, brought by themselves one after another over the
 * open link (§8.2b), where that is on; nothing said unless they came. Asked
 * after each sync, and as the computer's word arrives on the open link.
 */
export async function bringNew(id: string): Promise<void> {
  const store = syncHere();
  if (!store || !autoFetch.isOn() || fetching.get() != null || !linked()) return;
  const songs = store.newThere(id, metWith(id)).filter((song) => (failures.get(song.sid) ?? 0) < 2);
  if (songs.length === 0) return;
  const before = new Set(songs.map((song) => song.sid));
  const got = await fetchSongs(id, songs);
  for (const sid of fetchedNot) if (before.has(sid)) failures.set(sid, (failures.get(sid) ?? 0) + 1);
  if (got > 0) console.log(`sync: ${got} new from the computer, by themselves`);
}

const askedPictures = new Set<string>();

/**
 * One picture of the computer's by its hash, fetched where it is not here
 * (the cover of what it plays, for the strip that shows it): once a run for
 * each. Answers its address here once it is, or null.
 */
export async function fetchPicture(hash: string): Promise<string | null> {
  const native = syncNative;
  const store = syncHere();
  if (!native || !store) return null;
  const held = store.pictureOf(hash);
  if (held) return held;
  if (askedPictures.has(hash) || !linked()) return null;
  askedPictures.add(hash);
  if (!(await fetchOne('hash', hash))) return null;
  const uri = await native.syncPlacePictureAsync(hash).catch(() => null);
  if (uri) store.pictureReceived(hash, uri);
  return uri;
}
