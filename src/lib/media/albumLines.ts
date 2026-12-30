/**
 * The albums view as a list of records with their songs under them (17 Dec,
 * Kayra, from the computer's Albums list): each record's own row, and its
 * songs after it unless it is folded. Every record is open until folded.
 *
 * Laid out as lines of two known heights rather than one row a record, so
 * that the list can say where every line is without drawing it (a record of
 * fifty songs would be one row fifty songs tall), and the scroll bar and the
 * pinch into the wall of covers find a record by arithmetic.
 *
 * Sideways (22 Dec, Kayra, as on the computer) an open record's cover is
 * large at the left with its songs beside it: its own line then holds its
 * name and as many of its songs as the cover is tall ([beside]), and the
 * rest are lines of their own under it, as far in.
 */
export type AlbumLine<H> =
  | { kind: 'album'; heading: H; /** Which record it is, of all of them. */ at: number; open: boolean; /** How many of its songs are in this line with it, beside its cover. */ beside: number }
  | { kind: 'song'; heading: H; at: number; /** Which of the record's songs. */ song: number };

/** The lines of [headings], each record open unless [folded] says otherwise, an open one's first [beside] songs in its own line. */
export function albumLines<H extends { tracks: readonly unknown[] }>(
  headings: readonly H[],
  folded: (heading: H) => boolean,
  beside = 0
): { lines: AlbumLine<H>[]; heads: number[] } {
  const lines: AlbumLine<H>[] = [];
  const heads: number[] = [];
  headings.forEach((heading, at) => {
    const open = !folded(heading);
    heads.push(lines.length);
    const held = open ? Math.min(beside, heading.tracks.length) : 0;
    lines.push({ kind: 'album', heading, at, open, beside: held });
    if (open) for (let song = held; song < heading.tracks.length; song++) lines.push({ kind: 'song', heading, at, song });
  });
  return { lines, heads };
}

/**
 * Where each line begins, from [top]: one figure more than there are lines,
 * the last where the list ends. An open record's line is as tall as [open]
 * says for the songs in it, where it is not as tall as a folded one's.
 */
export function lineOffsets(
  lines: readonly AlbumLine<unknown>[],
  heights: { album: number; song: number; open?: (beside: number) => number },
  top: number
): number[] {
  const offsets = new Array<number>(lines.length + 1);
  let at = top;
  for (let index = 0; index < lines.length; index++) {
    offsets[index] = at;
    const line = lines[index]!;
    at += line.kind === 'song' ? heights.song : line.open && heights.open ? heights.open(line.beside) : heights.album;
  }
  offsets[lines.length] = at;
  return offsets;
}

/**
 * An open record's line where its cover stands beside its songs: how many
 * songs it takes for the cover's own height ([cover], its room included) to
 * be filled under the record's name ([name]), and how tall it is with some
 * number of them, never less than the cover.
 */
export function besideCover({ cover, name, song }: { cover: number; name: number; song: number }): { songs: number; height: (songs: number) => number } {
  return { songs: Math.max(0, Math.ceil((cover - name) / song)), height: (songs) => Math.max(cover, name + songs * song) };
}

/**
 * The line at [y] of the list, with how far into it: 3.5 is halfway down the
 * fourth. Before the first, 0; after the last, the last line's end.
 */
export function lineAt(offsets: readonly number[], y: number): number {
  const count = offsets.length - 1;
  if (count <= 0 || y <= offsets[0]!) return 0;
  if (y >= offsets[count]!) return count;
  let low = 0;
  let high = count - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (offsets[middle]! <= y) low = middle;
    else high = middle - 1;
  }
  return low + (y - offsets[low]!) / (offsets[low + 1]! - offsets[low]!);
}

/**
 * How the records are folded: every record open but [except], or with [all]
 * every record folded but [except], the one playing with the rest: left open,
 * it opened under a press on "fold every record" where it had been folded by
 * hand (22 Dec, Kayra). One fold of a record
 * is one name added to or taken from [except]; folding or opening every
 * record starts [except] afresh.
 */
export type Folds = { all: boolean; except: ReadonlySet<string> };

export const NONE_FOLDED: Folds = { all: false, except: new Set() };

/** Whether record [id] is folded. */
export function isFolded(id: string, folds: Folds): boolean {
  return folds.all !== folds.except.has(id);
}

/** [folds] with record [id] folded the other way. */
export function foldedOver(folds: Folds, id: string): Folds {
  const except = new Set(folds.except);
  if (except.has(id)) except.delete(id);
  else except.add(id);
  return { all: folds.all, except };
}

/** Folds as kept (`library:albums:folded`), as they were where it is not one. */
export function foldsOf(kept: string | null): Folds {
  try {
    const read = JSON.parse(kept ?? 'null') as { all?: unknown; except?: unknown } | null;
    if (!read || typeof read !== 'object') return NONE_FOLDED;
    const except = Array.isArray(read.except) ? read.except.filter((id): id is string => typeof id === 'string') : [];
    return { all: read.all === true, except: new Set(except) };
  } catch {
    return NONE_FOLDED;
  }
}

/** [folds] as kept. */
export function keptFolds(folds: Folds): string {
  return JSON.stringify({ all: folds.all, except: [...folds.except] });
}
