import { compareNames } from '../media/sort.ts';

/**
 * The orders the Lists tab can put the lists people made in: as last played
 * or opened (the order they are read in), by name, newest made first, by how
 * many songs, by how long they play, and in an order of somebody's own,
 * moved one place at a time. Favorites is put in order with the rest only
 * once it is no longer pinned at the head of the tab.
 */
export const LIST_ORDERS = ['played', 'name', 'made', 'songs', 'length', 'manual'] as const;
export type ListOrder = (typeof LIST_ORDERS)[number];

/** The order after [order], for the button that steps through them. */
export function nextListOrder(order: ListOrder): ListOrder {
  return LIST_ORDERS[(LIST_ORDERS.indexOf(order) + 1) % LIST_ORDERS.length]!;
}

type Orderable = { id: number; name: string; createdAt: number; position?: number | null };

/**
 * [lists] in [order]. [songs] and [seconds] say how many songs a list holds
 * and how long it plays, as the screen counts them against the library; a
 * length not known yet (null) goes after every one that is. Ties go by name,
 * so that two lists of one size do not swap places from one visit to the
 * next. Played is the order the lists came in, which is already that one.
 * In an order of somebody's own, a list given no place yet, made since or
 * never moved, comes after those that have one, as it came.
 */
export function orderLists<T extends Orderable>(
  lists: readonly T[],
  order: ListOrder,
  songs: (list: T) => number,
  seconds: (list: T) => number | null
): T[] {
  if (order === 'played') return [...lists];
  if (order === 'manual') {
    const came = new Map(lists.map((list, at) => [list.id, at]));
    const place = (list: T) => list.position ?? Number.MAX_SAFE_INTEGER;
    return [...lists].sort((a, b) => place(a) - place(b) || came.get(a.id)! - came.get(b.id)!);
  }
  const byName = (a: T, b: T) => compareNames(a.name, b.name) || a.id - b.id;
  const compare: (a: T, b: T) => number =
    order === 'name'
      ? byName
      : order === 'made'
        ? (a, b) => b.createdAt - a.createdAt || byName(a, b)
        : order === 'songs'
          ? (a, b) => songs(b) - songs(a) || byName(a, b)
          : (a, b) => {
              const left = seconds(a);
              const right = seconds(b);
              if (left == null || right == null) return left == null && right == null ? byName(a, b) : left == null ? 1 : -1;
              return right - left || byName(a, b);
            };
  return [...lists].sort(compare);
}
