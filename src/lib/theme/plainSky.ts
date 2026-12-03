import { contrast, fromLch, toLch, withAlpha } from './colour.ts';
import { effectsOf, laid, withEffects } from './effects.ts';
import type { Palette, Theme } from './tokens.ts';

/**
 * Whether a theme's page is more than a gradient: a photograph, the cover's
 * sky, or shapes drawn over its sky. What the plain background of glass
 * changes, and nothing else.
 */
export function hasDrawnSky(theme: Theme): boolean {
  const effects = effectsOf(theme.colours);
  return effects != null && (effects.picture != null || effects.coverSky != null || effects.pattern != null);
}

/** The writing on a page, which a plain page is read under at 4.5:1. */
const INK = ['text', 'textSecondary', 'textMuted', 'textFaint', 'accent'] as const satisfies readonly (keyof Palette)[];

/**
 * How far apart the writing and each colour of a plain page are kept: 4.5:1,
 * and a little over, since the page is its colours laid over one another
 * and what they make between them is a shade off either.
 */
const READ_AT = 4.6;

/**
 * A colour of a plain page lifted to be read on: as little of the page's own
 * colour (`bg`) laid over it as lets every level of writing be read on it.
 * A photograph was not held to be read over everywhere (`readOver`), its
 * busy parts under the cards; a plain page is, all of it.
 */
export function liftedToRead(c: Palette, colour: string): string {
  for (let step = 0; step <= 20; step++) {
    const ground = laid(withAlpha(c.bg, step / 20), colour);
    if (INK.every((ink) => contrast(c[ink], ground) >= READ_AT)) return ground;
  }
  return c.bg;
}

/**
 * How light a plain page's colours are at the least on a light page, and at
 * the most on a dark one, as OKLCH counts it: the glows, and the gradient
 * under them nearer white or black still. The colours of the picture are
 * kept, and only their lightness taken towards the page's (1 Dec, Kayra:
 * "darker on the dark glass, whiter on the light").
 */
const LIGHT = { glow: 0.8, ground: 0.9 } as const;
const DARK = { glow: 0.42, ground: 0.22 } as const;

/** How much deeper still a dark page's glows are than the picture, under that ceiling. */
const DEEPER = 0.85;

/** How much of its colour the gradient under the glows keeps: a little less than they do, to be the ground they stand on. */
const GROUND_COLOUR = 0.8;

/**
 * [colour] of a picture as its plain page has it: its hue and how colourful
 * it is, its lightness taken towards white on a light page or black on a
 * dark one ([ground] the further, for the gradient under the glows), and
 * lifted to be read on.
 */
function toned(c: Palette, colour: string, dark: boolean, ground: boolean): string {
  const lch = toLch(colour);
  const l = dark
    ? ground ? Math.min(lch.l, DARK.ground) : Math.min(lch.l, DARK.glow) * DEEPER
    : Math.max(lch.l, ground ? LIGHT.ground : LIGHT.glow);
  return liftedToRead(c, fromLch({ l, c: lch.c * (ground ? GROUND_COLOUR : 1), h: lch.h }));
}

/** Where the glows are, in per cent across and down, and how far each reaches: high on the left, across from it on the right, low on the left (`picture.plain`). */
const GLOWS = [
  [12, 10, 60],
  [92, 40, 58],
  [20, 88, 62],
] as const;

/**
 * A picture's page made plain (1 Dec, Kayra): three soft glows, each the
 * colour the picture is where it stands, over a gradient from the colour of
 * its top to that of its foot (`picture.plain`), toned to the page.
 */
function plainPage(c: Palette, dark: boolean, plain: { glows: readonly [string, string, string]; top: string; foot: string }): string[] {
  const glows = plain.glows.map((colour, at) => {
    const glow = toned(c, colour, dark, false);
    const [x, y, reach] = GLOWS[at]!;
    return `radial-gradient(circle at ${x}% ${y}%, ${withAlpha(glow, 0.9)} 0%, ${withAlpha(glow, 0)} ${reach}%)`;
  });
  return [...glows, `linear-gradient(180deg, ${toned(c, plain.top, dark, true)} 0%, ${toned(c, plain.foot, dark, true)} 100%)`];
}

/*
  A theme with its page plain, made once for each theme and kept, so that it
  is the same object for as long as the theme is: what is drawn with it is
  remembered by it (`makeStyles`), as `withRoundness` keeps its own.
*/
const plain = new WeakMap<Theme, Theme>();

/**
 * [theme] with its page a plain gradient, as the themes of glass were before
 * they had photographs (1 Dec, Kayra: the plain background of glass). A
 * photograph gives way to three soft glows of the colours it is where they
 * stand, over a gradient from its top to its foot (`picture.plain`), nearer
 * white on a light page and black on a dark one, and read on. The cover's
 * sky is its mesh of its main colours alone (`Effects.plainSky`,
 * `plainSkyOf`); shapes over a sky are left out. The glass, the ink
 * and the rest are as they were. A theme with none of these is itself.
 */
export function withPlainSky(theme: Theme): Theme {
  const effects = effectsOf(theme.colours);
  if (!effects || !hasDrawnSky(theme)) return theme;
  let made = plain.get(theme);
  if (!made) {
    const colours: Palette = { ...theme.colours };
    const picture = effects.picture;
    withEffects(colours, {
      ...effects,
      picture: undefined,
      pattern: undefined,
      backdrop: picture ? plainPage(colours, theme.base === 'dark', picture.plain) : effects.backdrop,
      ...(effects.coverSky ? { plainSky: true as const } : null),
    });
    made = { ...theme, colours };
    plain.set(theme, made);
  }
  return made;
}
