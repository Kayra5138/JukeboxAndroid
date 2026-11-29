/**
 * Which rows of a long page are up, where the page works that out itself
 * rather than leaving it to a list of React Native's: see `ZoomPage`.
 *
 * A list of React Native's keeps its own count of what it has drawn, and
 * can only be the whole of what scrolls. A page that scrolls something else
 * with its rows -- shelves over them -- and changes what its rows are under
 * a pinch needs to know exactly which rows are up at every moment, and to
 * decide it from one number, how far down the page is. The rows are where
 * they are by arithmetic ({@link Laid}), so that is a sum, done here apart
 * from React for a test to run it.
 */

/** Rows one under another, each at a place known before any is drawn. */
export type Laid = {
  count: number;
  /** How tall they all are together. */
  height: number;
  /** How far down row [index] begins; at `count`, where the last ends. */
  topOf: (index: number) => number;
  /** The row at a height, the first or the last for a height off either end. */
  at: (y: number) => number;
};

/** Rows all of one height. */
export function laidEvenly(count: number, each: number): Laid {
  return {
    count,
    height: count * each,
    topOf: (index) => index * each,
    at: (y) => Math.max(0, Math.min(count - 1, Math.floor(y / Math.max(1, each)))),
  };
}

/** Rows of whatever heights: [tops] is where each begins and, one past the last, where that ends. */
export function laidAt(tops: readonly number[]): Laid {
  const count = Math.max(0, tops.length - 1);
  return {
    count,
    height: tops[count] ?? 0,
    topOf: (index) => tops[Math.max(0, Math.min(count, index))] ?? 0,
    // The last to begin at or above it.
    at: (y) => {
      let low = 0;
      let high = count - 1;
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        if ((tops[middle] ?? 0) <= y) low = middle;
        else high = middle - 1;
      }
      return Math.max(0, low);
    },
  };
}

/** A run of rows, both ends counted; none where `last` is before `first`, and then still somewhere: see {@link spanBetween}. */
export type Span = { first: number; last: number };

export function sameSpan(a: Span, b: Span): boolean {
  return a.first === b.first && a.last === b.last;
}

/**
 * The rows any part of which is between two heights.
 *
 * Where there are none it is still an answer with a place, an empty run at
 * the end of the rows nearer the heights asked about: what is put up next
 * starts from there (see {@link nextSpan}).
 */
export function spanBetween(laid: Laid, from: number, to: number): Span {
  if (laid.count === 0 || to <= 0) return { first: 0, last: -1 };
  if (from >= laid.height) return { first: laid.count, last: laid.count - 1 };
  const last = laid.at(to);
  // A row that only begins where the heights end is not between them.
  return { first: laid.at(Math.max(0, from)), last: laid.topOf(last) >= to ? Math.max(0, last - 1) : last };
}

/**
 * The rows to have up next, given those up now ([have]), those in sight
 * ([seen]) and those wanted in the end, in sight and for some way either
 * side of it ([wanted]).
 *
 * What is in sight is put up whatever it takes. Past that no more than
 * [most] rows are added at a time, the side the page is moving toward first
 * ([down]): a list flung puts up a few rows at each step of it, each step
 * short enough to fit in a frame, where everything wanted at once was one
 * long step and a frame missed. Rows no longer wanted are let go at once,
 * which costs little. What is up and nowhere near what is in sight -- the
 * page taken somewhere else in one go, by its scroll bar -- is let go
 * whole, and the rows there begun from what is in sight.
 */
export function nextSpan(have: Span, seen: Span, wanted: Span, most: number, down: boolean): Span {
  if (wanted.last < wanted.first) return seen;
  const kept = { first: Math.max(have.first, wanted.first), last: Math.min(have.last, wanted.last) };
  const apart = kept.last < kept.first || kept.last < seen.first - 1 || kept.first > seen.last + 1;
  let first = apart ? seen.first : Math.min(kept.first, seen.first);
  let last = apart ? seen.last : Math.max(kept.last, seen.last);
  let left = Math.max(0, most);
  const further = () => {
    const more = Math.min(left, wanted.last - last);
    if (more > 0) {
      last += more;
      left -= more;
    }
  };
  const back = () => {
    const more = Math.min(left, first - wanted.first);
    if (more > 0) {
      first -= more;
      left -= more;
    }
  };
  if (down) {
    further();
    back();
  } else {
    back();
    further();
  }
  return { first, last };
}
