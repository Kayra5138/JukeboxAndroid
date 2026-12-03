import type { TapeGroup, TapePart } from '../tapes/groups.ts';

/** Where a tape had got to: listened to the end, so many episodes heard, or a share of the way through. */
export type TapeStatus = { kind: 'finished' } | { kind: 'episodes'; count: number } | { kind: 'progress'; share: number };

/** One tape on a recap's cards of them. [sample] is a part to take a cover from where it has no picture of its own. */
export type TapeLine = {
  key: string;
  name: string;
  by: string | null;
  image: string | null;
  sample: string;
  seconds: number;
  status: TapeStatus | null;
};

/** What a period's tapes come to: the time listened, how many were listened to and finished, and each, longest first. */
export type TapesRecap = { seconds: number; heard: number; finished: number; lines: TapeLine[] };

/** Where a part was left: how far into it and how long it is, and whether it was heard to the end. */
type Place = { positionSec: number; durationSec: number; finished: boolean };

/**
 * A period's tapes (2 Dec, Kayra: the podcasts and books on cards of their
 * own at the end of the recap, out of the music's). [heard] is each part's
 * time listened in the period, by id; [placeOf] where a part was left, which
 * says how far a tape has got, whenever it was listened to. Only tapes
 * listened to in the period; nothing where there are none.
 *
 * A show says how many of its episodes were heard in the period; a book, a
 * folder or a single file how far through it was got, or that it was
 * finished, every part heard to the end.
 */
export function tapesRecapOf<T extends TapePart>(
  groups: readonly TapeGroup<T>[],
  heard: ReadonlyMap<string, { plays: number; seconds: number }>,
  placeOf: (id: string) => Place | null
): TapesRecap | null {
  const lines: TapeLine[] = [];
  for (const group of groups) {
    const listened = group.parts.filter((part) => (heard.get(part.id)?.seconds ?? 0) > 0);
    if (listened.length === 0) continue;
    const seconds = listened.reduce((sum, part) => sum + (heard.get(part.id)?.seconds ?? 0), 0);
    lines.push({
      key: group.key,
      name: group.name,
      by: group.by,
      image: group.image,
      sample: listened[0]!.id,
      seconds,
      status: group.kind === 'show' ? { kind: 'episodes', count: listened.length } : statusOf(group.parts, placeOf),
    });
  }
  if (lines.length === 0) return null;
  lines.sort((a, b) => b.seconds - a.seconds);
  return {
    seconds: lines.reduce((sum, line) => sum + line.seconds, 0),
    heard: lines.length,
    finished: lines.filter((line) => line.status?.kind === 'finished').length,
    lines,
  };
}

/** How far through its parts a tape is: finished where every part is, else the share of their length heard. */
function statusOf(parts: readonly TapePart[], placeOf: (id: string) => Place | null): TapeStatus | null {
  const places = parts.map((part) => placeOf(part.id));
  if (places.every((place) => place?.finished)) return { kind: 'finished' };
  let length = 0;
  let got = 0;
  for (const place of places) {
    if (!place || !(place.durationSec > 0)) continue;
    length += place.durationSec;
    got += place.finished ? place.durationSec : Math.min(place.positionSec, place.durationSec);
  }
  return length > 0 && got > 0 ? { kind: 'progress', share: got / length } : null;
}
