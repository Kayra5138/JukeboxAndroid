/**
 * The app's measures: how big writing is, how round corners are, how far
 * apart things stand. Chosen once, with Kayra, on 19 November 2026 (Balanced
 * type, Soft corners, Dense spacing, a 46 cover in a row), and taken from
 * here by every building block rather than written out as a number in each:
 * see CLAUDE.md §3–4.
 *
 * Colours are the theme's (`tokens.ts`); these are the same in every theme.
 */

/** Sizes of writing, by what it is for. Six, where there were ten body sizes and seven titles. */
export const TYPE = {
  /** A section's small capitals over a card. */
  label: 11,
  /** A line under a card, a hint, a note after something was done. */
  hint: 12.5,
  /** The line under a title: an artist, an explanation, a value beside a row. */
  small: 13,
  /** A row's name, a button's word: what is read. */
  body: 15.5,
  /** A dialog's or a card's own heading. */
  heading: 16,
  /** The name at the head of a record, a list, a show or a book (`MediaHead`). */
  head: 22,
  /** A page's or a tab's title. */
  title: 24,
} as const;

/** The line height that goes with each size where lines can wrap. */
export const LEADING = {
  hint: 18,
  small: 18,
  body: 21,
} as const;

/**
 * The height of one line of writing of [size] that has to keep its height
 * whatever it is written in: a name on the bar of what is playing, on a row,
 * on a button, in a tray. Left to the phone, a line takes the height of the
 * tallest font any of its letters is drawn from, and Japanese, Chinese and
 * others are drawn from fonts taller than the app's: a Japanese name made the
 * bar of what is playing taller (29 Nov, Kayra). As tall as a line of the
 * app's own font was measured to be on the phone (15.5 to 21, 12.5 to 17.4),
 * so that nothing in Latin letters moves.
 */
export const lineFor = (size: number): number => Math.round(size * NATURAL_LINE * 2) / 2;
const NATURAL_LINE = 1.36;

/** How round corners are: what each kind of thing is rounded by, at one step of roundness. */
export type Radii = {
  /** A tick box. */
  readonly check: number;
  /** A button, a field, a control on the bar. */
  readonly control: number;
  /** A card, a dialog. */
  readonly card: number;
  /** A chip, a pill-shaped button: its ends half circles, or squared off where nothing is round. */
  readonly pill: number;
  /** A cover, in a row of a list and wherever else. */
  readonly cover: number;
};

/**
 * How round the app's corners are, chosen in Settings (24 Nov, Kayra): from
 * square to very round, in five steps each of which has been looked at, the
 * middle one the app as it was. Every corner is read from the theme in use
 * (`useColours().radius`, the `c` of `makeStyles`), so that a step chosen is
 * every corner at once. What is round, not rounded (a round button, a face,
 * a dot), is [ROUND] at every step.
 */
export const ROUNDNESS = ['sharp', 'slight', 'normal', 'round', 'rounder', 'roundest', 'fullest'] as const;
export type Roundness = (typeof ROUNDNESS)[number];

/** The corners as they were before there was a choice, the middle step: four, where there were eleven. */
const NORMAL = { check: 5, control: 10, card: 14, cover: 6 } as const;
/*
  Each step the middle's corners times as much. Two past what was the last
  (26 Nov, Kayra: "not round enough even at the most"): a control is a pill
  at twice already, being no taller than that is round, so the two are for
  cards, panes and covers.
*/
const SCALE: Record<Roundness, number> = { sharp: 0, slight: 0.5, normal: 1, round: 1.5, rounder: 2, roundest: 3, fullest: 4 };

/**
 * The corners at one step of roundness, and the covers' at their own step
 * [covers]: pictures of records have a setting of their own, apart from
 * the cards and buttons round them (28 Nov, Kayra). Left out, the same step.
 */
export function radiiAt(level: Roundness, covers: Roundness = level): Radii {
  const by = SCALE[level];
  return {
    check: Math.round(NORMAL.check * by),
    control: Math.round(NORMAL.control * by),
    card: Math.round(NORMAL.card * by),
    cover: Math.round(NORMAL.cover * SCALE[covers]),
    pill: level === 'sharp' ? 0 : ROUND,
  };
}

/**
 * The corner of a cover [size] across, rounded more the larger it is ([share]
 * of it, never less than [least]) as covers have always been, and by the step
 * of roundness chosen: square at the first, twice as round at the last.
 */
export function coverCorner(radius: Radii, size: number, share = 0.09, least: number = NORMAL.cover): number {
  return Math.round(Math.max(least, size * share) * (radius.cover / NORMAL.cover));
}

/** How round a step is, as a share of the middle step's corners: for what rounds by itself, as the widget's cover does. */
export function scaleOf(level: Roundness): number {
  return SCALE[level];
}

/**
 * A cover's corner that is [normal] at the middle step of the covers' own
 * corners, at the step they are set to: for a cover drawn at one size, the
 * player's or a page's head, which is not rounded by its size as
 * `coverCorner` rounds one (28 Nov, Kayra: covers have their own corners).
 */
export function coverAtStep(radius: Radii, normal: number): number {
  return Math.round((normal * radius.cover) / NORMAL.cover);
}

/** A corner drawn at [normal] at the middle step, at the step chosen: for pictures of the app drawn small (the theme picker's). */
export function atStep(radius: Radii, normal: number): number {
  return Math.round((normal * radius.control) / NORMAL.control);
}

/** What is round at every step: a round button, a face, a dot. Half of anything it is put on. */
export const ROUND = 999;

/** Steps of space, the only ones used between and inside things. */
export const SPACE = {
  /** Between the lines of one thing: a title and the line under it. */
  xxs: 2,
  xs: 4,
  s: 8,
  m: 12,
  l: 16,
  /** Between two cards, always: they never touch (CLAUDE.md §6). */
  xl: 24,
} as const;

/** A row of a card or a list: its padding, top and bottom and at the sides. */
export const ROW = { vertical: 12, horizontal: 14 } as const;

/**
 * A page's own margins: at the sides, above its first card, and under its
 * last, past whatever keeps it clear of the bars along the foot. The last is
 * generous on purpose (32, and 72 more), so that the last row can always be
 * scrolled up into the open, whatever the bars measure and however the page
 * was opened. See `usePageRoom`.
 */
export const PAGE = { side: 16, top: 16, bottom: 32 + 72 } as const;

/** The space between two cards, and between a card and the heading of the next. */
/** How wide a card floating over a page may be: as a phone's, on a tablet or a phone on its side. */
export const CARD_WIDEST = 480;
export const CARD_GAP = SPACE.xl;

/** A tick box or a round choice: one size wherever it is. */
export const CHECK = 20;

/** A mark on a button, or beside a word: play, pause, shuffle. */
export const ICON = 20;

/** The same beside a word on a small button, or in a close line: Continue, Pause. */
export const ICON_SMALL = 14;

/**
 * The height of a thing to be pressed: a finger's, and a smaller one in a row or a card's corner; and the width of
 * each of the marks pressed at the end of a row (`RowControl`), side by side, the rest of a finger given round them.
 */
export const TOUCH = { normal: 44, small: 36, row: 32 } as const;

/**
 * The controls over a list: the search box, the switch of views and the buttons beside them, all as tall as each
 * other; and the width of a button that says a word under its name (`LabelButton`), wide enough for the longest
 * order or look in any language the app speaks and the same for all of them, so that what is beside it does not
 * breathe in and out as it changes; and the room between two rows of them (`ControlBar`), the same over every list
 * (24 November 2026, Kayra). Their corners are one rounding (`Radii.control`), and what moves inside one of them (the
 * mark of a tray, a knob) is [inset] in from its edge and rounded to match (`controlInner`), so that one shape sits in
 * the other. They are all drawn
 * by `controlFace`: a change here is a change to every one of them, on every tab.
 */
export const CONTROL = { height: 40, labelWidth: 56, gap: 8, inset: SPACE.xxs } as const;
/** The corner of what sits [CONTROL.inset] inside a control rounded by [control]: one shape inside the other. */
export const controlInner = (control: number) => Math.max(0, control - CONTROL.inset);

/** The cover at the head of a record, a list, a show or a book: one size for all of them (19 November 2026). */
export const HEAD_COVER = 96;

/** The cover in a row of a list: one size for every list. */
export const ROW_COVER = 46;

/** A record's cover over its songs in the albums list, bigger than a row's: it heads them (21 Dec, Kayra). */
export const ALBUM_COVER = 64;

/** And in a close-set row, where many are to be seen at once: the queue, a picker (19 November 2026). */
export const ROW_COVER_COMPACT = 36;

/** A cover on a shelf: the shelves over the tracks, and the lists pinned to the head of the Lists tab. */
export const SHELF_COVER = 116;

/** How faint something switched off is. */
export const DISABLED = 0.35;

/**
 * How far the edge of something that scrolls fades out where there is more of it past that edge: the column down
 * the left of a page held sideways, which does not otherwise look as if it moves (20 November 2026).
 */
export const FADE_EDGE = 48;

/** How thick a bar of how far something has got is: a download, a list being made, a part of a book (`ProgressBar`). */
export const PROGRESS = 3;

/** The column of times down a list of points in something long: its marks, its chapters (`TimedRow`). */
export const TIME_COLUMN = 56;
