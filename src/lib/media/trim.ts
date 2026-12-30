/**
 * The part of a song that is played (28 Dec, Kayra): [from] to [to]
 * milliseconds of its file, or to its end where that is null. The rules are
 * the sync protocol's (§5.4) and the player's (`transitions/Trims.kt`).
 */
export type Trim = { from: number; to: number | null };

/** The least of a song a trim may leave, in milliseconds. */
export const LEAST_LEFT_MS = 1000;

/** What of [trim] holds for a file [durationMs] long, nought where that is not known; null where the song is played whole. */
export function trimWithin(trim: Trim | null | undefined, durationMs: number): Trim | null {
  if (!trim) return null;
  const known = durationMs > 0;
  const to = trim.to != null && (!known || trim.to < durationMs) ? trim.to : null;
  const end = to ?? (known ? durationMs : null);
  if (trim.from < 0 || (end != null && end - trim.from < LEAST_LEFT_MS)) return null;
  return trim.from === 0 && to == null ? null : { from: trim.from, to };
}

/** How long a song [durationSec] long plays for, trimmed. */
export function playedSec(durationSec: number, trim: Trim | null | undefined): number {
  const held = trimWithin(trim, durationSec * 1000);
  return held ? ((held.to ?? durationSec * 1000) - held.from) / 1000 : durationSec;
}

/** One end of a trim of a song [durationMs] long moved to [to], short of the other by the least that must be left. */
export function endMoved(ends: { from: number; to: number }, end: 'from' | 'to', to: number, durationMs: number): { from: number; to: number } {
  const at = Math.round(to);
  return end === 'from'
    ? { from: Math.max(0, Math.min(at, ends.to - LEAST_LEFT_MS)), to: ends.to }
    : { from: ends.from, to: Math.min(durationMs, Math.max(at, ends.from + LEAST_LEFT_MS)) };
}
