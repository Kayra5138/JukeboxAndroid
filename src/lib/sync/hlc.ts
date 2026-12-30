/**
 * The hybrid logical clock the change log is ordered by (docs/sync-protocol.md
 * §5.1): wall-clock milliseconds and a counter, written "<ms>.<counter>", so
 * that what one device does after seeing another's change sorts after it
 * even where the two clocks disagree. The same rules as the desktop's
 * (`hlc.rs`) and the phone's native side (`SyncClock.kt`), held to the shared
 * vectors by the tests.
 */
export type Hlc = { ms: number; counter: number };

export const MAX_COUNTER = 65_535;

export const ZERO: Hlc = { ms: 0, counter: 0 };

export function readHlc(text: string): Hlc | null {
  const match = /^(\d+)\.(\d+)$/.exec(text);
  if (!match) return null;
  const counter = Number(match[2]);
  return counter <= MAX_COUNTER ? { ms: Number(match[1]), counter } : null;
}

export function writeHlc(clock: Hlc): string {
  return `${clock.ms}.${clock.counter}`;
}

export function compareHlc(a: Hlc, b: Hlc): number {
  return a.ms - b.ms || a.counter - b.counter;
}

/** The clock of a change made here at [now] by the wall clock, after [last]. */
export function localTick(last: Hlc, now: number): Hlc {
  const ms = Math.max(now, last.ms);
  if (ms !== last.ms) return { ms, counter: 0 };
  // Past what the counter may hold: the next millisecond, as both sides agree.
  return last.counter < MAX_COUNTER ? { ms, counter: last.counter + 1 } : { ms: ms + 1, counter: 0 };
}

/** The clock after seeing [received]: the later of the two, so that what is done next sorts after it. */
export function seenTick(last: Hlc, received: Hlc): Hlc {
  return compareHlc(received, last) > 0 ? received : last;
}

/** Which of two entries is later: by clock, then by device id compared as a string (§5.1). */
export function laterOf(a: { clock: Hlc; device: string }, b: { clock: Hlc; device: string }): number {
  return compareHlc(a.clock, b.clock) || (a.device < b.device ? -1 : a.device > b.device ? 1 : 0);
}
