/*
  Pulling the bar of what is playing sideways to go through the song: the
  place in the song is where the finger is along the bar, its left edge the
  start and its right edge the end, as along the line of how far in it is
  (27 Nov, Kayra: "by where on the player it comes to"; by how fast the
  finger went, as it first was, was hard to aim).

  Nothing here knows about React, so it can be tested.
*/

/** Where in a song [duration] seconds long a finger at [x] is, along a bar from [left] that is [width] across. */
export function placeAt(x: number, left: number, width: number, duration: number): number {
  if (width <= 0 || duration <= 0) return 0;
  return within(((x - left) / width) * duration, duration);
}

/** Where in a song [duration] seconds long [at] is, kept within it. */
export function within(at: number, duration: number): number {
  return Math.max(0, Math.min(duration > 0 ? duration : 0, at));
}
