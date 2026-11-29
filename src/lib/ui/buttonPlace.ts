/**
 * Where the floating downloads button stands, held and dragged there (24 Nov,
 * Kayra): against the left or the right side of the screen, and [up] points
 * above its place at the foot, over the bars there; nought is at the foot.
 *
 * Nothing here knows about React or the database, so it can be tested.
 */
export type ButtonPlace = { readonly side: 'left' | 'right'; readonly up: number };

/** Where it starts: the foot of the right side, by the thumb. */
export const AT_FOOT: ButtonPlace = Object.freeze({ side: 'right', up: 0 });

/** A place as it is kept, `'right:0'`; the foot of the right side for anything else. */
export function placeOf(text: string | null | undefined): ButtonPlace {
  const match = /^(left|right):(\d+(?:\.\d+)?)$/.exec(text ?? '');
  if (!match) return AT_FOOT;
  return { side: match[1] as ButtonPlace['side'], up: Number(match[2]) };
}

export function placeText(place: ButtonPlace): string {
  return `${place.side}:${Math.round(Math.max(0, place.up))}`;
}

/**
 * Where the button goes when it is let go: to the nearer side, its middle
 * judged against the middle of the screen, at the height it was let go at,
 * no higher than [highest] and no lower than the foot. Let go within [catch]
 * of the foot, it goes to the foot, where it is usually wanted back.
 */
export function landing({
  from,
  leftEdge,
  rightEdge,
  size,
  width,
  dx,
  dy,
  highest,
  catchAt,
}: {
  /** Where it was taken from, as it was drawn: no higher than [highest]. */
  from: ButtonPlace;
  /** Where its left edge stands against either side. */
  leftEdge: number;
  rightEdge: number;
  size: number;
  width: number;
  /** How far it was dragged, right and down. */
  dx: number;
  dy: number;
  highest: number;
  catchAt: number;
}): ButtonPlace {
  const startX = from.side === 'right' ? rightEdge : leftEdge;
  const middle = startX + dx + size / 2;
  const side = middle < width / 2 ? 'left' : 'right';
  const up = Math.min(Math.max(from.up - dy, 0), Math.max(highest, 0));
  return { side, up: up < catchAt ? 0 : up };
}
