import { seededRandom } from '../chance.ts';
import { fromLch, withAlpha } from './colour.ts';
import { effectsOf, withEffects, type Effects, type Magnify, type SkyBeam, type SkyPattern, type SkyRibbon } from './effects.ts';
import { liftedToRead } from './plainSky.ts';
import type { CoverHue, Palette } from './tokens.ts';

/*
  Cover glass, by day and by night: glass over a sky made of the colours of
  the record that is on, the colours laid out as a mesh, a few soft pools of
  colour from the corners and the middle melting into each other (29 Nov,
  Kayra chose it, and how colourful, from drawings of real covers). It stands
  still, a new record's coming in over the last (`Effects.fadesOver`): it
  drifted for a while, and every pane of glass over it was blurred again at
  every step, for as long as the app was open. Not the frosted or the night
  glass with another sky: a palette, a glass and a lens of its own.

  Over the mesh, so that it is not a plain colour, two or three soft beams
  of light lean across it, and in front of them two or three ribbons of silk
  sweep across its lower half, as in Night glass's picture: lighter than the
  sky by day, a hairline of white along each, and deeper by night (29 Nov,
  Kayra). Their lean, their place and their waves are the album's own: the
  same cover makes the same sky, and another album a slightly different one.

  Only the sky is the cover's (`coverSkyOf`); the glass, the ink and the
  accent are the same whatever plays (`coverGlassColours`), so that a new
  record redraws the sky and nothing else (29 Nov, Kayra).

  The colours are the cover's own: each family of colour on it (`CoverHue`,
  read from its colourful pixels) at its own hue and as colourful as it is
  on the cover, made light by day and deep by night; only a cover with very
  little colour has a little more given it, and none more than a soft
  ceiling. A cover with a little red on black and white is a red sky; a
  wholly grey one, a grey sky. With nothing playing, the last record's sky
  stays; before there has been one, a sky of its own.

  Nothing here knows about React, so it can be tested.
*/

/** Where the pools of colour are, in per cent across and down, the strongest family first. */
const POOLS: readonly (readonly [number, number])[] = [
  [10, 8],
  [95, 30],
  [12, 62],
  [90, 90],
  [50, 45],
];

/** How light each pool is, by day and by night, as OKLCH counts it: a little apart, so that the mesh has depth. */
const DAY = [0.84, 0.88, 0.82, 0.9, 0.86] as const;
const NIGHT = [0.3, 0.25, 0.34, 0.22, 0.28] as const;

/** How colourful a pool is at the least where the cover has some colour, and at the most. */
const LEAST = { day: 0.045, night: 0.05 } as const;
const MOST = { day: 0.12, night: 0.11 } as const;

/** How far a pool reaches, as a share of the way to the screen's farthest corner. */
const REACH = 58;

/** The sky before any record has been heard: ice blue and lilac by day, teal and violet by night. */
const NO_COVER: readonly CoverHue[] = [
  { hue: 250, chroma: 0.07, weight: 0.6 },
  { hue: 320, chroma: 0.06, weight: 0.4 },
];

/** The colours of the last record that had a cover: kept for while nothing is playing. */
let lastHues: readonly CoverHue[] | null = null;

/**
 * What the sky is made of: the cover's hues where there is a cover, the last
 * record's where nothing is playing ([hues] null), and a sky of its own
 * before there has been one. An empty list is a wholly grey cover.
 */
export function huesFor(hues: readonly CoverHue[] | null): readonly CoverHue[] {
  if (hues) {
    lastHues = hues;
    return hues;
  }
  return lastHues ?? NO_COVER;
}

/** How colourful a pool is: the cover's own, a little more where it has little, never past the ceiling. */
function strength(chroma: number, day: boolean): number {
  return Math.min(Math.max(chroma, day ? LEAST.day : LEAST.night), day ? MOST.day : MOST.night);
}

/** How many beams and ribbons there are, at the least and the most. */
const BEAMS = [2, 3] as const;
const RIBBONS = [2, 3] as const;

/** How they are coloured, by day and by night: how light, how strong, and how much more colourful than the pools. */
const BEAM = { day: { l: 0.97, alpha: 0.2 }, night: { l: 0.5, alpha: 0.16 } } as const;
const RIBBON = { day: { l: 0.95, alpha: 0.55 }, night: { l: 0.44, alpha: 0.6 } } as const;
const RIBBON_EDGE = { day: '#ffffffb3', night: { l: 0.75, alpha: 0.55 } } as const;
const MORE_COLOUR = 1.2;

/** A number between [low] and [high], the next of [random]'s. */
function between(random: () => number, low: number, high: number): number {
  return low + random() * (high - low);
}

/** The colour a shape takes from a family, light or deep as [l] says, a little more colourful than the pools. */
function shapeColour(family: CoverHue | null, l: number, day: boolean): string {
  return fromLch({ l, c: family ? strength(family.chroma, day) * MORE_COLOUR : 0, h: family?.hue ?? 0 });
}

/**
 * The beams and ribbons over the sky of [hues]. Drawn from a chance that is
 * the cover's own, its families as they were read: the same album, the same
 * shapes. In shares of the sky, which is the screen, so the ribbons sweep
 * across the lower half of it.
 */
export function patternOf(hues: readonly CoverHue[], day: boolean): SkyPattern {
  const random = seededRandom(hues.map((family) => `${Math.round(family.hue)}:${family.chroma.toFixed(3)}`).join(',') || 'grey');
  const familyAt = (at: number): CoverHue | null => (hues.length > 0 ? hues[at % hues.length]! : null);
  const beamLook = day ? BEAM.day : BEAM.night;
  const ribbonLook = day ? RIBBON.day : RIBBON.night;
  // All the beams lean the same way, as light through one window does.
  const lean = between(random, 18, 40) * (random() < 0.5 ? -1 : 1);
  const beams: SkyBeam[] = Array.from({ length: random() < 0.5 ? BEAMS[0] : BEAMS[1] }, (_, at) => ({
    at: between(random, 0.1, 0.8),
    width: between(random, 0.07, 0.2),
    lean,
    colour: withAlpha(shapeColour(familyAt(at), beamLook.l, day), beamLook.alpha),
  }));
  // And the ribbons all rise or all fall, one over the next, each a little lower.
  const rise = between(random, 0.05, 0.15) * (random() < 0.5 ? -1 : 1);
  const top = between(random, 0.6, 0.68) + Math.min(0, rise);
  const waves = between(random, 2, 3.4);
  let at = top;
  const ribbons: SkyRibbon[] = Array.from({ length: random() < 0.5 ? RIBBONS[0] : RIBBONS[1] }, (_, which) => {
    const ribbon: SkyRibbon = {
      at,
      rise,
      swell: between(random, 0.035, 0.075),
      waves,
      phase: between(random, 0, Math.PI * 2),
      depth: between(random, 0.04, 0.1),
      from: withAlpha(shapeColour(familyAt(which), ribbonLook.l, day), ribbonLook.alpha),
      to: withAlpha(shapeColour(familyAt(which + 1), ribbonLook.l, day), ribbonLook.alpha),
      edge: day ? RIBBON_EDGE.day : withAlpha(shapeColour(familyAt(which), RIBBON_EDGE.night.l, day), RIBBON_EDGE.night.alpha),
    };
    at += between(random, 0.07, 0.09);
    return ribbon;
  });
  return { beams, ribbons };
}

/** The glass's lens, between the frosted glass's, hardly any, and the night glass's: a middle bend (29 Nov, Kayra). */
function lensOf(day: boolean): Magnify {
  return {
    lens: { strength: 0.28, across: 0.14, fish: 0.03, zoom: 0, blur: 8 },
    veil: day ? '#ffffff4d' : '#0000004d',
    sheen: day
      ? 'linear-gradient(180deg, #ffffff66 0%, #ffffff1f 40%, #ffffff00 70%)'
      : 'linear-gradient(180deg, #ffffff26 0%, #ffffff0a 40%, #ffffff00 70%)',
    shadow: day
      ? 'inset 0 1px 0 0 #ffffffe6, inset 0 0 0 1px #ffffff4d, inset 0 0 12px 0 #ffffff40'
      : 'inset 0 1px 0 0 #ffffff33, inset 0 0 0 1px #ffffff1a',
    edge: day ? '#ffffffb3' : '#ffffff33',
    halo: { strength: day ? 0.6 : 0.5, radius: 12 },
  };
}

/** The page under every sky, light by day and deep by night, of no colour: the palette's `bg`, which a screen pushed over the page meets. */
function baseOf(day: boolean): string {
  return fromLch({ l: day ? 0.95 : 0.15, c: 0, h: 0 });
}

/** The sky of [hues]: a pool of each family, the families taken round again where there are fewer than pools, over the page. */
function meshOf(hues: readonly CoverHue[], day: boolean, plain = false): { backdrop: string[] } {
  const base = baseOf(day);
  const pools = POOLS.map(([x, y], at) => {
    const colour = plain ? plainPoolColour(hues, at, day) : poolColour(hues, at, day);
    return `radial-gradient(circle at ${x}% ${y}%, ${withAlpha(colour, 0.92)} 0%, ${withAlpha(colour, 0)} ${REACH}%)`;
  });
  return { backdrop: [...pools, `linear-gradient(180deg, ${base} 0%, ${base} 100%)`] };
}

/** The colour of the pool [at]: its family of the cover's, taken round again where there are fewer, at that pool's lightness. */
function poolColour(hues: readonly CoverHue[], at: number, day: boolean): string {
  const family = hues.length > 0 ? hues[at % hues.length]! : null;
  const l = (day ? DAY : NIGHT)[at]!;
  return family ? fromLch({ l, c: strength(family.chroma, day), h: family.hue }) : fromLch({ l, c: 0, h: 0 });
}

/** A sky as it is drawn: the mesh, and the beams and ribbons over it. */
export type CoverSky = { backdrop: string[]; pattern: SkyPattern };

/** Each sky made, by its hues and the time of day, so that the same cover is the same sky, the very same, every time. */
const SKIES = new WeakMap<readonly CoverHue[], { day?: CoverSky; night?: CoverSky }>();

/**
 * The sky of [hues], by day or by night: the one part of Cover glass the
 * cover changes (29 Nov, Kayra). Kept apart from the palette and drawn by the
 * page alone (`useCoverSky`), so that a new record is a new sky behind the
 * glass and nothing else: when the palette was the cover's, every row of
 * every screen was drawn again at every song.
 */
export function coverSkyOf(hues: readonly CoverHue[], day: boolean): CoverSky {
  const kept = SKIES.get(hues) ?? {};
  const made = day ? kept.day : kept.night;
  if (made) return made;
  const sky: CoverSky = { backdrop: meshOf(hues, day).backdrop, pattern: patternOf(hues, day) };
  SKIES.set(hues, day ? { ...kept, day: sky } : { ...kept, night: sky });
  return sky;
}

/** Nothing drawn over a plain sky. */
const NO_PATTERN: SkyPattern = { beams: [], ribbons: [] };

/** Each plain sky made, as `SKIES`. */
const PLAIN_SKIES = new WeakMap<readonly CoverHue[], { day?: CoverSky; night?: CoverSky }>();

/** How much of a cover a family of its colour has to be to have a pool of a plain sky: a fifth. */
const PLAIN_SHARE = 0.15;

/** Which of the cover's families each pool of a plain sky is, by their place in its strength: the strongest takes most of them. */
const PLAIN_POOLS = [0, 1, 0, 1, 0] as const;

/**
 * The colour of the pool [at] of a plain sky: one of the cover's main
 * families only, a fifth of it or more, the strongest in most of the pools
 * (1 Dec, Kayra: a red cover was a green corner, from a few green pixels
 * given a pool of their own), as colourful as the cover is; nearer white by
 * day and black by night than the mesh's, and read on.
 */
function plainPoolColour(hues: readonly CoverHue[], at: number, day: boolean): string {
  const main = hues.filter((family) => family.weight >= PLAIN_SHARE).sort((a, b) => b.weight - a.weight);
  const families = main.length > 0 ? main : hues.slice(0, 1);
  const family = families[Math.min(PLAIN_POOLS[at] ?? 0, families.length - 1)];
  const l = day ? Math.min(DAY[at]! + 0.05, 0.95) : NIGHT[at]! * 0.75;
  const colour = fromLch(family ? { l, c: strength(family.chroma, day), h: family.hue } : { l, c: 0, h: 0 });
  return liftedToRead(coverGlassColours(day), colour);
}

/**
 * The sky of [hues] drawn plain, for the plain background of glass (1 Dec,
 * Kayra): a mesh of the cover's main colours alone (`plainPoolColour`),
 * without the beams and ribbons over it. A gradient of two of its colours
 * was too plain.
 */
export function plainSkyOf(hues: readonly CoverHue[], day: boolean): CoverSky {
  const kept = PLAIN_SKIES.get(hues) ?? {};
  const made = day ? kept.day : kept.night;
  if (made) return made;
  const sky: CoverSky = { backdrop: meshOf(hues, day, true).backdrop, pattern: NO_PATTERN };
  PLAIN_SKIES.set(hues, day ? { ...kept, day: sky } : { ...kept, night: sky });
  return sky;
}

/** The palette of Cover glass, by day and by night, made once each. */
const PALETTES: { day?: Palette; night?: Palette } = {};

/**
 * The palette of Cover glass, by day or by night: the same whatever is
 * playing. Its glass near white by day and near black by night, its ink and
 * accent the ink's, its page the sky made before any record (`NO_COVER`),
 * which is what it is measured over with no cover and what is drawn before
 * the first is read; over a record, the page draws that record's sky
 * (`Effects.coverSky`).
 */
export function coverGlassColours(day: boolean): Palette {
  const kept = day ? PALETTES.day : PALETTES.night;
  if (kept) return kept;
  const made = paletteOver(NO_COVER, day);
  if (day) PALETTES.day = made;
  else PALETTES.night = made;
  return made;
}

/**
 * The palette of Cover glass as it is drawn over the sky of [hues]: the same
 * colours, with that sky as its page. What the tests measure every cover's
 * sky with; the app draws the palette and the sky apart.
 */
export function coverGlassOver(hues: readonly CoverHue[], day: boolean): Palette {
  const palette = coverGlassColours(day);
  const sky = coverSkyOf(hues, day);
  return withEffects({ ...palette }, { ...effectsOf(palette)!, backdrop: sky.backdrop, pattern: sky.pattern });
}

/** The palette over the sky of [hues]. */
function paletteOver(hues: readonly CoverHue[], day: boolean): Palette {
  const { backdrop } = meshOf(hues, day);
  // The page where no sky is drawn, and what is written on a filled button: no colour of any cover.
  const base = baseOf(day);
  // The glass: near white by day and near black by night.
  const pane = fromLch({ l: day ? 0.98 : 0.1, c: 0, h: 0 });
  const effects: Effects = {
    backdrop,
    fadesOver: true,
    coverSky: day ? 'day' : 'night',
    pattern: patternOf(hues, day),
    magnify: lensOf(day),
    sheen: day ? 'linear-gradient(180deg, #ffffff80 0px, #ffffff00 48px)' : 'linear-gradient(180deg, #ffffff14 0px, #ffffff00 56px)',
    shadow: null,
    veil: 8,
    // Enough that the faintest line is read at 4.5:1 over any cover; see the tests.
    coverWash: day ? 0.87 : 0.72,
  };
  const ink = day
    ? { text: '#14161f', textSecondary: '#30343f', textMuted: '#3d414d', textFaint: '#464a57', textDisabled: '#7c8190' }
    : { text: '#f4f4f6', textSecondary: '#e2e2e8', textMuted: '#d2d2da', textFaint: '#c8c8d2', textDisabled: '#80808c' };
  return withEffects(
    {
      bg: base,
      bar: withAlpha(pane, day ? 0.55 : 0.6),
      surface: withAlpha(pane, day ? 0.6 : 0.62),
      surfaceRaised: withAlpha(pane, day ? 0.72 : 0.7),
      border: day ? '#14161f1f' : '#ffffff1f',
      borderStrong: day ? '#14161f59' : '#ffffff52',
      ...ink,
      primary: ink.text,
      onPrimary: day ? '#ffffff' : base,
      // The ink's: a colour of its own would be one cover's, and the sky is every cover's.
      accent: ink.text,
      onAccent: day ? '#ffffff' : base,
      accentMuted: withAlpha(ink.text, 0.35),
      accentSoft: withAlpha(ink.text, 0.14),
      // Darker than the frosted glass's, for the deepest of the pale pools to be a page it is read on.
      danger: day ? '#8c1c16' : '#ffc4c4',
      dangerSoft: day ? '#8c1c161f' : '#ffc4c41a',
      success: day ? '#165c30' : '#b0efc4',
      successSoft: day ? '#165c301f' : '#b0efc41a',
      warning: day ? '#6e4706' : '#f5da98',
      scrim: day ? '#14161f4d' : '#00000080',
      pressed: day ? '#14161f14' : '#ffffff1f',
      switchTrack: day ? '#14161f2e' : '#ffffff26',
      switchThumb: day ? '#ffffff' : '#e2e2e8',
      selected: day ? '#e4e4ea' : '#3a3a42',
      onSelected: ink.text,
      outline: day ? '#ffffffb3' : '#ffffff2e',
    },
    effects
  );
}
