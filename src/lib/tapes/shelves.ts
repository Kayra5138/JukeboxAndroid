import type { TapePlace } from './places.ts';

/**
 * What a tape is on the bookcase (5 Dec, Kayra: the Tapes view as shelves,
 * a book on one, a podcast on another, with the feel of things): how much
 * of it has been heard, whether it is begun or finished, how many of a
 * show's episodes are not begun, and how long it is, what its spine is
 * sized and marked by. Of its parts' places as the library keeps them.
 */
export type Heard = {
  /** Of all its parts' length, the share heard, nought to one. */
  share: number;
  begun: boolean;
  finished: boolean;
  /** Parts not begun: a show's new episodes. */
  fresh: number;
  /** How long it is, all its parts together. */
  seconds: number;
};

/** Under this much in, a part is not taken to have been begun. */
const BEGUN_AFTER_SEC = 10;

/** [parts] as heard, from [places] (`useTapePlaces`). */
export function heardOf(parts: readonly { id: string; durationSec?: number | null }[], places: ReadonlyMap<string, TapePlace>): Heard {
  let seconds = 0;
  let heard = 0;
  let fresh = 0;
  let finished = parts.length > 0;
  for (const part of parts) {
    const place = places.get(part.id);
    const length = place?.durationSec && place.durationSec > 0 ? place.durationSec : (part.durationSec ?? 0);
    seconds += length;
    if (place?.finished) {
      heard += length;
      continue;
    }
    finished = false;
    const at = place?.positionSec ?? 0;
    if (at < BEGUN_AFTER_SEC) fresh += 1;
    else heard += Math.min(at, length);
  }
  return { share: seconds > 0 ? Math.min(1, heard / seconds) : 0, begun: heard > 0, finished, fresh, seconds };
}

/** [items] as a shelf holds them: those not finished in the order given, and the finished after them, at the end of the shelf. */
export function finishedLast<T extends { heard: Heard }>(items: readonly T[]): T[] {
  return [...items.filter((item) => !item.heard.finished), ...items.filter((item) => item.heard.finished)];
}

/** Begun and not yet heard to the end: a book being read, which stands face out. */
export function reading(heard: Heard): boolean {
  return heard.begun && !heard.finished;
}

/**
 * A shelf of books as it stands (5 Dec, Kayra): those being read first, face
 * out, as a shop shows a book; then the rest spine out; those heard to the
 * end last.
 */
export function readingFirst<T extends { heard: Heard }>(items: readonly T[]): T[] {
  return [...items.filter((item) => reading(item.heard)), ...finishedLast(items.filter((item) => !reading(item.heard)))];
}
