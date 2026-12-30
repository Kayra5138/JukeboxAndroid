import { contrast, fromLch, inkOn, luminance, mix, readableOn, toLch } from './colour.ts';
import type { CoverHue, Palette } from './tokens.ts';

/** The four tokens that are the accent: the colour, what is written on it, and its two quieter fills. */
export type Accent = Pick<Palette, 'accent' | 'onAccent' | 'accentMuted' | 'accentSoft'>;

/**
 * Below this much chroma a colour is a grey with an opinion. An accent made
 * from one is a grey accent, which says nothing about what is selected.
 */
const GREY = 0.035;

/**
 * Where an accent has to sit to be one on a dark theme.
 *
 * Light enough to be read as text on a card, and no lighter than leaves it a
 * colour: past the top of this it is on its way to white. The default
 * accent's own lightness is about 0.77, in the middle of the range.
 *
 * Strong enough to be told from the text beside it, and no stronger than the
 * default is: a cover in full-strength magenta should colour the app, not
 * shout over the cover.
 */
const LIGHTEST = 0.84;
const DARKEST = 0.72;
const WEAKEST = 0.09;
const STRONGEST = 0.15;

/**
 * An accent from a cover's colour, on the neutrals it will be used with.
 *
 * The cover's colour is only ever a hue to start from. Covers are dark more
 * often than not, and a colour lifted straight off one — a navy, an oxblood —
 * is a fine colour and no accent at all: as text on a dark card it cannot be
 * read. So the hue is kept and the rest is chosen: the lightness and the
 * strength are brought inside a range in which any hue reads as an accent,
 * and then checked, and lifted further if need be, until it clears 4.5:1 on
 * every ground an accent is written on.
 *
 * Null for no colour or for a grey, and the caller keeps the accent it had:
 * a black-and-white cover has nothing to say about colour.
 */
export function accentFrom(cover: string | null | undefined, neutrals: Palette): Accent | null {
  if (!cover) return null;
  const from = toLch(cover);
  // A colour that could not be read comes back as black, which is a grey.
  if (from.c < GREY) return null;

  const placed = fromLch({
    l: Math.max(DARKEST, Math.min(LIGHTEST, from.l)),
    c: Math.max(WEAKEST, Math.min(STRONGEST, from.c)),
    h: from.h,
  });
  const accent = readableOn(
    placed,
    [neutrals.bg, neutrals.bar, neutrals.surface, neutrals.surfaceRaised],
    4.5
  );

  return {
    accent,
    onAccent: inkOn(accent, neutrals.bg, '#ffffff'),
    // The proportions the default theme's own two fills are of its accent and its page.
    accentMuted: mix(neutrals.bg, accent, 0.32),
    accentSoft: mix(neutrals.bg, accent, 0.12),
  };
}

/**
 * The one colour of a cover to make an accent of, out of the few it gave.
 *
 * The cover is read as three stops, dark to light. The first two are the hue
 * most of the cover is; the last may be a second hue altogether, there for a
 * gradient to run to. The accent wants the main one, and of its two stops the
 * middle, which is the one with the most colour left in it.
 */
export function coverColour(stops: readonly string[] | null | undefined): string | null {
  if (!stops || stops.length === 0) return null;
  return stops[Math.min(1, stops.length - 1)] ?? null;
}

/** A cover as it was read: the stops, and where it is known the colour they were made from. */
export type CoverReading = { stops: readonly string[]; main?: string | null; hues?: readonly (readonly number[])[] };

/**
 * The stops of a cover that has a colour, and nothing for one that has not.
 *
 * The stops cannot be asked. They are made for a gradient, which must never
 * be colourless, so the reader gives every cover's a saturation whether the
 * cover had one or not; and a grey's hue being nought, which is red's, a
 * black-and-white cover arrives here as three shades of brick. The grey
 * check in `accentFrom` then passes it, quite correctly.
 *
 * `main` is the colour the stops were made from, untouched, and it is the
 * one judged — by the same measure, since a grey is a grey whoever asks. A
 * grey one means no cover as far as an accent goes, and the theme keeps its
 * own.
 *
 * An older build of the app answers the stops alone. There is then nothing
 * to judge by and they are passed on as they always were.
 */
export function colouredStops(
  reading: CoverReading | readonly string[] | null | undefined
): readonly string[] | null {
  if (!reading) return null;
  const { stops, main }: CoverReading = isStops(reading) ? { stops: reading } : reading;
  if (!stops || stops.length === 0) return null;
  if (typeof main === 'string' && toLch(main).c < GREY) return null;
  return stops;
}

/**
 * The families of colour a reading has, as Cover glass and a recap card's
 * mesh want them (`CoverHues.kt`); null where there was no reading, or no
 * families read, and empty for a grey cover.
 */
export function huesOf(read: CoverReading | readonly string[] | null | undefined): readonly CoverHue[] | null {
  if (!read || isStops(read)) return null;
  const hues = read.hues;
  if (!hues) return null;
  return hues.map(([hue = 0, chroma = 0, weight = 0]) => ({ hue, chroma, weight }));
}

/** `Array.isArray` loses a readonly array's type; this keeps it. */
function isStops(reading: CoverReading | readonly string[]): reading is readonly string[] {
  return Array.isArray(reading);
}

/** Whether what is written on an accent can be read there; for the tests, and for anyone doubting. */
export function accentReads(accent: Accent, neutrals: Palette): boolean {
  return (
    contrast(accent.onAccent, accent.accent) >= 4.5 &&
    contrast(accent.accent, neutrals.surface) >= 4.5 &&
    contrast(neutrals.text, accent.accentSoft) >= 4.5
  );
}

/**
 * How much of the cover's colour each neutral of a cover theme takes, by
 * night and by day, as chroma in OKLCH: a touch on the page, a little more as
 * a surface rises, most on the lines and the chosen one (8 Dec, Kayra: only
 * the accent moving left most of the theme plain; "not a rainbow, but a
 * change that is seen"). Each keeps its own lightness, so that nothing on it
 * reads any less; the writing stays as it was.
 */
const TINTS: Record<'dark' | 'light', Partial<Record<keyof Palette, number>>> = {
  dark: { bg: 0.022, bar: 0.026, surface: 0.03, surfaceRaised: 0.034, border: 0.04, borderStrong: 0.045, selected: 0.05, switchTrack: 0.04 },
  light: { bg: 0.018, bar: 0.016, surface: 0.01, surfaceRaised: 0.02, border: 0.03, borderStrong: 0.035, selected: 0.04, switchTrack: 0.03 },
};

/**
 * [neutrals] turned toward the hue of [cover] as `TINTS` has it, or null
 * where the cover has no colour to turn them to.
 */
export function neutralsFrom(cover: string | null | undefined, neutrals: Palette, base: 'dark' | 'light'): Palette | null {
  if (!cover) return null;
  const from = toLch(cover);
  if (from.c < GREY) return null;
  const turned: Palette = { ...neutrals };
  for (const [token, chroma] of Object.entries(TINTS[base]) as [keyof Palette, number][]) {
    const was = neutrals[token];
    if (typeof was !== 'string' || !/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(was)) continue;
    (turned[token] as string) = turnedTo(was.slice(0, 7), Math.max(toLch(was.slice(0, 7)).c, chroma), from.h) + was.slice(7);
  }
  return turned;
}

/**
 * [colour] at [chroma] of hue [hue], as light as it was to a contrast
 * check (its luminance), not only to the eye: at the same OKLCH lightness a
 * red is darker by luminance than a grey, and writing over it read a little
 * less (8 Dec, measured: 4.39:1 where the grey gave 4.5).
 */
function turnedTo(colour: string, chroma: number, hue: number): string {
  const want = luminance(colour);
  let low = 0;
  let high = 1;
  let made = colour;
  for (let step = 0; step < 24; step++) {
    const l = (low + high) / 2;
    made = fromLch({ l, c: chroma, h: hue });
    if (luminance(made) < want) low = l;
    else high = l;
  }
  return made;
}
