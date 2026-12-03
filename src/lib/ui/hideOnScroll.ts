/**
 * How far the bar along the top of a tab is out of the way as its list is
 * scrolled: the rule, apart from the phone, so that it can be tested (see
 * `topHide.ts` for the rest).
 *
 * Down, it goes up out of the way with the list, point for point, as fast
 * as the list goes (2 Dec, Kayra). Up, it stays out of the way unless the
 * list is pulled back quickly, which brings it back at once; or the list
 * comes back to its top, where it comes back with the list. Left part of
 * the way out when the list comes to rest, it goes the rest of the way, or
 * near the top comes back: never left half way.
 */

/** How fast the list has to be pulled back up to bring the bar back: in points a millisecond. */
export const BACK_SPEED = 1.2;

/** Where a list was, and how far the bar is out of the way (nought, all there, to its height, all gone). */
export type Hiding = { last: number; out: number };

export function startHiding(): Hiding {
  return { last: 0, out: 0 };
}

/**
 * How far the bar is out of the way once the list has come to [at], going
 * at [speed] (points a millisecond, either way), [content] and [frame] being
 * the list's height and its frame's and [room] the bar's; and whether it is
 * to come [back] all at once. [state] is carried from one step to the next.
 */
export function outAfter(
  state: Hiding,
  at: number,
  speed: number,
  content: number,
  frame: number,
  room: number
): { out: number; back: boolean } {
  // Held to where the list can be: the spring past either end is not a scroll either way.
  const end = Math.max(0, content - frame);
  const y = Math.min(Math.max(at, 0), end);
  const by = y - state.last;
  state.last = y;
  // Too short to want the room: the bar is there.
  if (end < room * 2) {
    state.out = 0;
    return { out: 0, back: false };
  }
  if (by > 0) state.out = Math.min(room, state.out + by);
  else if (by < 0 && speed >= BACK_SPEED && state.out > 0) {
    state.out = 0;
    return { out: 0, back: true };
  }
  // Never further out than the list is from its top: back at the top, the bar is all there.
  state.out = Math.min(state.out, y);
  return { out: state.out, back: false };
}

/**
 * Where the bar settles once the list has come to rest: part of the way out,
 * the rest of the way, or near the top, all there.
 */
export function settle(state: Hiding, room: number): number {
  if (state.out > 0 && state.out < room) state.out = state.last > room ? room : 0;
  return state.out;
}
