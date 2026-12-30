import { contrast, parseColour, toHex, withAlpha } from './colour.ts';
import { softened } from './softShadow.ts';
import { warmed, warmthGains } from './warmth.ts';
import type { Palette } from './tokens.ts';

/**
 * What a theme does besides choose colours: light, depth, and glass.
 *
 * Every theme but a few is a palette and nothing else — flat fills, told
 * apart by their shade. A theme with effects is still a palette, and every
 * screen still asks it for the same tokens; what it adds is said here, once,
 * and reaches the screens through the handful of helpers below. No screen
 * asks whether the theme in use has effects, any more than it asks whether
 * the theme is a dark one.
 *
 * There are four things such a theme can do, and they are all it can do:
 *
 *   A page that is not one colour. `backdrop` is laid over `bg` wherever a
 *   page is drawn: gradients, as many as wanted, the first on top.
 *
 *   Surfaces that let the page through. That needs nothing from here at all:
 *   the theme writes `surface` and its neighbours with an alpha, and a card
 *   is glass because its fill is. Over a page that is all slow gradient this
 *   is the whole of frosted glass — blurring what is already smooth changes
 *   nothing — which is why no card in the app carries a blur.
 *
 *   A finish on those surfaces: a `sheen` of light across the top, and a
 *   `shadow` that is the rim catching it and the surface standing off the
 *   page. They ride on `outlined`, which every surface in the app already
 *   goes through to be given its edge; the line itself is the theme's
 *   `outline`, as it is in the theme that is there for being read. A
 *   control — a button, a tray, a chip — can be given a finish of its own,
 *   through `outlinedControl`, which is how glass becomes a bead.
 *
 *   A `veil` over whatever a sheet or a dialog is opened on, which is the
 *   one place glass has something sharp behind it and has to blur it.
 *
 * The gradients are written as CSS writes them, since that is how React
 * Native takes them. A mistake in one is not an error: the whole background
 * is dropped without a word, so the tests read every one of them.
 */
export type Effects = {
  /**
   * What a page is, over `bg`: gradients, the first on top.
   *
   * It should begin, at the top, at `bg` or near it. The bar a pushed screen
   * has over it is drawn by the phone in one flat colour, `bg`, and the page
   * starts under it.
   */
  backdrop: readonly string[];
  /**
   * A photograph under the backdrop, for a page that is a place and not a
   * light: Aero's sky over grass. The backdrop is then a wash over it, as
   * much of it as keeps every line readable on whatever part of the picture
   * it falls.
   *
   * The picture itself is not here, since this file is read where pictures
   * cannot be (the tests): it is named, and the page draws what the name
   * stands for (`components/backdropPictures.ts`). Beside the name are the
   * picture's colours as measured once, which is what the tests read it
   * against — its commonest colours, its darkest and its lightest pixel —
   * and the colour of its top, where the page has to meet the flat `bg` of
   * the bar over a pushed screen.
   */
  picture?: {
    name: BackdropPicture;
    colours: readonly string[];
    top: string;
    /**
     * The colour of its foot as it is seen, with what is laid over it: what
     * the foot of the screen fades to behind the bars that float there
     * (`FootFade`), which in the page's flat colour was a band of sky blue
     * over grass (26 Nov, Kayra).
     */
    foot?: string;
    /**
     * False for a picture shown as it is, with nothing over it, where the
     * writing on the page is not held to be read over every part of it: a
     * trial (25 Nov, Kayra: "without a wash, and I will edit the picture if
     * need be"). The page's colour, the bars, the cards are measured as
     * ever; the picture's own colours are left out.
     */
    readOver?: false;
    /**
     * The picture's colours where the plain background of glass has them
     * (`withPlainSky`, 1 Dec, Kayra: "true to the picture"): each the
     * average of it, as seen with its wash, round where a glow of the plain
     * page is (`GLOWS`: high on the left, across from it on the right, low
     * on the left), and along its top and its foot, measured once from the
     * picture cut as the upright page draws it. What the picture is there,
     * and not its commonest colours, which were yellows on an orange picture.
     */
    plain: { glows: readonly [string, string, string]; top: string; foot: string };
    /**
     * Where an upright screen cuts a picture wider than it, as a share of the
     * way across: nought its left edge, one its right. The middle unless the
     * theme says otherwise (DORFic its left, 2 Dec, Kayra).
     */
    upright?: number;
  };
  /**
   * How much of `bg` a bar that blurs what is under it is washed with, where
   * the theme says so rather than leaving it to be worked out.
   *
   * Worked out, a bar's wash keeps its writing at 4.5:1 over black and
   * white passing under it, which in a light theme with dark ink is most of
   * the bar: glass in name only. A theme whose page is light all over, and
   * whose bars are mostly over that page and its glass, can take on a
   * thinner wash, knowing that a dark cover going under the tabs dims their
   * names while it passes (25 Nov, Kayra: "the bars are not glass enough").
   * Only over a blur: a bar that cannot blur keeps the wash worked out.
   */
  frostedWash?: number;
  /**
   * The colour a bar's glass is washed with, where it is not the page's own
   * (`bg`): Frosted glass's lavender, between its blue and its lilac, where
   * the page's cold white left its bars white (29 Nov, Kayra). Opaque; how
   * much of it a bar takes is worked out over it as ever.
   */
  glassTint?: string;
  /**
   * glass-magnify: the glass of the bar of what is playing when it floats,
   * as found on the phone with Kayra and named by him (26 Nov), whole: how it
   * bends what is under it, how far that is out of focus, the veil over it,
   * the light across its top and round its rim, its edge, and the glow round
   * writing on it. Anything given this glass (`GlassMagnify`) has all of it,
   * and nothing about it is said anywhere else. Left out, the theme's
   * floating glass only blurs, as it did before.
   */
  magnify?: Magnify;
  /**
   * A fine grain over the theme's glass, as acrylic has (Frosted glass, 29
   * Nov, Kayra): how much of it, from nought to one. A small picture of
   * noise repeated (`Grain`, `assets/textures/grain.png`), drawn over every
   * blurred back of glass, which would blur it away. Not over the page: over
   * its picture it was sand (29 Nov, Kayra). Left out, none.
   */
  grain?: number;
  /**
   * A new backdrop come in over the old one rather than in its place
   * (`Pages`, `ChangingSky`): Cover glass's sky of the record that is on
   * (29 Nov, Kayra). At once while the decoration is held still.
   */
  fadesOver?: boolean;
  /**
   * Rain on a window pane in front of the page's picture (Rainy glass, 5
   * Dec, Kayra): drops landing, gathering and running down, drawn by the
   * phone over the picture and apart from it (`RainPane`, `RainView.kt`), so
   * that the glass of the bars blurs the still picture and is never blurred
   * again for a drop moving. Android 13 and later, where it is a shader.
   */
  rain?: true;
  /**
   * The whole window drawn as if lit at this colour temperature, in kelvin,
   * blue taken out of everything on it, covers and pictures as well as the
   * theme's own colours (Sepia, 8 Dec, Kayra: "a theme without blue light",
   * A of three, 3000K). One colour filter over the window (`useWarmWindow`,
   * `JukeboxWindowModule.kt`), not each thing tinted where it is
   * drawn, so that nothing can be missed; what the tests read is the
   * palette under it (`flattened`, `warmthGains`).
   */
  warmth?: number;
  /**
   * The page's sky is the cover of what is playing (`coverSkyOf`), by day or
   * by night, and not [backdrop], which is the sky before any record: Cover
   * glass (29 Nov, Kayra). The page alone follows the cover (`useCoverSky`),
   * the palette staying as it is.
   */
  coverSky?: 'day' | 'night';
  /**
   * The cover's sky drawn plain: a gradient of two of its colours, with no
   * pools, beams or ribbons (`plainSkyOf`). Set by the plain background of
   * glass (`withPlainSky`), never by a theme.
   */
  plainSky?: true;
  /**
   * Shapes drawn over the backdrop and coming in with it: Cover glass's beams
   * of light and ribbons of silk in the colours of the record (29 Nov,
   * Kayra), drawn by the phone (`SkyPatternView.kt`). Each colour is
   * measured as part of the page it falls on (`groundsOf`), but for the
   * hairline of light along a ribbon's top, which nothing is read over.
   */
  pattern?: SkyPattern;
  /** Light across the top of a surface, as a gradient over its fill. Null for none. */
  sheen: string | null;
  /**
   * Light along the inside of a surface's rim, as a box shadow. Null for none.
   *
   * Inset only. A shadow cast outwards was tried and is not wanted: it is
   * drawn outside the surface, and anything round the surface that cuts to
   * its own box — a header that slides, a wrapper that fades — cuts the
   * shadow off square, so that a rounded card sat on the ghost of a
   * rectangle. Glass is told from the page by its rim and its sheen.
   */
  shadow: string | null;
  /** How far, in pixels, what lies behind a sheet is blurred. Nought for not at all. */
  veil: number;
  /**
   * For a theme in which the player wears the cover of what it is playing as
   * its page, out of focus, in place of the backdrop: how much of `bg` is
   * washed over that cover, from nought to one. Nought for a player on the
   * page everything else is on.
   *
   * The wash is what keeps the ink readable whatever the cover is, and how
   * much it takes depends on which way up the theme is. Covers are dark more
   * often than not: a dark page needs little washed over one to stay dark,
   * and a light page a good deal to stay light. The tests hold every theme's
   * figure to what keeps its faintest writing at 4.5:1 over a cover of any
   * colour.
   */
  coverWash: number;
  /**
   * The finish of something that is pressed rather than read — a button on
   * the bar over a list, a tray, a chip, the mark of the one chosen in them —
   * where it is to be more than a small card. Left out, such a thing has the
   * finish every surface has.
   *
   * A card is a pane laid on the page; a control in a theme like Aero is a
   * bead: a band of light across its upper half that ends sharp, as if a
   * window were reflected in it, and the light let through it gathering at
   * its foot. The sheen is in per cent and not in pixels, so that a bead is
   * that shape whatever its height. The same rules as the surface's hold:
   * gradients React Native will draw, shadows that are inset only.
   */
  control?: {
    sheen: string | null;
    shadow: string | null;
    /**
     * The fill of the button that starts the music (`Button` `go`), and its
     * sign, where the theme has a colour of its own for it. Opaque, so that
     * the sign is measured against it as it stands.
     */
    go?: { fill: string; ink: string };
    /**
     * Light round the chosen one of a few, the mark in a tray and of the
     * open tab, as inset shadows: a theme whose chosen one is lit rather
     * than filled (Sundown's neon). Left out, the mark is its fill alone.
     */
    mark?: string;
    /**
     * A gradient laid over the chosen one's fill, where the theme's chosen
     * one is a pane of glass of more than one colour (Night glass, from ice
     * to lilac across it). It takes the place of the control's sheen on the
     * mark alone. Left out, the mark is its fill.
     */
    markFill?: string;
  };
};

/**
 * How glass bends what is under it (see `Lens.kt`). The shares are of the
 * way to the pane's middle, and the rim's and the sideways one must stay
 * under one together at its ends, or it turns inside out there; the tests
 * hold it to that.
 */
export type Lens = {
  /** How much it magnifies towards its rim: at the very edge drawn from this share of the way to its middle line. */
  strength: number;
  /** How much it magnifies sideways towards its ends, along the whole of it: at its ends this share of the way to its middle. */
  across: number;
  /** How much of a fisheye it is: its middle this much larger, its lines bowed outwards. */
  fish: number;
  /** How much nearer the whole of it shows what is under it besides. */
  zoom: number;
  /** How far, in pixels on the screen, what is under it is out of focus after it is bent. */
  blur: number;
};

/** glass-magnify, whole: see `Effects.magnify`. */
export type Magnify = {
  lens: Lens;
  /** Laid over what it bends: a light veil, which is not the page's colour, so that it tints nothing. */
  veil: string;
  /** The light across its top, fading down it: in per cent, so that it is the same on a bar and a button. */
  sheen: string;
  /** The light round the inside of its rim, as inset shadows. */
  shadow: string;
  /** The colour of its edge. */
  edge: string;
  /**
   * Light caught in places along its edge: gradients laid under the edge of a
   * pane that floats, seen only through the edge, which is drawn over them
   * part clear (`paneRim`). Obsidian's sheen on its rim (7 Dec, Kayra: the
   * glints inside the bar and not on its outline).
   */
  rim?: string;
  /** The glow of the page's colour round writing on it: how much of the page's colour, and how wide. */
  halo: { strength: number; radius: number };
};

/** How much grain the theme's glass has (`Effects.grain`), or null for none. */
export function grainOf(c: Palette): number | null {
  const grain = effectsOf(c)?.grain;
  return grain != null && grain > 0 ? grain : null;
}

/** glass-magnify as the theme has it, or null where its glass only blurs. */
export function magnifyOf(c: Palette): Magnify | null {
  return effectsOf(c)?.magnify ?? null;
}

/**
 * A beam of light across the sky, in shares of the sky: where it crosses
 * the middle of it from the left ([at]), how wide it is ([width]), and how
 * far it leans from upright, in degrees ([lean]). Its colour has its own
 * strength; it fades out at either side.
 */
export type SkyBeam = { at: number; width: number; lean: number; colour: string };

/**
 * A ribbon of silk across the sky, from the left edge to the right, in
 * shares of the sky: its top edge [at] down at the left, rising by [rise]
 * to the right (falling where it is less than nought), and waving [swell]
 * up and down, [waves] radians of the wave across the width starting
 * [phase] radians in; [depth] deep at the most, thinner in places, and
 * fading to nothing toward its foot. Its colour goes [from] at the left
 * [to] at the right, each with its own strength, a hairline of light
 * ([edge]) along its top.
 */
export type SkyRibbon = {
  at: number;
  rise: number;
  swell: number;
  waves: number;
  phase: number;
  depth: number;
  from: string;
  to: string;
  edge: string;
};

/** What is drawn over a sky: beams behind, ribbons in front. See `Effects.pattern`. */
export type SkyPattern = { beams: readonly SkyBeam[]; ribbons: readonly SkyRibbon[] };

/** The photographs a page can be: see `Effects.picture`. */
export type BackdropPicture = 'aero' | 'sundown' | 'dorfic' | 'frost' | 'night' | 'rain' | 'abyss' | 'grove' | 'amber' | 'obsidian' | 'sakura' | 'seaglass' | 'citrus';

const EFFECTS = new WeakMap<Palette, Effects>();

/**
 * Says that a palette is drawn with effects, and hands it back.
 *
 * Kept beside the palette and not in it. A palette is colours by what they
 * are for, every one of them a thing that can be measured against another,
 * and a great deal — the tests, the repair of a worked-out theme, the picker
 * — goes through one member by member on that understanding. By the palette
 * and not by the theme's name, because that is what a style sheet is built
 * from and all a helper is handed: a theme that is worked out afresh says
 * this again for each palette it makes.
 */
export function withEffects(colours: Palette, effects: Effects): Palette {
  EFFECTS.set(colours, effects);
  return colours;
}

/** The effects a palette is drawn with, or null for the many that have none. */
export function effectsOf(c: Palette): Effects | null {
  return EFFECTS.get(c) ?? null;
}

/** Each side's border, said outright: see `edgesAt`. */
export type Edges = { borderTopWidth: number; borderRightWidth: number; borderBottomWidth: number; borderLeftWidth: number };

const EDGES = new Map<number, Edges>();

/**
 * The width of each of the four sides of a view's border, said outright, to
 * go beside a gradient behind it.
 *
 * React Native 0.86 keeps a side whose width a style stopped giving as "not a
 * number" rather than as no width, and works out where a gradient behind the
 * view goes from what is inside the border: from "not a number", and Android
 * refuses such a gradient by closing the app. A view comes to have such a
 * side whenever a style that gave one is taken away, which is also what
 * happens to every view put aside to be used again for something else: a row
 * of the lyrics' search results, with a line under it, put aside and used for
 * a card of glass, closed the app (fixed in React Native after 0.87). With
 * every side given wherever a gradient is, none is ever left like that.
 */
export function edgesAt(width: number): Edges {
  let made = EDGES.get(width);
  if (!made) {
    made = Object.freeze({ borderTopWidth: width, borderRightWidth: width, borderBottomWidth: width, borderLeftWidth: width });
    EDGES.set(width, made);
  }
  return made;
}

type Page = { backgroundColor: string; experimental_backgroundImage?: string } & Partial<Edges>;

const PAGES = new WeakMap<Palette, Page>();

/**
 * The page: what every screen is drawn on, to be spread into the style of
 * the one view that draws it.
 *
 *     page: { flex: 1, ...page(c) },
 *
 * `bg`, and in a theme with a backdrop the backdrop over it. It is drawn
 * once for each screen, by the root layout, under the screen and not by it;
 * so this is for that, and for the few things that are a page without being
 * a screen of the navigator's: the player, a viewer in a window of its own.
 * A screen wants `scene`.
 *
 * It has to go on a plain view. React Native draws a gradient behind one of
 * those and behind nothing else, and says nothing when handed one for a
 * list: the list is drawn in `bg`, flat, over whatever would have shown.
 */
export function page(c: Palette): Page {
  let made = PAGES.get(c);
  if (!made) {
    const backdrop = effectsOf(c)?.backdrop;
    made =
      backdrop && backdrop.length > 0
        ? { backgroundColor: c.bg, experimental_backgroundImage: backdrop.join(', '), ...edgesAt(0) }
        : { backgroundColor: c.bg };
    PAGES.set(c, made);
  }
  return made;
}

const CLEAR = { backgroundColor: 'transparent' } as const;

const BACKDROPS = new WeakMap<Palette, ({ experimental_backgroundImage: string } & Edges) | null>();

/**
 * The backdrop alone, for a view of its own behind the page's contents: null
 * in a theme without one. With the page under the view that draws it, as
 * `page` has it, the backdrop was worked out again with every frame of a
 * list scrolling over it, gradient by gradient, which on a phone with a
 * modest graphics chip was most of why a theme of glass stuttered. On a view
 * of its own it can be kept as a picture: see the root layout.
 */
export function backdropOf(c: Palette): ({ experimental_backgroundImage: string } & Edges) | null {
  let made = BACKDROPS.get(c);
  if (made === undefined) {
    const backdrop = effectsOf(c)?.backdrop;
    made = backdrop && backdrop.length > 0 ? { experimental_backgroundImage: backdrop.join(', '), ...edgesAt(0) } : null;
    BACKDROPS.set(c, made);
  }
  return made;
}

/**
 * What a screen draws behind itself, in the style of its outermost view:
 *
 *     screen: { flex: 1, ...scene(c) },
 *
 * In nearly every theme, `bg`, as it always has. In a theme with a backdrop,
 * nothing: the page is already under it, the picture and all, and a screen
 * that painted `bg` would paint over it. Under the tabs that page is one for
 * all of them and for their bar, which is how the bar comes to be glass over
 * the same picture as the screen above it.
 *
 * Nothing shows through a screen that is clear but its own page. One slid
 * over another has a page of its own between the two.
 */
export function scene(c: Palette): { backgroundColor: string } {
  return effectsOf(c)?.backdrop.length ? CLEAR : page(c);
}

/**
 * The finish of a surface, for `outlined` to add to the edge it gives:
 * nothing at all in a theme without effects. [border] is the width of that
 * edge, given again side by side wherever the finish has a gradient: see
 * `edgesAt`.
 */
export function finishOf(
  c: Palette,
  border: number
): ({ experimental_backgroundImage?: string; boxShadow?: string } & Partial<Edges>) | null {
  const effects = effectsOf(c);
  if (!effects || (!effects.sheen && !effects.shadow)) return null;
  return finish(effects.sheen, effects.shadow, border);
}

/**
 * A sheen and inset shadows as they are drawn: the blurred shadows as light
 * from the edges over the sheen (`softened`), which is cheap where a blur
 * worked out at every drawing was the dearest thing a theme of glass drew.
 */
function finish(
  sheen: string | null,
  shadow: string | null,
  border: number
): ({ experimental_backgroundImage?: string; boxShadow?: string } & Partial<Edges>) | null {
  const drawn = softened(sheen, shadow);
  if (!drawn.sheen && !drawn.shadow) return null;
  return {
    ...(drawn.sheen ? { experimental_backgroundImage: drawn.sheen, ...edgesAt(border) } : null),
    ...(drawn.shadow ? { boxShadow: drawn.shadow } : null),
  };
}

/** The light of a pane that floats, for `PaneLight`: glass-magnify's where the theme has it, a surface's otherwise. */
export function paneFinishOf(c: Palette): ({ experimental_backgroundImage?: string; boxShadow?: string } & Partial<Edges>) | null {
  const magnify = magnifyOf(c);
  if (magnify) return finish(magnify.sheen, magnify.shadow, 0);
  return finishOf(c, 0);
}

/**
 * The finish of a control, for `outlinedControl` to add to its edge: the
 * theme's own for controls where it has one, and otherwise a surface's.
 */
export function controlFinishOf(
  c: Palette,
  border: number
): ({ experimental_backgroundImage?: string; boxShadow?: string } & Partial<Edges>) | null {
  const control = effectsOf(c)?.control;
  if (!control) return finishOf(c, border);
  if (!control.sheen && !control.shadow) return null;
  return finish(control.sheen, control.shadow, border);
}

/**
 * The light round a chosen mark where the theme lights it (`Effects.control.mark`),
 * and the gradient over its fill where it has one (`markFill`), to spread
 * into its style after its edge; null in most. [border] is the width of
 * that edge, given again side by side beside the gradient: see `edgesAt`.
 */
export function markGlowOf(
  c: Palette,
  border: number
): ({ boxShadow?: string; experimental_backgroundImage?: string } & Partial<Edges>) | null {
  const control = effectsOf(c)?.control;
  if (!control?.mark && !control?.markFill) return null;
  // The mark's light as the rest is drawn (`finish`), over its fill where it has one.
  const drawn = softened(control.markFill ?? null, control.mark ?? null);
  return {
    ...(drawn.shadow ? { boxShadow: drawn.shadow } : null),
    ...(drawn.sheen ? { experimental_backgroundImage: drawn.sheen, ...edgesAt(border) } : null),
  };
}

/** The fill and the sign of the button that starts the music: the theme's own, or a quiet button's. */
export function controlGo(c: Palette): { fill: string; ink: string } {
  return effectsOf(c)?.control?.go ?? { fill: c.surfaceRaised, ink: c.text };
}

/** How far what is behind a sheet is blurred in this theme. Nought in nearly all. */
export function veilOf(c: Palette): number {
  return effectsOf(c)?.veil ?? 0;
}

/**
 * The least of `bg` a bar of glass is washed with: the tab bar, the bar of
 * what is playing, the bar over a pushed screen, and the top of a screen
 * that a list scrolls under.
 *
 * A card can be as clear as a theme likes, because what is under it is the
 * page, which is smooth. A bar is over whatever the list has brought under
 * it — a black cover, a white one, a line of writing — and nothing blurs
 * that (see `Veil`), so it is the wash alone that keeps the bar's writing
 * readable over it. This much is always let through, so that what passes
 * under is seen to.
 */
const BAR_WASH_LEAST = 0.6;

/** The ink a bar of glass is written in, held to 4.5:1 over anything at all passing under it. */
const BAR_INK = ['text', 'textMuted', 'textFaint'] as const satisfies readonly (keyof Palette)[];

/** What could be under a bar at its worst: the two ends of light. */
const ANYTHING = ['#000000', '#ffffff'] as const;

const BAR_WASHES = new WeakMap<Palette, number>();

/** How much of the page's colour a bar's wash is: see {@link barWashOf}. */
function barWashAlpha(c: Palette): number {
  let made = BAR_WASHES.get(c);
  if (made == null) {
    let alpha = BAR_WASH_LEAST;
    const reads = (wash: string) =>
      ANYTHING.every((under) => BAR_INK.every((ink) => contrast(c[ink], laid(wash, under)) >= 4.5));
    while (alpha < 1 && !reads(withAlpha(glassTintOf(c), alpha))) alpha = Math.min(1, alpha + 0.01);
    made = alpha;
    BAR_WASHES.set(c, made);
  }
  return made;
}

/**
 * The fill of a bar of glass with something scrolling under it: the page's
 * own colour, or the theme's tint for its glass, as little of it as keeps
 * the bar's writing readable over the darkest and the lightest thing that
 * can pass beneath.
 *
 * Worked out and not written down, because it depends on the ink: a dark
 * glass with pale writing reads over a white cover through less of itself
 * than a light one with grey writing does over a black cover. Found by
 * going up a step at a time from the least, which costs a few dozen
 * measurements once for each palette.
 */
export function barWashOf(c: Palette): string {
  return withAlpha(glassTintOf(c), barWashAlpha(c));
}

/** The colour a bar's glass is washed with: the theme's tint for it (`Effects.glassTint`), or the page's own. */
export function glassTintOf(c: Palette): string {
  return effectsOf(c)?.glassTint ?? c.bg;
}

/**
 * How much thinner the wash is over a blur. Out of focus, what passes under
 * has no edges for the writing to be lost against, so the bar shows more of
 * it for the same reading; a fifth less, found by eye on the phone.
 */
const FROSTED_WASH = 0.8;

/** The wash of a bar that blurs what is under it: {@link barWashOf}, thinner. */
export function frostedWashOf(c: Palette): string {
  return withAlpha(glassTintOf(c), effectsOf(c)?.frostedWash ?? barWashAlpha(c) * FROSTED_WASH);
}

/** Every colour written in a gradient or a shadow, in the forms a token is written in. */
const COLOUR = /#[0-9a-f]{8}\b|#[0-9a-f]{6}\b/gi;

/** One colour laid over another at the strength its alpha says, as one flat colour. */
export function laid(wash: string, ground: string): string {
  const top = parseColour(wash);
  const under = parseColour(ground);
  if (!top || !under) return ground;
  const part = (index: 0 | 1 | 2) => top.rgb[index] * top.alpha + under.rgb[index] * (1 - top.alpha);
  return toHex([part(0), part(1), part(2)]);
}

/**
 * The flat colours a page can be at any one spot, for measuring what is
 * written on it against.
 *
 * `bg` alone, in a theme without a backdrop. With one, the page is built up
 * as it is drawn, from the back: each gradient's colours are laid, at their
 * own strength, over every colour the layers behind it could have left
 * there. That is more colours than the page has — it supposes the brightest
 * part of one glow can fall on the brightest part of another, whether or not
 * they overlap — and it errs the right way: a theme that can be read over
 * all of these can be read over its page. A theme with a picture is built
 * up the same way from each of the picture's measured colours.
 */
export function groundsOf(c: Palette): string[] {
  const effects = effectsOf(c);
  // Under a picture, each of its colours; and `bg` too, which is the page wherever the picture is not drawn.
  const picture = effects?.picture;
  let grounds = new Set([c.bg, ...(picture && picture.readOver !== false ? picture.colours : [])]);
  const layers = effects?.backdrop ?? [];
  for (let at = layers.length - 1; at >= 0; at--) {
    /*
      Only what the layer makes of each ground, and not the ground as it was:
      a layer that lets what is under it show somewhere does so through a
      stop with nothing of its colour, which makes the ground again, and one
      that has no such stop covers it everywhere — a wash over a picture.
    */
    const next = new Set<string>();
    for (const colour of layers[at]!.match(COLOUR) ?? []) {
      for (const ground of grounds) next.add(laid(colour, ground));
    }
    grounds = next;
  }
  /*
    Then what is drawn over the sky, beams and then ribbons, each falling on
    some of it and not the rest: so the page under it stays a ground, and
    each of its colours over each ground is one more.
  */
  const pattern = effects?.pattern;
  if (pattern) {
    for (const colours of [pattern.beams.map((beam) => beam.colour), pattern.ribbons.flatMap((ribbon) => [ribbon.from, ribbon.to])]) {
      const under = [...grounds];
      for (const colour of colours) for (const ground of under) grounds.add(laid(colour, ground));
    }
  }
  return [...grounds];
}

/**
 * A palette as the flat colours it comes to on the screen, once for each
 * colour its page can be.
 *
 * A theme of glass writes its surfaces with an alpha, and a colour with an
 * alpha cannot be measured against the ink on it: what the ink is on is that
 * colour over whatever is behind. So each is laid over what it is drawn on —
 * a card on the page, a chip on a card, a wash on a card — and the answer is
 * a palette like any other, which whatever checks a written-down theme can
 * check as it stands.
 *
 * A palette without effects is itself, alone.
 */
export function flattened(c: Palette): Palette[] {
  if (!effectsOf(c)) return [c];
  const gains = warmthOf(c);
  return groundsOf(c).map((ground) => {
    const surface = laid(c.surface, ground);
    const flat: Palette = {
      ...c,
      bg: ground,
      bar: laid(c.bar, ground),
      surface,
      surfaceRaised: laid(c.surfaceRaised, surface),
      selected: laid(c.selected, surface),
      accentMuted: laid(c.accentMuted, surface),
      accentSoft: laid(c.accentSoft, surface),
      dangerSoft: laid(c.dangerSoft, surface),
      successSoft: laid(c.successSoft, surface),
    };
    // Under the window's warmth, where it has one, as everything is.
    if (!gains) return flat;
    return Object.fromEntries(Object.entries(flat).map(([token, colour]) => [token, warmed(colour, gains)])) as Palette;
  });
}

/** The gains the whole window is drawn under for this palette's theme (`Effects.warmth`), or null where it is drawn as it is. */
export function warmthOf(c: Palette): [number, number, number] | null {
  const kelvin = effectsOf(c)?.warmth;
  return kelvin == null ? null : warmthGains(kelvin);
}

const FUNCTION = /^(linear|radial)-gradient\((.*)\)$/s;

/** How a gradient may begin: an angle, or where a circle is. */
const LINEAR = /^\d+(\.\d+)?deg$/;
const RADIAL = /^(circle|ellipse) at \d+(\.\d+)?% \d+(\.\d+)?%$/;
/** A stop: one of our colours, and how far along it is, with its unit. */
const STOP = /^#(?:[0-9a-f]{8}|[0-9a-f]{6}) \d+(\.\d+)?(%|px)$/i;

/**
 * Whether a gradient is one React Native will draw, as far as can be told
 * without it.
 *
 * It drops a background it cannot read and says nothing, and it is exacting:
 * a length without its unit, a direction it does not know, a colour in a form
 * it does not take. So what is allowed here is narrower than what it would
 * accept and is exactly what the themes use — an angle or the place of a
 * circle, then stops that are each a colour in the form a token is written
 * in and a distance in per cent or pixels. A gradient written any other way
 * may well be drawn; it has to be shown to be before this is widened.
 */
export function drawable(gradient: string): boolean {
  const found = FUNCTION.exec(gradient.trim());
  if (!found) return false;
  const [shape, ...stops] = found[2]!.split(',').map((part) => part.trim());
  if (!shape || !(found[1] === 'linear' ? LINEAR : RADIAL).test(shape)) return false;
  return stops.length >= 2 && stops.every((stop) => STOP.test(stop));
}

/** One shadow: perhaps inset, four lengths, one of our colours. A length that is not nought has its unit. */
const SHADOW = /^(inset )?((0|-?\d+(\.\d+)?px) ){4}#(?:[0-9a-f]{8}|[0-9a-f]{6})$/i;

/**
 * The same for a box shadow, which is dropped as silently and for less: one
 * length without `px` loses every shadow in the list.
 */
export function castable(shadow: string): boolean {
  const parts = shadow.split(',').map((part) => part.trim());
  return parts.length > 0 && parts.every((part) => SHADOW.test(part));
}
