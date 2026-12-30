/**
 * The tempo a song of [bpm] plays at to keep to one playing at [theirs], as
 * a share of its own, or null where it cannot: either not known, or the two
 * too far apart. Counted to the nearer of their tempo, half of it or twice
 * it, and only within the reach of the tempo faders, [range] (a share: 0.08
 * for ±8 %). The same rule as the decks' own (`syncShare`, `dj/Mixer.kt`):
 * what the song chooser shows as going with a deck is what Sync will take.
 */
export function syncShare(bpm: number, theirs: number, range: number): number | null {
  if (!(bpm > 0) || !(theirs > 0)) return null;
  let share = theirs / bpm;
  while (share > Math.SQRT2) share /= 2;
  while (share < Math.SQRT1_2) share *= 2;
  return Math.abs(share - 1) <= range + 1e-9 ? share : null;
}
