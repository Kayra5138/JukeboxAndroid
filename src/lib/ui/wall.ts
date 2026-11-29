/**
 * A wall of covers worked out: which entries are in which row, under which
 * headings, and how big everything is for a width. Apart from React, for
 * whatever draws a wall to agree to the point on where each cover is -- the
 * walls a list is pinched out into (`CoverGrid`) and those under the shelves
 * (`ZoomPage`) -- and for a test to run it.
 */

/** Between the wall and the sides of the screen. */
export const WALL_PAD = 12;
/** Between its covers. */
export const WALL_GAP = 6;
/** Between the covers of the walls of thirteen and twenty-one, where six would be half a cover. */
export const WALL_NARROW_GAP = 2;
/** From how many to a row the covers are too small to be pressed one by one: the row is pressed, and where. */
export const WALL_DENSE = 13;

export type WallRow<T> =
  | { kind: 'head'; key: string; label: string }
  | { kind: 'row'; key: string; label: string; cells: { item: T; at: number }[] };

/**
 * The rows of a wall [columns] across: the entries in their order, a new row
 * begun under a heading of its own wherever [sectionOf] says another one.
 * And for each entry, by its place in the list, which row it is in.
 */
export function wallRows<T>(
  items: readonly T[],
  columns: number,
  sectionOf?: (item: T) => string,
  labelOf?: (item: T, at: number) => string
): { rows: WallRow<T>[]; rowOf: number[] } {
  const rows: WallRow<T>[] = [];
  const rowOf: number[] = [];
  let section: string | null = null;
  let cells: { item: T; at: number }[] = [];
  const flush = () => {
    const first = cells[0];
    if (first) {
      for (const one of cells) rowOf[one.at] = rows.length;
      rows.push({ kind: 'row', key: `r${first.at}`, label: section ?? labelOf?.(first.item, first.at) ?? '', cells });
    }
    cells = [];
  };
  items.forEach((item, at) => {
    if (sectionOf) {
      const here = sectionOf(item);
      if (here !== section) {
        flush();
        section = here;
        rows.push({ kind: 'head', key: `h${at}`, label: here });
      }
    }
    cells.push({ item, at });
    if (cells.length === columns) flush();
  });
  flush();
  return { rows, rowOf };
}

/** How big a wall's parts are. */
export type WallMeasure = {
  columns: number;
  /** Whether each cover has its name under it. */
  named: boolean;
  /** Whether a row is pressed as one: see {@link WALL_DENSE}. */
  dense: boolean;
  gap: number;
  /** A cover's side. */
  cell: number;
  rowHeight: number;
  headHeight: number;
};

/**
 * A wall [columns] across measured for a [width].
 *
 * The names under each cover are as tall as the phone's size of type makes
 * them ([fontScale]): kept at the size for the usual one, larger names ran
 * into the row below. Not dense with a screen reader on ([reader]): a row
 * that is one press, the cover picked by where across it the finger lands,
 * is no cover at all to a reader, which presses the middle of what it has
 * chosen.
 */
export function wallMeasure(columns: number, width: number, fontScale: number, detailed: boolean, reader: boolean): WallMeasure {
  const named = columns <= 3;
  const dense = columns >= WALL_DENSE && !reader;
  const gap = dense ? WALL_NARROW_GAP : WALL_GAP;
  const cell = width > 0 ? (width - WALL_PAD * 2 - gap * (columns - 1)) / columns : 0;
  const lines = Math.min(fontScale, 2);
  return {
    columns,
    named,
    dense,
    gap,
    cell,
    rowHeight: cell + (named ? Math.ceil((detailed ? 40 : 24) * lines) : gap),
    headHeight: columns >= 8 ? 34 : 42,
  };
}

/** Which cover of a row a point across it is on. */
export function wallCellAt(measure: WallMeasure, x: number): number {
  return Math.max(0, Math.min(measure.columns - 1, Math.floor((x - WALL_PAD) / Math.max(1, measure.cell + measure.gap))));
}
