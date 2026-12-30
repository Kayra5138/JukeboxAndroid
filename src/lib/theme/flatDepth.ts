import { withEffects } from './effects.ts';
import type { Palette } from './tokens.ts';

/**
 * How a flat theme is given depth of its own without becoming glass (8 Dec,
 * Kayra: "the flat themes are too flat; each its own"): nothing is blurred
 * and nothing shows through, but the page has a light of its own, a card is
 * lifted off it or pressed into it, lit along its top, shaded in the
 * theme's own colour, and the chosen one and Play are two shades rather
 * than one. Every flat theme says which of these it has, and how; this is
 * the one place they are turned into what is drawn.
 *
 * Its effects carry no veil, so nothing treats the theme as glass
 * (`glassOf`): only the page (`backdrop`), the finish of a surface and a
 * control (`sheen`, `shadow`, `control`) are read. A card's finish is drawn
 * with its outline (`outlined`), which is why a flat theme with depth has a
 * faint outline of its own ([Depth.edge]).
 *
 * A shadow can only fall inside what it shades (whatever cuts round a card
 * would cut an outer one off square), so a lifted card is a light top edge
 * and its own shade gathered at its foot, and a pressed one the other way
 * round: drawn, as every blurred inset shadow is, as light from the edges
 * (`softened`), which costs nothing as it scrolls.
 */
export type Depth = {
  /**
   * The page's own light over its colour, the first on top: radial glows,
   * small or wide. The page then goes from `bg` at its top to [foot].
   */
  glows?: readonly string[];
  foot?: string;
  /** A card lifted off the page, pressed into it, or neither. */
  lift: 'raised' | 'sunken' | 'flat';
  /** The colour of a card's shade, alpha and all: the theme's own colour rather than grey where it has one. */
  shade: string;
  /** How bright the light along a card's top edge is, as the alpha of white, two hex digits; none where left out. */
  light?: string;
  /** A card's faint outline, which its finish is drawn with. */
  edge: string;
  /** A stripe of the theme's colour down a card's left side. */
  stripe?: string;
  /**
   * The chosen one a fill going from one shade to another, left to right,
   * where it has one: never to nothing, and ringed in the first, so that its
   * right end is seen as sharply as its left (8 Dec, Kayra: it faded into the
   * tray there).
   */
  mark?: readonly [string, string];
  /** Play's fill and what is on it, where it is not the theme's own primary. */
  go?: { fill: string; ink: string };
  /** The whole window lit at this colour temperature, in kelvin: see `Effects.warmth`. */
  warmth?: number;
};

/** [colours], drawn with [depth]. */
export function withDepth(colours: Palette, depth: Depth): Palette {
  const parts: string[] = [];
  if (depth.light) parts.push(`inset 0 1px 0 0 #ffffff${depth.light}`);
  if (depth.lift === 'raised') parts.push(`inset 0 -1px 0 0 ${depth.shade}`, `inset 0 -12px 14px -12px ${depth.shade}`);
  if (depth.lift === 'sunken') parts.push(`inset 0 1px 0 0 ${depth.shade}`, `inset 0 12px 14px -12px ${depth.shade}`);
  const surface = parts.length > 0 ? parts.join(', ') : null;
  const card = depth.stripe ? [surface, `inset 3px 0 0 0 ${depth.stripe}`].filter(Boolean).join(', ') : surface;
  const sheen = depth.light ? `linear-gradient(180deg, #ffffff${depth.light} 0px, #ffffff00 24px)` : null;
  const page = `linear-gradient(180deg, ${colours.bg} 0%, ${depth.foot ?? colours.bg} 100%)`;
  return withEffects(
    { ...colours, outline: depth.edge },
    {
      backdrop: [...(depth.glows ?? []), page],
      sheen,
      shadow: card,
      // Not glass: nothing is blurred and nothing shows through.
      veil: 0,
      coverWash: 0,
      ...(depth.warmth ? { warmth: depth.warmth } : {}),
      // A button the same, without the stripe, which is a card's.
      control: {
        sheen,
        shadow: surface,
        ...(depth.go ? { go: depth.go } : {}),
        ...(depth.mark ? chosen(depth.mark) : {}),
      },
    }
  );
}

/** Two hex digits of alpha at the end of [colour], as a share. */
const alphaOf = (colour: string) => (colour.length === 9 ? parseInt(colour.slice(7), 16) / 255 : 1);
const withAlpha = (colour: string, alpha: number) =>
  colour.slice(0, 7) + Math.round(Math.min(1, alpha) * 255).toString(16).padStart(2, '0');

/**
 * The chosen one's fill and ring from its two shades: the second at least
 * half as strong as the first, and a ring of the first, stronger, all round.
 */
function chosen([from, to]: readonly [string, string]): { markFill: string; mark: string } {
  const end = withAlpha(to, Math.max(alphaOf(to), alphaOf(from) / 2));
  return {
    markFill: `linear-gradient(90deg, ${from} 0%, ${end} 100%)`,
    mark: `inset 0 0 0 1px ${withAlpha(from, alphaOf(from) * 2.4)}`,
  };
}
