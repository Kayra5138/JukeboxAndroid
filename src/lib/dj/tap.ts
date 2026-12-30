/** Taps further apart than this are a new count, not the next beat of the last one. */
export const TAP_GAP_MS = 2000;

/** How many taps a tempo is taken from at most: the last few, so a count that drifts settles on where it is now. */
const KEPT = 9;

/** The fewest taps a tempo is told from: two gaps between them. */
const FEWEST = 3;

/**
 * [taps] with one more at [at]: the taps of the count going on, and none of
 * an earlier one, of which nothing is kept once a gap says it is over.
 */
export function withTap(taps: readonly number[], at: number): number[] {
  const last = taps[taps.length - 1];
  const going = last != null && at - last <= TAP_GAP_MS ? [...taps, at] : [at];
  return going.slice(-KEPT);
}

/**
 * The tempo [taps] were tapped at, in beats a minute, or null with too few
 * of them yet: from the middle gap between them, so that one tap late or
 * early does not move it, as an average would.
 */
export function tappedBpm(taps: readonly number[]): number | null {
  if (taps.length < FEWEST) return null;
  const gaps = taps.slice(1).map((at, index) => at - taps[index]!).sort((a, b) => a - b);
  const middle = gaps.length % 2 === 1 ? gaps[(gaps.length - 1) / 2]! : (gaps[gaps.length / 2 - 1]! + gaps[gaps.length / 2]!) / 2;
  return middle > 0 ? 60_000 / middle : null;
}
