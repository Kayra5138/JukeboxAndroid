import { contrast, fromLch, mix, toLch } from '../theme/colour.ts';

/**
 * The colours the recap cards are drawn in, and the rule that keeps their
 * writing readable.
 *
 * Every word on a card is white, or white let partly through: the headings and
 * figures at full strength, the lines under them at `CARD_SOFT_ALPHA`. Both
 * have to be read on every colour a card's gradient passes through, the
 * brightest included, because the gradient runs corner to corner and the
 * writing sits all over it. Measured against the three stops alone, which is
 * enough: between two stops a gradient is never lighter than the lighter of
 * them.
 *
 * The bright ends the palettes first had — amber, aqua, a light blue — carried
 * white at less than two to one. They are the same hues still, taken down in
 * lightness only until the writing clears the line, so the cards keep their
 * colours and lose only the glare.
 */

/** How strongly the quieter lines of a card are written: white, this much of the way over the card. */
export const CARD_SOFT_ALPHA = 0.85;

/** What every word on a card has to clear against every stop: WCAG's AA, for ordinary text. */
export const CARD_READ_RATIO = 4.5;

/**
 * A palette per card, and they are meant to clash.
 *
 * A recap read one card at a time has nothing but colour to tell the reader
 * they have moved on; a single house palette across seven cards reads as one
 * long card. Each is three stops rather than two so the corner the heading
 * sits in is darker than the middle.
 */
export const CARD_PALETTES = {
  opening: ['#1B1040', '#4C1D95', '#8E36D9'],
  tracks: ['#052E2B', '#07736B', '#007568'],
  artists: ['#3B0A2A', '#9D174D', '#B2357C'],
  genres: ['#2A1403', '#A94B00', '#866300'],
  clock: ['#07182E', '#1D4ED8', '#2268B8'],
  numbers: ['#170B2E', '#5B21B6', '#7946DF'],
  closing: ['#2B0A3D', '#7209B7', '#C30064'],
  // The tapes apart from the music: sea green for the list of them, the brown of a cassette's paper for the one.
  tapes: ['#052A33', '#0E5E6E', '#15625A'],
  tape: ['#2A1A0B', '#6B4A28', '#7A5226'],
  // The later cards (2 Dec, Kayra): a polaroid's red for the first song, a hotter one for the obsession, green for new faces,
  // a record sleeve's violet for the album, a sea blue for the months, and a rust for what kind of listener.
  first: ['#2A0F14', '#7A1F33', '#A8324F'],
  obsession: ['#2E0606', '#8F1414', '#B3261E'],
  newFaces: ['#0B2216', '#166534', '#16703F'],
  album: ['#1C1530', '#3F3478', '#5B4BB0'],
  months: ['#0A1E2E', '#155E75', '#0C6A84'],
  listener: ['#2B1203', '#9A3412', '#A63F0D'],
} as const satisfies Record<string, readonly [string, string, string]>;

/** The quieter writing as it comes out over [stop]: the white let through, the stop under it. */
export function softOver(stop: string): string {
  return mix(stop, '#ffffff', CARD_SOFT_ALPHA);
}

/** Whether both kinds of writing on a card can be read on [stop]. */
export function readableUnder(stop: string): boolean {
  return (
    contrast('#ffffff', stop) >= CARD_READ_RATIO && contrast(softOver(stop), stop) >= CARD_READ_RATIO
  );
}

/**
 * Stops a card can be written on, from any stops at all.
 *
 * For the colours read out of a cover, which can be as light as the cover is.
 * Each stop is taken down in lightness, its hue and as much of its colour as
 * fits kept, by the least that lets the writing clear the line; one that
 * already does comes back as it was.
 */
export function legibleStops(
  stops: readonly [string, string, string]
): readonly [string, string, string] {
  return [legibleStop(stops[0]), legibleStop(stops[1]), legibleStop(stops[2])];
}

/**
 * One colour a card can be written on: [stop] taken down in lightness, its
 * hue kept, by the least that lets the writing clear the line. What every
 * ground under a card's writing is put through, a gradient's stops, a mesh's
 * pools and a stripe alike (`ground.ts`).
 */
export function legibleStop(stop: string): string {
  if (readableUnder(stop)) return stop;
  const lch = toLch(stop);
  for (let l = lch.l; l >= 0; l -= 0.005) {
    const candidate = fromLch({ ...lch, l });
    if (readableUnder(candidate)) return candidate;
  }
  return '#000000';
}

/**
 * Each kind of listener's own colours and accent (3 Dec, Kayra), as its
 * picture was drawn on: the night sky, a sunrise, a heart, a green that goes
 * round, a compass's blue, a hurried amber, a record's gold, and every colour
 * at once in violet. The card of the kind is drawn in them whatever its
 * cover, unless the theme's are chosen.
 */
export const LISTENER_PALETTES: Record<string, readonly [string, string, string]> = {
  night: ['#070b22', '#141a3a', '#1e2550'],
  early: ['#2e1f52', '#7a3a62', '#a04a6a'],
  devoted: ['#2a0614', '#6a1430', '#8a1d40'],
  repeat: ['#0b241f', '#164036', '#1e5246'],
  explorer: ['#08182c', '#0f2440', '#1d4a6e'],
  restless: ['#1e1206', '#3a2410', '#5a3410'],
  whole: ['#120e06', '#2a2010', '#3a2a10'],
  allRounder: ['#1e1430', '#2a1a3a', '#4a2a5e'],
};

export const LISTENER_ACCENTS: Record<string, string> = {
  night: '#fff2b0',
  early: '#ffe08a',
  devoted: '#ff8fa8',
  repeat: '#b8f5a0',
  explorer: '#9ad0ff',
  restless: '#ffcf4a',
  whole: '#ffcf4a',
  allRounder: '#e5b8ff',
};
