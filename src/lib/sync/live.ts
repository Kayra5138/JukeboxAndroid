import JukeboxAudio from '../../../modules/jukebox-audio/index.ts';
import { libraryState } from '../library/index';
import { placeInSong, trimOf } from '../library/trims';
import { artworkFor } from '../media/artwork';
import { findTrack } from '../media/library';
import { trimWithin, type Trim } from '../media/trim';
import { after, repeating, sleep } from '../metadata/http';
import { queueNow } from '../player/current';
import { remotePlayer } from '../player/remote';
import type { Track } from '../types';
import { createStore } from '../ui/store';
import { fetchPicture, fetchSongs } from './files';
import { syncHere } from './here';
import { syncNative } from './native';

/**
 * What plays on each side, while the link to the computer is open
 * (docs/sync-protocol.md §7.2, §7.3; Kayra, 10–11 Dec): this phone says what
 * it plays on every change and every five seconds while it plays, the
 * computer likewise; and either takes over what the other plays, the other
 * pausing (Kayra, 9 Dec). Over here, the computer's shows as a strip over the
 * bar of what is playing ("Continue here"), and the player's options carry
 * "Continue on the computer".
 *
 * Every wait here is one of `metadata/http.ts`'s, and none a plain timer: a
 * timer of JavaScript's own stands still with the screen off, which is how
 * music is mostly played, and a start held then was never done with, so that
 * the two were no longer kept in step until the app was opened (2 Jan).
 */

/** What the computer says it plays (§7.2). */
export type ThereNow = {
  id: string;
  sid: string | null;
  pos: number;
  at: number;
  playing: boolean;
  title: string;
  artist: string | null;
  device: string;
  queue: string[];
  index: number;
  /** How long its song is, in ms, where it says (§7.2 `dur`); otherwise this phone's own song's, where it has it. */
  duration: number | null;
  /** The part of its song it plays, where it is trimmed (§5.4). */
  trim: Trim | null;
  /** The cover of what it plays where it has one of its own, by its picture's hash (§7.2), and where that picture is here. */
  coverHash: string | null;
  cover: string | null;
};

export const thereNow = createStore<ThereNow | null>(null);

/** Whether a link to the computer is open, for what offers to hand over to it. */
export const linkedNow = createStore(false);

/** How often what plays here is said while it plays. */
const EVERY_MS = 5_000;

/** The most of the queue a `now` carries, from the song playing on (§7.2). */
const WINDOW = 200;

/*
  A hand-over keeps the link open a few seconds whatever else would close it:
  given over from the back of the phone, the player paused and the link was
  let go of as an app at the back with nothing playing, before where it
  paused could be said (11 Dec, Kayra: the computer never started).
*/
const HOLD_MS = 5_000;
let heldUntil = 0;

/** Whether a hand-over going on keeps the link open now (`session.ts` asks before letting it go). */
export function handingOver(): boolean {
  return Date.now() < heldUntil;
}

/** How long the other side is given to answer a hand-over. */
const ANSWER_MS = 10_000;

type Send = (frame: object) => Promise<boolean>;

/** The link: what to send on it, and everything the computer lacks of the log, sent before a frame that names songs it may not know. */
let linked: { id: string; send: Send; sendMissing: () => Promise<void> } | null = null;
let waiting: { what: 'given' | 'now'; sid?: string; done: (frame: Record<string, unknown> | null) => void } | null = null;

/** What plays here, as a `now` says it. */
async function nowHere(): Promise<Record<string, unknown>> {
  const store = syncHere();
  const status = await JukeboxAudio.getStatusAsync();
  const queue = queueNow.get();
  const index = Math.max(0, status.index ?? 0);
  const window = queue.slice(index, index + WINDOW);
  const current = window[0];
  if (!store || !status.trackId || !current) return { t: 'now', sid: null };
  const sids = await store.sidsFor(window.map((track) => track.id));
  // Its cover by its picture's hash, where it is one of the app's own: for the computer's strip, which may not have the song (§7.2).
  const coverHash = await artworkFor(current.id)
    .then((uri) => store.hashOfPicture(uri && uri.startsWith('file://') ? uri : null))
    .catch(() => null);
  return {
    ...(coverHash ? { cover_hash: coverHash } : {}),
    t: 'now',
    sid: sids.get(current.id) ?? null,
    // In the file's time, as its length is: a trimmed song is told whole, with its trim (§5.4).
    pos: Math.round(((status.positionSec ?? 0) + (status.startsAtSec ?? 0)) * 1000),
    // How long the song is, for the other side's bar where it has not got the song (§7.2 `dur`).
    ...(current.durationSec || status.durationSec ? { dur: Math.round((current.durationSec || status.durationSec || 0) * 1000) } : {}),
    ...trimsOf(window, sids, trimPlaying(status, current)),
    at: Date.now(),
    playing: status.isPlaying === true,
    speed: status.speed ?? 1,
    queue: window.map((track) => sids.get(track.id)).filter((sid): sid is string => sid != null),
    index: 0,
    title: current.title,
    artist: current.artist ?? null,
    device: syncNative?.syncMe().name ?? '',
  };
}

/** The trim a frame says [sid] has (§5.4 `trims`), or null. */
function trimSaid(trims: unknown, sid: string | null): Trim | null {
  const said = sid && trims && typeof trims === 'object' ? (trims as Record<string, { from?: unknown; to?: unknown } | null>)[sid] : null;
  return typeof said?.from === 'number' ? { from: said.from, to: typeof said.to === 'number' ? said.to : null } : null;
}

/** The trim the song playing was started with, as the player has it: one changed since holds from its next start. */
function trimPlaying(status: { startsAtSec?: number; durationSec?: number | null }, track: Track): Trim | null {
  if (!status.durationSec) return trimWithin(trimOf(track.id), track.durationSec * 1000);
  const from = Math.round((status.startsAtSec ?? 0) * 1000);
  const to = from + Math.round(status.durationSec * 1000);
  // The library's length and the player's are not the same to the millisecond: an end that near the file's is the file's.
  return trimWithin({ from, to: to < track.durationSec * 1000 - 250 ? to : null }, track.durationSec * 1000);
}

/** The trims of the songs named, by sid, where any has one (§5.4 `trims`); [playing] for the first. */
function trimsOf(tracks: Track[], sids: ReadonlyMap<string, string>, playing: Trim | null): { trims?: Record<string, Trim> } {
  const trims: Record<string, Trim> = {};
  for (const [at, track] of tracks.entries()) {
    const sid = sids.get(track.id);
    // The first is the one playing.
    const trim = at === 0 ? playing : trimWithin(trimOf(track.id), track.durationSec * 1000);
    if (sid && trim) trims[sid] = trim;
  }
  return Object.keys(trims).length > 0 ? { trims } : {};
}

async function sayNow(): Promise<void> {
  const open = linked;
  if (!open) return;
  const now = await nowHere();
  // The songs it names, named in the log first and sent before it, so that the computer knows every one as it reads it (11 Dec: three left out).
  await open.sendMissing().catch(() => {});
  await open.send(now).catch(() => false);
}

/**
 * The link to the computer [id] open: what plays here said now and on every
 * change, and every five seconds while it plays. Answers how to stop.
 */
export function startLive(id: string, send: Send, sendMissing: () => Promise<void>): () => void {
  linked = { id, send, sendMissing };
  linkedNow.set(true);
  // A link made again starts apart: what was linked over the last one is not carried over (§7.4).
  endBoth();
  // The two clocks measured, eight times as the link opens and once every ten seconds after (§7.1).
  samples.length = 0;
  for (let at = 0; at < 8; at++) after(at * 150, () => void ping());
  const stopPinging = repeating(10_000, () => void ping());
  let notSoon: (() => void) | null = null;
  const changed = () => {
    notSoon?.();
    notSoon = after(300, () => {
      void sayNow();
      // On both devices, the computer told too; not of a start held, which is said with its moment.
      if (bothNow.get() && !held) void sayLinked();
    });
  };
  const track = JukeboxAudio.addListener('onTrackChange', changed);
  const state = JukeboxAudio.addListener('onPlaybackStateChange', changed);
  const pace = JukeboxAudio.addListener('onPlaybackParamsChange', changed);
  const repeat = JukeboxAudio.addListener('onRepeatModeChange', changed);
  // A start held on both devices, its moment to be set (§7.4).
  const starts = syncNative?.addListener('onLinkedHeld', (event) => void startHeld(event.positionMs));
  const queue = queueNow.subscribe(changed);
  const stopSaying = repeating(EVERY_MS, () => {
    void JukeboxAudio.getStatusAsync()
      .then((status) => (status.isPlaying ? sayNow() : undefined))
      .catch(() => {});
  });
  changed();
  return () => {
    notSoon?.();
    stopSaying();
    stopPinging();
    // The link gone, each plays by itself (§7.4).
    endBoth();
    track.remove();
    state.remove();
    pace.remove();
    repeat.remove();
    starts?.remove();
    queue();
    if (linked?.id === id) {
      linked = null;
      linkedNow.set(false);
    }
    thereNow.set(null);
    waiting?.done(null);
  };
}

/** The songs of [sids] here, in their order, as the player takes them; the first named [first], fetched from the computer where it is not here. */
async function tracksOf(id: string, sids: readonly string[], first: string): Promise<{ tracks: Track[]; index: number } | null> {
  const store = syncHere();
  if (!store) return null;
  if (!store.fileOf(first)) {
    const item = store.itemOf(first);
    if (!item || (await fetchSongs(id, [item])) === 0) return null;
  }
  // The library as it was last read, at once: asking for each of two hundred songs on their own was a pause before it played.
  const state = libraryState();
  const known = new Map<string, Track>(state.kind === 'library' ? state.tracks.map((track) => [track.id, track]) : []);
  const tracks: Track[] = [];
  let index = -1;
  for (const sid of sids.includes(first) ? sids : [first, ...sids]) {
    const local = store.fileOf(sid);
    // One fetched a moment ago is not in the library as last read: asked for itself.
    const track = local ? (known.get(local) ?? (await findTrack(local).catch(() => null))) : null;
    if (!track) continue;
    if (sid === first && index < 0) index = tracks.length;
    tracks.push(track);
  }
  return index < 0 ? null : { tracks, index };
}

/** Where to start from what a `now` says: where it was, and, where it was playing, the time since (§7.3; until the clocks are measured, by this phone's clock). */
const startAt = (now: { pos?: unknown; at?: unknown; playing?: unknown }) =>
  Math.max(0, Number(now.pos ?? 0) + (now.playing === true ? Math.max(0, Date.now() - Number(now.at ?? Date.now())) : 0)) / 1000;

/**
 * What the link brings of this: the computer's `now`, its asking this phone
 * to give over or to play something, and its answer to a hand-over.
 */
export async function heardLive(frame: Record<string, unknown>): Promise<void> {
  // Said as the link opens, which can be before this side has started on it: kept all the same (11 Dec, it was lost).
  if (frame.t === 'latency') {
    const ms = Number(frame.ms);
    thereLatency = Number.isFinite(ms) && ms >= 0 && ms < 2_000 ? ms : 0;
    console.log(`sync: the computer's output is ${String(frame.ms)} ms behind its clock`);
    return;
  }
  const open = linked;
  if (!open) return;
  if (frame.t === 'pong') {
    heardPong(frame);
    return;
  }
  if (frame.t === 'now') void keepInStep(frame);
  if (frame.t === 'now') {
    const sid = typeof frame.sid === 'string' ? frame.sid : null;
    thereNow.set({
      id: open.id,
      sid,
      pos: Number(frame.pos ?? 0),
      at: Number(frame.at ?? Date.now()),
      playing: frame.playing === true && sid != null,
      title: String(frame.title ?? ''),
      artist: typeof frame.artist === 'string' ? frame.artist : null,
      device: String(frame.device ?? ''),
      queue: Array.isArray(frame.queue) ? frame.queue.filter((one): one is string => typeof one === 'string') : [],
      index: Number(frame.index ?? 0),
      duration: Number(frame.dur) > 0 ? Number(frame.dur) : null,
      trim: trimSaid(frame.trims, sid),
      coverHash: typeof frame.cover_hash === 'string' ? frame.cover_hash : null,
      cover: null,
    });
    // Its cover's picture, fetched where it is not here, and the strip told once it is.
    const hash = typeof frame.cover_hash === 'string' ? frame.cover_hash : null;
    if (hash)
      void fetchPicture(hash).then((cover) => {
        const now = thereNow.get();
        if (cover && now && now.coverHash === hash && now.cover !== cover) thereNow.set({ ...now, cover });
      });
    // The answer awaited: the song asked for playing there, or, for what asked no song, any word of what plays.
    if (waiting?.what === 'now' && (waiting.sid == null || (frame.playing === true && frame.sid === waiting.sid))) waiting.done(frame);
  } else if (frame.t === 'given') {
    if (waiting?.what === 'given') waiting.done((frame.now as Record<string, unknown>) ?? null);
  } else if (frame.t === 'no') {
    // A start set on both devices, for a song the computer is fetching first (§7.4).
    if (frame.why === 'fetching' && held) startWaits();
    else waiting?.done(null);
  } else if (frame.t === 'ready') {
    if (held?.fetching) void startHeld(held.pos);
  } else if (frame.t === 'do') {
    await doAsked(open, frame);
  }
}

/** What the computer asks of the player here (§7.3), answered with what plays now, or `no`. */
async function doAsked(open: NonNullable<typeof linked>, frame: Record<string, unknown>): Promise<void> {
  const remote = remotePlayer();
  const no = (why: string) => open.send({ t: 'no', why });
  try {
    if (frame.what === 'hand.give') {
      heldUntil = Date.now() + HOLD_MS;
      // Taken over by the computer: the player paused, and where it paused given (§7.3: `given.now` is the paused state).
      await remote?.pause();
      const now = await nowHere();
      await open.sendMissing();
      await open.send(now);
      await open.send({ t: 'given', now });
      return;
    }
    if (frame.what === 'play.these' && Array.isArray(frame.sids)) {
      const sids = frame.sids.filter((one): one is string => typeof one === 'string');
      const first = sids[Number(frame.index ?? 0)] ?? sids[0];
      const found = first ? await tracksOf(open.id, sids, first) : null;
      if (!remote || !found) return void (await no('not here'));
      // From where it was, and, where the computer says when that was, the time since: it plays on while this phone fetches (§7.3).
      await remote.play(found.tracks, found.index, placeInSong(found.tracks[found.index], startAt({ pos: frame.pos, at: frame.at, playing: frame.at != null })));
    } else if (frame.what === 'link') {
      // Played on both devices, asked there with what it plays: this phone joins it (§7.4); with no songs, what this phone plays goes on.
      const sids = Array.isArray(frame.sids) ? frame.sids.filter((one): one is string => typeof one === 'string') : [];
      if (sids.length === 0) return void ((await playOnBoth(true)) || (await no('nothing playing')));
      const sid = sids[Number(frame.index ?? 0)] ?? sids[0];
      const joined = sid
        ? await joinThere(open, { sid, queue: sids.slice(sids.indexOf(sid)), pos: Number(frame.pos ?? 0), at: Number(frame.at ?? Date.now()), playing: frame.playing === true })
        : false;
      if (!joined) return void (await no('not here'));
      return;
    } else if (frame.what === 'unlink') {
      endBoth();
      return;
    } else if (frame.what === 'queue.add' && Array.isArray(frame.sids)) {
      // The computer's songs added to the queue here, next or at its end (§7.3), fetched first where they are not here.
      const sids = frame.sids.filter((one): one is string => typeof one === 'string');
      const found = sids.length > 0 ? await tracksOf(open.id, sids, sids[0]) : null;
      if (!remote || !found) return void (await no('not here'));
      await remote.add(found.tracks, frame.where === 'next' ? 'next' : 'end');
    } else if (['queue.remove', 'queue.move'].includes(String(frame.what))) {
      // Places in the window the computer was given, which begins at the song playing here.
      const base = Math.max(0, (await JukeboxAudio.getStatusAsync()).index ?? 0);
      if (!remote) return void (await no('not here'));
      if (frame.what === 'queue.remove') await remote.remove(base + Number(frame.index));
      else await remote.move(base + Number(frame.from), base + Number(frame.to));
    } else if (frame.what === 'shuffle') {
      if (frame.on === true) await remote?.shuffle();
    } else if (frame.what === 'repeat') {
      const mode = frame.mode === 'all' || frame.mode === 'one' ? frame.mode : 'off';
      await JukeboxAudio.setRepeatModeAsync(mode);
    } else if (frame.what === 'speed') {
      await remote?.speed(Number(frame.value ?? 1), frame.pitch != null ? Number(frame.pitch) : undefined);
    } else if (['play', 'pause', 'next', 'previous', 'seek'].includes(String(frame.what))) {
      if (frame.what === 'play') await JukeboxAudio.playAsync();
      else if (frame.what === 'pause') await JukeboxAudio.pauseAsync();
      else if (frame.what === 'next') await JukeboxAudio.nextAsync();
      else if (frame.what === 'previous') await JukeboxAudio.previousAsync();
      else {
        const { startsAtSec = 0, durationSec } = await JukeboxAudio.getStatusAsync();
        const to = Math.max(0, Number(frame.pos ?? 0) / 1000 - startsAtSec);
        await JukeboxAudio.seekToAsync(durationSec ? Math.min(durationSec, to) : to);
      }
    } else return void (await no('not known'));
    await sayNow();
  } catch {
    await no('failed');
  }
}

/** Waits for the computer's answer of [what]; null where it says no, does not answer, or the link goes. */
function answer(what: 'given' | 'now', sid?: string): Promise<Record<string, unknown> | null> {
  return new Promise((resolve) => {
    const callOff = after(ANSWER_MS, () => finish(null));
    const finish = (frame: Record<string, unknown> | null) => {
      callOff();
      if (waiting?.done === finish) waiting = null;
      resolve(frame);
    };
    waiting = { what, sid, done: finish };
  });
}

/**
 * What the computer plays continued here (Continue here): it gives it over and
 * pauses, and this phone plays the same song from where it was, with what
 * came after it; fetched first where this phone has not got it. Answers
 * whether it plays.
 */
export async function continueHere(): Promise<boolean> {
  const open = linked;
  const remote = remotePlayer();
  if (!open || !remote || waiting) return false;
  const asked = answer('given');
  await open.send({ t: 'do', what: 'hand.give' });
  const now = await asked;
  const sid = typeof now?.sid === 'string' ? now.sid : null;
  if (!now || !sid) return false;
  const queue = Array.isArray(now.queue) ? now.queue.filter((one): one is string => typeof one === 'string') : [sid];
  const found = await tracksOf(open.id, queue, sid);
  if (!found) return false;
  // Where it starts, into the log: the place is what went wrong once (11 Dec).
  console.log(`sync: continued here at ${startAt(now).toFixed(1)} s (given ${String(now.pos)} ms, ${now.playing === true ? 'playing' : 'paused'})`);
  await remote.play(found.tracks, found.index, placeInSong(found.tracks[found.index], startAt(now)));
  thereNow.set(null);
  return true;
}

/**
 * What plays here continued on the computer (Continue on the computer): it is
 * asked to play the same from here, and this phone pauses once it says it
 * plays it. Answers whether it does.
 */
export async function continueThere(): Promise<boolean> {
  const open = linked;
  const remote = remotePlayer();
  if (!open || !remote || waiting) return false;
  const now = await nowHere();
  if (typeof now.sid !== 'string') return false;
  const asked = answer('now', now.sid);
  await open.sendMissing();
  await open.send({ t: 'do', what: 'play.these', sids: now.queue, index: 0, pos: now.pos, at: now.at });
  if (!(await asked)) return false;
  await remote.pause();
  return true;
}

/** Whether a link is open to a computer this phone could hand over to. */
export const liveNow = () => linked != null;

/** Songs here as the computer knows them, each sent it before they are named to it. */
async function sidsThere(trackIds: readonly string[]): Promise<string[] | null> {
  const open = linked;
  const store = syncHere();
  if (!open || !store) return null;
  const sids = await store.sidsFor(trackIds);
  await open.sendMissing();
  return trackIds.map((id) => sids.get(id)).filter((sid): sid is string => sid != null);
}

/**
 * [trackIds] played on the computer, from the one at [index] (Play on the
 * computer, §7.3 `play.these`); what plays here goes on. Answers whether it
 * plays there.
 */
export async function playThere(trackIds: readonly string[], index = 0): Promise<boolean> {
  const open = linked;
  if (!open || waiting) return false;
  const sids = await sidsThere(trackIds);
  const first = sids?.[index];
  if (!sids || !first) return false;
  const asked = answer('now', first);
  await open.send({ t: 'do', what: 'play.these', sids, index, pos: 0, at: Date.now() });
  return (await asked) != null;
}

/** [trackIds] put in the computer's queue, after what plays there or at its end (§7.3 `queue.add`). Answers whether it took them. */
export async function queueThere(trackIds: readonly string[], where: 'next' | 'end'): Promise<boolean> {
  const open = linked;
  if (!open || waiting) return false;
  const sids = await sidsThere(trackIds);
  if (!sids || sids.length === 0) return false;
  const asked = answer('now');
  await open.send({ t: 'do', what: 'queue.add', sids, where });
  return (await asked) != null;
}

/**
 * The computer's player worked from here (remote control, §7.3): played,
 * paused, on, back. A song paused from here stays shown, to be played again
 * from here. Answers whether it did it.
 */
export async function doThere(what: 'play' | 'pause' | 'next' | 'previous'): Promise<boolean> {
  const open = linked;
  if (!open || waiting) return false;
  const sid = thereNow.get()?.sid ?? null;
  if (what === 'pause') pausedFromHere.set(sid);
  else if (what === 'play') pausedFromHere.set(null);
  const asked = answer('now');
  await open.send({ t: 'do', what });
  return (await asked) != null;
}

/** The computer's song moved to [ms] (the strip's card); whether it says it is there. */
export async function seekThere(ms: number): Promise<boolean> {
  const open = linked;
  if (!open) return false;
  const asked = answer('now');
  await open.send({ t: 'do', what: 'seek', pos: Math.max(0, Math.round(ms)) });
  return (await asked) != null;
}

/** The computer's song this phone paused, kept on show although it is not playing, until it plays another or is played again. */
export const pausedFromHere = createStore<string | null>(null);

// ---- The clock (§7.1): how far the computer's clock is from this phone's.

type Sample = { offset: number; rtt: number };
const samples: Sample[] = [];

async function ping(): Promise<void> {
  await linked?.send({ t: 'ping', t0: Date.now() }).catch(() => false);
}

function heardPong(frame: Record<string, unknown>): void {
  const t3 = Date.now();
  const t0 = Number(frame.t0);
  const t1 = Number(frame.t1);
  const t2 = Number(frame.t2);
  if (![t0, t1, t2].every(Number.isFinite)) return;
  samples.push({ offset: (t1 - t0 + (t2 - t3)) / 2, rtt: t3 - t0 - (t2 - t1) });
  while (samples.length > 8) samples.shift();
}

/** The computer's clock less this phone's, from the quickest of the last eight measurements; 0 before any. */
export function clockOffset(): number {
  let best: Sample | null = null;
  for (const sample of samples) if (!best || sample.rtt < best.rtt) best = sample;
  return best?.offset ?? 0;
}

// ---- On both devices (§7.4 `linked`; Kayra, 11 Dec): until it is let go, whatever is done on either plays on both at the same moment.

/** Played on both devices, with the computer of this name; null while each plays by itself. */
export const bothNow = createStore<{ device: string } | null>(null);

/**
 * How far ahead a start is set, that both have it ready by then: a start,
 * a skip or a seek pressed (`Together.holds`); the computer fetches a song it
 * lacks and says when it is ready, and the start is set again then.
 */
const LEAD_MS = 500;

/** For a song still to be loaded here first, from the computer's word (a link asked there, or from its strip). */
const LOAD_LEAD_MS = 1_500;

/** The longest a start waits for the computer to fetch its song before this phone plays it alone. */
const READY_MS = 30_000;

/**
 * How far apart the two may drift before this phone puts itself right (§7.3:
 * only the phone corrects), once they have been put together; seen twice in a
 * row, so that one late word from the computer is not chased.
 */
const DRIFT_MS = 30;

/** Put together as they start: closer than this is left alone, below what is heard as two. */
const NEAR_MS = 12;

/** Further apart than a nudge goes: the computer is told again where to be (`rejoin`). */
const FAR_MS = 1_000;

/**
 * How late this phone's sound comes after it is let go: its player starting,
 * its output filling (11 Dec, Kayra: the computer began a moment before it,
 * each time). Learnt from every start, by this phone's own clock and its own
 * position, and let go that much early the next time.
 */
let startLag = 0;

/** What the computer said of its output's delay behind its clock (§7.1 `latency`); 0 until it says. */
let thereLatency = 0;

/** When this phone last moved itself, and the drifts seen since. */
let correctedAt = 0;
const drifts: number[] = [];

/** Put right on the next measurement, at once, rather than on two: set as the two start together. */
let eager = false;
/** When this phone last started with the computer: its words from before then are of the start before. */
let startedAt = 0;

/** Counts the `linked` frames said (§7.4 `rev`). */
let rev = 0;

/** A start held here and set for a moment: its place, whether it waits for the computer to fetch its song, and how to call off the wait it is in. */
let held: { pos: number; at: number; fetching: boolean; callOff: (() => void) | null } | null = null;

/**
 * How far this phone is heard ahead of the computer, in milliseconds, by the
 * computer's word [there] (its position `pos` at `at` on its clock): the
 * middle of five readings of the player here, each with the wall clock of
 * the same moment, so that neither a thread's delay nor one slow reading
 * moves it. Null where either is not playing.
 */
async function aheadOf(there: { pos: number; at: number }): Promise<number | null> {
  const readings: number[] = [];
  for (let n = 0; n < 5; n++) {
    if (n > 0) await sleep(30);
    const heard = await syncNative?.heardAsync().catch(() => null);
    if (!heard?.playing) return null;
    const theirs = there.pos + (heard.atMs + clockOffset() - there.at) - thereLatency;
    readings.push(heard.positionMs - theirs);
  }
  readings.sort((a, b) => a - b);
  return readings[2];
}

/**
 * This phone moved to where the computer is heard: by a nudge in its sound
 * (`transitions/Nudge.kt`), a splice of a few milliseconds, landing exactly
 * where it is asked to; a seek only for a distance a nudge cannot go. A seek
 * starts the sound over and loses a third of a second each time, which the
 * next measurement found and the next seek lost again (11 Dec, Kayra: it put
 * itself right over and over, stumbling each time).
 */
async function moveBy(ahead: number): Promise<void> {
  correctedAt = Date.now();
  drifts.length = 0;
  if (Math.abs(ahead) < FAR_MS && syncNative?.nudge(Math.round(-ahead))) {
    console.log(`sync: both, nudged by ${Math.round(-ahead)} ms`);
    return;
  }
  // Too far for a nudge: not this phone sent after the computer, which follows it, but the computer told again where to be.
  console.log(`sync: both, ${Math.round(ahead)} ms apart, the computer told again`);
  await rejoin();
}

/** The computer told where this phone plays, to start there a moment on; this phone plays on (§7.4 `linked` with `start`). */
async function rejoin(): Promise<void> {
  const status = await JukeboxAudio.getStatusAsync().catch(() => null);
  if (!status?.isPlaying) return;
  const heard = await syncNative?.heardAsync().catch(() => null);
  const speed = status.speed ?? 1;
  const pos = heard ? heard.positionMs + (Date.now() - heard.atMs) * speed : ((status.positionSec ?? 0) + (status.startsAtSec ?? 0)) * 1000;
  const lead = LOAD_LEAD_MS;
  const sent = await sayLinked({ pos: pos + lead * speed, lead });
  if (typeof sent === 'number') startedAt = sent;
  eager = true;
}

/**
 * What plays here, as a `linked` says it to the computer (§7.4); with
 * [start], the song begun at `pos` [start.lead] milliseconds after it is
 * said, a moment on this phone's clock said on the computer's. Answers that
 * moment, or null where nothing was said; a tape plays on neither, and lets
 * the two go ('gone').
 */
async function sayLinked(start?: { pos: number; lead: number }): Promise<number | 'gone' | null> {
  const open = linked;
  if (!open || !bothNow.get()) return null;
  const heard = await syncNative?.heardAsync().catch(() => null);
  if (heard?.tape) {
    await letGo();
    return 'gone';
  }
  const [now, status, fade] = await Promise.all([
    nowHere(),
    JukeboxAudio.getStatusAsync(),
    JukeboxAudio.getTransitionsAsync?.().catch(() => null) ?? Promise.resolve(null),
  ]);
  if (typeof now.sid !== 'string') return null;
  // The songs it names sent first, and the moment set after, however long that took.
  await open.sendMissing().catch(() => {});
  const at = start ? Date.now() + start.lead : Date.now();
  const frame: Record<string, unknown> = {
    t: 'linked',
    rev: ++rev,
    sid: now.sid,
    pos: start ? Math.round(start.pos) : now.pos,
    playing: start ? true : now.playing,
    queue: now.queue,
    ...(now.trims ? { trims: now.trims } : {}),
    index: 0,
    shuffle: status.shuffle === true,
    repeat: status.repeat ?? 'off',
    speed: status.speed ?? 1,
    pitch: status.pitch ?? 1,
    fade_at: heard?.fadeAtMs ?? null,
    fade: fade?.enabled
      ? { auto_ms: fade.autoMs, manual_ms: fade.manualMs, pause_ms: fade.pauseMs, seek_ms: fade.seekMs, equal_power: fade.equalPower }
      : { auto_ms: 0, manual_ms: 0, pause_ms: 0, seek_ms: 0, equal_power: fade?.equalPower ?? true },
  };
  if (start) frame.start = Math.round(at + clockOffset());
  await open.send(frame).catch(() => false);
  return at;
}

/**
 * A start held here (`onLinkedHeld`): set half a second ahead, said to the
 * computer, and let go then on both. Where the computer is fetching its song
 * the moment is called off, and set again once it is ready.
 */
async function startHeld(pos: number): Promise<void> {
  if (!bothNow.get()) return;
  held?.callOff?.();
  const mine = { pos, at: 0, fetching: false, callOff: null };
  held = mine;
  const at = await sayLinked({ pos, lead: LEAD_MS });
  // A tape, which plays here alone: played now, the two let go.
  if (at === 'gone' || at == null) {
    if (held === mine) held = null;
    if (at === 'gone') await JukeboxAudio.playAsync();
    return;
  }
  if (held !== mine || mine.fetching) return;
  mine.at = at;
  releaseThen(mine);
}

/** The start [start] let go at its moment, early by what this phone is late, and put right by itself a second after. */
function releaseThen(start: NonNullable<typeof held>): void {
  syncNative?.releaseAt(start.at - startLag);
  start.callOff = after(Math.max(0, start.at - Date.now()), () => {
    if (held === start) held = null;
    void startedRight(start);
  });
}

/**
 * A second into a start, where this phone is against where it was meant to
 * be by its own clock: nothing to do with the computer, whose word may be a
 * moment old, only with how late this phone's sound came. Put right by a
 * nudge, and learnt for the next start; the computer's next word after that
 * puts right what is left (`eager`).
 */
async function startedRight(start: { pos: number; at: number }): Promise<void> {
  await sleep(1_000);
  if (!bothNow.get() || held) return;
  const [heard, status] = await Promise.all([syncNative?.heardAsync().catch(() => null), JukeboxAudio.getStatusAsync().catch(() => null)]);
  if (!heard?.playing || !status) return;
  const meant = start.pos + (heard.atMs - start.at) * (status.speed ?? 1);
  const late = meant - heard.positionMs;
  if (Math.abs(late) > FAR_MS) return;
  startLag = Math.max(0, Math.min(400, startLag + late * 0.7));
  console.log(`sync: both, started ${Math.round(late)} ms late, let go ${Math.round(startLag)} ms early from now on`);
  if (Math.abs(late) > NEAR_MS) await moveBy(-late);
  startedAt = Date.now();
  eager = true;
}


/** The computer fetching the song of the start set: the start waits for its `ready`, or plays here alone at last. */
function startWaits(): void {
  if (!held) return;
  syncNative?.cancelRelease();
  held.callOff?.();
  held.fetching = true;
  const pos = held.pos;
  held.callOff = after(READY_MS, () => void startHeld(pos));
}

/**
 * Played on both devices from here (the player's computer button): what
 * plays here goes on, and the computer joins it half a second on, or, paused,
 * takes it paused.
 */
export async function playOnBoth(asked = false): Promise<boolean> {
  const open = linked;
  if (!open) return false;
  const status = await JukeboxAudio.getStatusAsync().catch(() => null);
  if (!status?.trackId) return false;
  bothNow.set({ device: thereNow.get()?.device ?? '' });
  syncNative?.setLinked(true);
  // Asked there ([asked]: its strip of what this phone plays), it needs no telling.
  if (!asked) await open.send({ t: 'do', what: 'link' });
  if (status.isPlaying) {
    // It plays on here; the computer starts where this will be by then, and is put right by its first word.
    const heard = await syncNative?.heardAsync().catch(() => null);
    const pos = heard ? heard.positionMs + (Date.now() - heard.atMs) * (status.speed ?? 1) : ((status.positionSec ?? 0) + (status.startsAtSec ?? 0)) * 1000;
    const lead = LOAD_LEAD_MS;
    const sent = await sayLinked({ pos: pos + lead * (status.speed ?? 1), lead });
    if (sent === 'gone') return false;
    // Put right by the computer's first word once it plays, not by one from before.
    if (typeof sent === 'number') startedAt = sent;
    eager = true;
  } else if ((await sayLinked()) === 'gone') return false;
  return true;
}

/**
 * [tracks] played on both devices from [index] (a song's On the computer):
 * linked first, where they are not yet, and then started here as any start
 * is, held and let go at a moment set with the computer (§7.4).
 */
export async function playOnBothWith(tracks: Track[], index = 0): Promise<boolean> {
  const open = linked;
  const remote = remotePlayer();
  if (!open || !remote || tracks.length === 0) return false;
  if (!bothNow.get()) {
    bothNow.set({ device: thereNow.get()?.device ?? '' });
    syncNative?.setLinked(true);
    await open.send({ t: 'do', what: 'link' });
  }
  await remote.play(tracks, index, 0);
  return true;
}

/**
 * Played on both devices from what the computer plays ([there]: its strip, or
 * a link asked there with what it plays): its song and queue loaded here,
 * held where it will be a moment from now, and started there and here then.
 */
async function joinThere(open: NonNullable<typeof linked>, there: { sid: string; queue: string[]; pos: number; at: number; playing: boolean; device?: string }): Promise<boolean> {
  const remote = remotePlayer();
  if (!remote) return false;
  const found = await tracksOf(open.id, there.queue.length > 0 ? there.queue : [there.sid], there.sid);
  if (!found) return false;
  const at = Date.now() + LOAD_LEAD_MS;
  const pos = there.playing ? there.pos + (at + clockOffset() - there.at) : there.pos;
  await remote.load(found.tracks, found.index, placeInSong(found.tracks[found.index], pos / 1000));
  bothNow.set({ device: there.device ?? thereNow.get()?.device ?? '' });
  syncNative?.setLinked(true);
  if (!there.playing) {
    await sayLinked();
    return true;
  }
  // Said to start at the moment its place was worked out for, the time it took to load here already gone by.
  const mine = { pos, at: 0, fetching: false, callOff: null };
  held = mine;
  const sent = await sayLinked({ pos, lead: Math.max(0, at - Date.now()) });
  if (typeof sent !== 'number' || held !== mine) return sent != null;
  mine.at = sent;
  releaseThen(mine);
  return true;
}

/** Played on both devices from the computer's strip: what it plays goes on, and this phone joins it. */
export async function joinOnBoth(): Promise<boolean> {
  const open = linked;
  const there = thereNow.get();
  if (!open || !there?.sid) return false;
  if (!(await joinThere(open, { ...there, sid: there.sid }))) return false;
  await open.send({ t: 'do', what: 'link' });
  return true;
}

/** Each plays by itself again, from where it is: here, and told to the computer. */
export async function letGo(): Promise<void> {
  endBoth();
  await linked?.send({ t: 'do', what: 'unlink' }).catch(() => false);
}

function endBoth(): void {
  held?.callOff?.();
  held = null;
  bothNow.set(null);
  syncNative?.setLinked(false);
  syncNative?.cancelRelease();
  eager = false;
  drifts.length = 0;
}

/**
 * Kept in step as the computer's word comes (§7.3, §7.4): put right here by a
 * nudge where the two have drifted more than a little apart (`moveBy`). This
 * phone owns what plays, so another song there is the computer still
 * following, not a reason to part.
 */
let stepping = false;

async function keepInStep(frame: Record<string, unknown>): Promise<void> {
  const store = syncHere();
  if (!bothNow.get() || !store || held || frame.playing !== true || stepping) return;
  // Not before the clocks are measured, nor on a word from before the last start, nor on one long on its way.
  const at = Number(frame.at);
  if (samples.length < 3 || at - clockOffset() < startedAt || Math.abs(Date.now() + clockOffset() - at) > 2_000) return;
  stepping = true;
  try {
    await stepWith(store, frame);
  } finally {
    stepping = false;
  }
}

async function stepWith(store: NonNullable<ReturnType<typeof syncHere>>, frame: Record<string, unknown>): Promise<void> {
  const status = await JukeboxAudio.getStatusAsync().catch(() => null);
  if (!status?.isPlaying || !status.trackId) return;
  const sidHere = (await store.sidsFor([status.trackId])).get(status.trackId);
  if (!sidHere || sidHere !== frame.sid) return;
  // Not while the last move may still be on its way out of the speaker.
  if (Date.now() - correctedAt < 4_000) return;
  const ahead = await aheadOf({ pos: Number(frame.pos), at: Number(frame.at) });
  if (ahead == null) return;
  console.log(`sync: both, ${Math.round(ahead)} ms ahead of the computer`);
  if (eager) {
    eager = false;
    if (Math.abs(ahead) > NEAR_MS) await moveBy(ahead);
    return;
  }
  // Moved only on two words in a row that agree on the side and are both too far apart.
  drifts.push(ahead);
  while (drifts.length > 2) drifts.shift();
  const [one, two] = drifts;
  if (drifts.length === 2 && Math.abs(one) > DRIFT_MS && Math.abs(two) > DRIFT_MS && Math.sign(one) === Math.sign(two)) await moveBy((one + two) / 2);
}
