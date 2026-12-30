import { AppState } from 'react-native';

import JukeboxAudio from '../../../modules/jukebox-audio/index.ts';
import { rowsWritten, settingsChangedElsewhere } from '../db/index';
import { afterSynced } from '../filetags/auto';
import { libraryState, readLibrary, refreshLibrary, subscribeLibrary } from '../library/index';
import { trimsChanged } from '../library/trims';
import { after } from '../metadata/http';
import { listsChanged } from '../playlists/listEvents';
import { schedulePodcasts } from '../podcasts/background';
import { dropWaiting } from '../podcasts/refresh';
import { marksChanged } from '../tapes/marks';
import { refreshTapePlaces } from '../tapes/places';
import { bringNew, fetchPictures, metWith, songsArrived } from './files';
import { syncHere } from './here';
import { handingOver, heardLive, startLive } from './live';
import { GAP, type Entry, type Vector } from './log';
import { syncNative } from './native';
import type { SongItem, SyncStore } from './store';

/** How long a sync waits on the computer at each step before it is let go, in milliseconds. */
const GIVEN_MS = 30_000;

/** The most entries one `ops` frame carries (§6). */
const BATCH = 500;

/** Well inside a frame's mebibyte, for a batch of long entries. */
const BATCH_BYTES = 900_000;

/** How often, while the link stays open, what changed here is logged and sent. */
const LIVE_EVERY_MS = 30_000;

/** How many of those looks are passed over at most, with nothing seen to change, before one is made all the same: five minutes' worth. */
const PASSED_AT_MOST = 9;

/** How long after the computer's last entries arrive on an open link they are made real: they come in bursts. */
const SETTLE_MS = 500;

/**
 * What was changed here since the last sync logged, before anything that
 * arrived is made real: made real first, a change here would be written over
 * by the computer's before it was ever seen, even one the computer made
 * earlier. Logged first, the later of the two wins.
 */
async function logHere(store: SyncStore, id: string): Promise<void> {
  // The songs new since the two met named, so that the computer brings them by itself (§8.2b).
  await store.nameNew(metWith(id));
  // What both knew before they met joined, and what was made twice of it mended.
  await store.joinKnown();
  if (store.mendTwice()) {
    listsChanged();
    marksChanged();
  }
  store.logSettings();
  await store.logLists();
  await store.logAsideAndTags();
  await store.logTrims();
  await store.logTapes();
  await store.logEdits();
  await store.logCovers();
  await store.logFoundCovers();
  await store.logLyrics();
}

/** What the last look at what changed here went by, and how many have been passed over since. */
let looked: { id: string; rows: number; library: unknown; places: string } | null = null;
let passed = 0;

/**
 * {@link logHere} on a link that stays open, passed over where nothing can
 * have changed: it goes through the whole library, and every half minute with
 * nothing new was a hitch for as long as the two were linked. What it reads
 * is the database, the library as last read and where the tapes were left.
 * The covers of downloads and the files of pictures say nothing when they
 * change, and for them it is done every so often whatever these say.
 *
 * Weighed before the look and not after: what is changed while it goes on may
 * have been missed by it, and is then found by the next. One that logged
 * something is followed by one more that finds nothing.
 */
async function logIfChanged(store: SyncStore, id: string): Promise<void> {
  const state = libraryState();
  const now = {
    id,
    rows: rowsWritten(),
    library: state.kind === 'library' ? state.tracks : null,
    places: JSON.stringify((await JukeboxAudio.getTapePlacesAsync?.()) ?? {}),
  };
  const same = looked != null && looked.id === id && looked.rows === now.rows && looked.library === now.library && looked.places === now.places;
  if (same && passed < PASSED_AT_MOST) {
    passed += 1;
    return;
  }
  await logHere(store, id);
  looked = now;
  passed = 0;
}

/** What arrived from the computer made real, and whatever shows it told. */
async function applyThere(store: SyncStore): Promise<void> {
  const changed = store.applySettings();
  if (changed.length > 0) settingsChangedElsewhere(changed);
  if (await store.applyLists()) listsChanged();
  // Set aside and own tags are part of the library as it is read: read again.
  let library = await store.applyAsideAndTags();
  if (await store.applyTrims()) trimsChanged();
  const unfollowed: string[] = [];
  if (await store.applyTapes(unfollowed)) {
    refreshTapePlaces();
    marksChanged();
    // Shows followed or let go of on the computer: what they fetch by themselves set going or dropped, as following here does.
    for (const folder of unfollowed) void dropWaiting(folder);
    void schedulePodcasts();
  }
  const edited = await store.applyEdits();
  if (edited.length > 0) {
    library = true;
    afterSynced(edited);
  }
  if (await store.applyCovers()) library = true;
  if (await store.applyFoundCovers()) library = true;
  if (library) void refreshLibrary();
  await store.applyLyrics();
  // The pictures named and not here fetched on the open link, and what waited for them made real.
  void fetchPictures().then(async (came) => {
    if (!came) return;
    const covers = await store.applyCovers();
    const found = await store.applyFoundCovers();
    if (await store.applyLists()) listsChanged();
    if (covers || found) void refreshLibrary();
  });
}

/** Whether a link is kept open after its sync (Kayra, 10 Dec): the app in front, or music playing. */
let playing = false;
export function keepsOpen(): boolean {
  return AppState.currentState === 'active' || playing || handingOver();
}

/**
 * The connection to a paired computer, kept open after the sync it was made
 * for while the app is in front or music plays (docs/sync-protocol.md §6,
 * "During the connection"): the computer sends what it changes as it changes
 * it, made real here a moment after it arrives, and what changes here is
 * logged and sent every half minute. Let go of when the app goes to the back
 * with nothing playing, or the computer goes.
 */
type Link = {
  id: string;
  /** What the computer holds, as far as is known: its `have`, its acks and what was sent it. */
  theirs: Vector;
  /** The first sync done: from then on what arrives is made real as it arrives. */
  live: boolean;
  closed: boolean;
  /** Said whenever something arrives, for whoever is waiting on it. */
  heard: () => void;
  close: () => void;
  send: (frame: object) => Promise<boolean>;
  sendMissing: () => Promise<void>;
};

let link: Link | null = null;

/**
 * One sync with a paired computer, by hand (Settings › Sync › Sync now) or
 * when one is due (docs/sync-protocol.md §6). Over a link already open, what
 * changed here is logged and sent and what arrived made real, done once the
 * computer has all of it. Otherwise connected, each side says what it holds
 * (`have`); the computer sends what this phone lacks and says `even`. What it
 * sent is kept, its listens made real (which matches its songs to this
 * phone's, so that what is logged next names them as it does); this phone's
 * changes logged, then the computer's made real; what the computer lacks
 * sent, `even`, and the sync is done once the computer has acknowledged all
 * of it. The link then stays open where `keepsOpen` says.
 *
 * Answers how many of the computer's listens were written into the history.
 */
export function syncNow(id: string): Promise<number> {
  // One sync at a time, as the native side holds one connection: a second asked for meanwhile is the one under way.
  if (running) return running;
  const sync = (link && !link.closed && link.id === id ? catchUp(link) : syncOnce(id)).finally(() => {
    if (running === sync) running = null;
  });
  running = sync;
  return sync;
}

let running: Promise<number> | null = null;

/** Whether a sync is under way, from a button or by itself. */
export function syncing(): boolean {
  return running != null;
}

/** Whether a link to a computer is open now. */
export function linked(): boolean {
  return link != null && !link.closed;
}

/** Waits until [ready] is true, asked again each time something arrives; fails after a while with nothing arriving. */
function until(open: Link, ready: () => boolean): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ready()) return resolve();
    const late = () => reject(new Error('timeout'));
    // Kept behind the screen too: a computer gone silent would otherwise hold a sync there for good, and every one after it.
    let callOff = after(GIVEN_MS, late);
    const before = open.heard;
    open.heard = () => {
      before();
      if (open.closed) {
        callOff();
        open.heard = before;
        reject(new Error('closed'));
      } else if (ready()) {
        callOff();
        open.heard = before;
        resolve();
      } else {
        callOff();
        callOff = after(GIVEN_MS, late);
      }
    };
  });
}

/** A sync over the link already open: this phone's changes logged, what arrived made real, and all of it sent. */
async function catchUp(open: Link): Promise<number> {
  const store = syncHere();
  const native = syncNative;
  if (!store || !native) throw new Error('no sync');
  const written = await store.applyWaiting();
  await logHere(store, open.id);
  await applyThere(store);
  await open.sendMissing();
  await until(open, () => Object.entries(store.log.vector()).every(([device, seq]) => (open.theirs[device] ?? 0) >= seq));
  native.syncDone(open.id, Date.now());
  return written;
}

async function syncOnce(id: string): Promise<number> {
  const native = syncNative;
  const store = syncHere();
  if (!native || !store) throw new Error('no sync');
  link?.close();

  const theirs: Vector = {};
  const raise = (device: string, seq: number) => {
    theirs[device] = Math.max(theirs[device] ?? 0, seq);
  };
  const send = (frame: object) => native.syncSendAsync(JSON.stringify(frame));
  const began = Date.now();
  const state = { heardEven: false, sentEven: false, written: 0, finishing: false };
  let settling: ReturnType<typeof setTimeout> | null = null;
  let every: ReturnType<typeof setInterval> | null = null;

  const open: Link = {
    id,
    theirs,
    live: false,
    closed: false,
    heard: () => {},
    close: () => {
      if (open.closed) return;
      open.closed = true;
      if (settling) clearTimeout(settling);
      if (every) clearInterval(every);
      frames.remove();
      states.remove();
      if (link === open) link = null;
      native.syncClose();
      open.heard();
    },
    send,
    /** Everything the computer lacks, in batches. */
    sendMissing: async () => {
      for (;;) {
        const missing = store.log.missing(theirs, BATCH);
        if (missing.length === 0) return;
        const batch: Entry[] = [];
        let bytes = 0;
        for (const entry of missing) {
          const size = JSON.stringify(entry).length;
          if (batch.length > 0 && bytes + size > BATCH_BYTES) break;
          bytes += size;
          batch.push(entry);
        }
        batch.forEach((entry) => raise(entry.d, entry.s));
        await send({ t: 'ops', ops: batch });
      }
    },
  };
  link = open;

  /** The computer even: what it sent made real, this phone's own logged and sent, and even said back. */
  const finish = async () => {
    if (state.finishing) return;
    state.finishing = true;
    // Each step timed into the log, for a sync that takes longer than it should.
    let since = began;
    const took = (step: string) => {
      const now = Date.now();
      console.log(`sync: ${step} ${now - since} ms`);
      since = now;
    };
    took('connected and received');
    /*
      Run with no screen, nothing has read the library yet: when a song came
      into it is known only from there, and a new song told of without it is
      never brought by the computer, being told of once.
    */
    if (libraryState().kind !== 'library') {
      await readLibrary().catch(() => []);
      took('library read');
    }
    state.written += await store.applyWaiting();
    took('listens applied');
    await logHere(store, id);
    took('this phone logged');
    await applyThere(store);
    took('the computer’s applied');
    await open.sendMissing();
    took('sent');
    await send({ t: 'even' });
    state.sentEven = true;
  };

  /** What arrived on the open link made real, a moment after the last of a burst. */
  const settleSoon = () => {
    if (settling) clearTimeout(settling);
    settling = setTimeout(() => {
      settling = null;
      if (running || open.closed) return settleSoon();
      void store
        .applyWaiting()
        .then(() => applyThere(store))
        .then(() => bringNew(id))
        .catch((error: unknown) => console.warn('What the computer sent could not be made real.', error));
    }, SETTLE_MS);
  };

  const heard = async (frame: { t?: string; v?: Vector; ops?: Entry[]; from?: number; sid?: string; hash?: string }) => {
    if (frame.t === 'songs?') {
      // The computer looking for the songs it lacks: a page of those this phone has (§8.1).
      const page = await store.songsPage(Math.max(0, Math.floor(frame.from ?? 0)));
      await send({ t: 'songs', items: page.items, next: page.next });
      // The songs named for it go with it, not half a minute later.
      if (open.live) await open.sendMissing();
    } else if (frame.t === 'get' && typeof frame.sid === 'string') {
      // A song's file, sent from the native side in chunks while the link carries on (§8.2).
      const track = store.fileOf(frame.sid);
      if (!track || !native.syncServe('sid', frame.sid, `content://media/external/audio/media/${track}`, Math.max(0, frame.from ?? 0)))
        await send({ t: 'no', sid: frame.sid, why: 'not here' });
    } else if (frame.t === 'now' || frame.t === 'do' || frame.t === 'given' || frame.t === 'pong' || frame.t === 'latency' || (frame.t === 'no' && !frame.sid && !frame.hash)) {
      // What plays on either side, and handing it over (§7): see `live.ts`.
      await heardLive(frame as Record<string, unknown>);
    } else if (frame.t === 'songs') {
      // A page of the computer's songs, asked for by `files.ts`.
      songsArrived(frame as { items?: SongItem[]; next?: number | null });
    } else if (frame.t === 'get' && typeof frame.hash === 'string') {
      // A picture by its hash: a cover or a list's picture this phone chose (§8.2).
      const picture = store.pictureOf(frame.hash);
      if (!picture || !native.syncServe('hash', frame.hash, picture, Math.max(0, frame.from ?? 0)))
        await send({ t: 'no', hash: frame.hash, why: 'no such picture' });
    } else if (frame.t === 'have') {
      for (const [device, seq] of Object.entries(frame.v ?? {})) raise(device, seq);
      // A new round begun by the computer on the open link (§6): where this phone stands, what it lacks, and even.
      if (open.live) {
        await send({ t: 'have', v: store.log.vector() });
        await open.sendMissing();
        await send({ t: 'even' });
      }
    } else if (frame.t === 'ops' && Array.isArray(frame.ops)) {
      // A hole in what came: nothing of it taken, and where this phone stands said again, for the computer to start from.
      if (store.take(frame.ops) === GAP) await send({ t: 'have', v: store.log.vector() });
      else {
        for (const entry of frame.ops) raise(entry.d, entry.s);
        await send({ t: 'ack', v: store.log.vector() });
        if (open.live) settleSoon();
      }
    } else if (frame.t === 'ack') {
      for (const [device, seq] of Object.entries(frame.v ?? {})) raise(device, seq);
    } else if (frame.t === 'even') {
      state.heardEven = true;
      await finish();
    }
    open.heard();
  };

  // One frame at a time, each answered before the next is looked at.
  let line = Promise.resolve();
  const frames = native.addListener('onSyncFrame', (event) => {
    if (event.id !== id) return;
    let frame: { t?: string };
    try {
      frame = JSON.parse(event.json) as { t?: string };
    } catch {
      return;
    }
    line = line.then(() => heard(frame)).catch((error: unknown) => {
      console.warn('sync: a frame from the computer went wrong', error);
      open.close();
    });
  });
  const states = native.addListener('onSyncState', (event) => {
    if (event.id !== id || event.state === 'open') return;
    const wasLive = open.live;
    open.close();
    // Gone from under a link that was to stay open (the computer restarted, the Wi-Fi went for a moment): made again by itself.
    if (wasLive) againSoon(id);
  });

  const settled = () => state.heardEven && state.sentEven && Object.entries(store.log.vector()).every(([device, seq]) => (theirs[device] ?? 0) >= seq);

  try {
    await native.syncConnectAsync(id);
    console.log(`sync: connected ${Date.now() - began} ms`);
    await send({ t: 'have', v: store.log.vector() });
    await until(open, settled);
  } catch (error) {
    open.close();
    throw error;
  }
  console.log(`sync: done in ${Date.now() - began} ms`);
  native.syncDone(id, Date.now());
  // When the two first met, written at the first sync after it was kept at all: what is new from then on comes by itself.
  metWith(id);

  if (!keepsOpen()) {
    open.close();
    return state.written;
  }
  open.live = true;
  void bringNew(id);
  const stopLive = startLive(id, send, () => open.sendMissing());
  // Songs come into the library while the link is open: named and sent a moment later, for the computer to bring (§8.2b).
  let named: ReturnType<typeof setTimeout> | null = null;
  const library = subscribeLibrary(() => {
    if (named) clearTimeout(named);
    named = setTimeout(() => {
      if (running || open.closed) return;
      void store
        .nameNew(metWith(id))
        .then((count) => (count > 0 ? open.sendMissing() : undefined))
        .catch(() => {});
    }, SETTLE_MS * 4);
  });
  const leave = open.close;
  open.close = () => {
    stopLive();
    library();
    if (named) clearTimeout(named);
    leave();
  };
  // What changed here, logged and sent now and then while the link is open.
  every = setInterval(() => {
    if (running || open.closed) return;
    void logIfChanged(store, id)
      .then(() => open.sendMissing())
      .catch((error: unknown) => console.warn('What changed here could not be sent.', error));
  }, LIVE_EVERY_MS);
  return state.written;
}

/*
  The link let go of as the app goes to the back with nothing playing, and
  kept while music plays: followed here rather than asked of the player, so
  that a sync begun with the app in front knows when it is no longer wanted.
*/
JukeboxAudio.addListener('onPlaybackStateChange', (event: { isPlaying: boolean }) => {
  playing = event.isPlaying;
  // Paused by a hand-over: let go of once it is done, not before where it paused has gone.
  if (handingOver()) setTimeout(() => !keepsOpen() && link?.close(), 6_000);
  else if (!keepsOpen()) link?.close();
  else if (lost && !linked()) void tryAgain();
});
AppState.addEventListener('change', () => {
  if (!keepsOpen()) link?.close();
  // Back in front with the link lost: tried again at once, as well as by the waiting below.
  else if (lost && !linked()) void tryAgain();
});

/*
  A link that dropped while it was to stay open, made again by itself (the
  computer only listens and cannot reach the phone): ten seconds after, then
  longer each time up to a minute, while the app is in front or music plays.
  A sync that went through ends the waiting.
*/
const AGAIN_FIRST_MS = 10_000;
const AGAIN_MOST_MS = 60_000;
let lost: string | null = null;
let againIn = AGAIN_FIRST_MS;
let againTimer: ReturnType<typeof setTimeout> | null = null;

function againSoon(id: string): void {
  lost = id;
  if (againTimer) clearTimeout(againTimer);
  againTimer = setTimeout(() => void tryAgain(), againIn);
  againIn = Math.min(againIn * 2, AGAIN_MOST_MS);
}

async function tryAgain(): Promise<void> {
  const id = lost;
  if (againTimer) clearTimeout(againTimer);
  againTimer = null;
  if (!id || linked() || !keepsOpen()) return;
  if (running) return againSoon(id);
  try {
    await syncNow(id);
    lost = null;
    againIn = AGAIN_FIRST_MS;
  } catch (error) {
    console.log(`sync: link to ${id} not made again yet: ${String(error)}`);
    againSoon(id);
  }
}
