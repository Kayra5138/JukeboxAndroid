import { parseColour, withAlpha } from './colour.ts';

/**
 * A theme's inset shadows made cheap to draw.
 *
 * An inset shadow with a blur is drawn by Android as a clip to the surface's
 * rounded shape, a ring round it, and a blur of that ring worked out again
 * every time the surface is drawn, which for a button in a list is every
 * frame of a scroll. Measured on the phone (1 Dec): Sundown, whose cards and
 * buttons glow with blurred neon, took 13 ms of the drawing thread a frame
 * where Night glass, whose rims are sharp, took 6 and a flat theme 5; the
 * difference was all in those blurs, and "Hold the decoration still" did not
 * take them away.
 *
 * So a blurred one is drawn instead as light coming in from each edge it
 * reaches: a gradient from that edge, as deep as the shadow reaches in and as
 * soft as its blur, which is a picture filled once with no blur at all. A
 * shadow with no blur, a sharp line along a rim, is left as it is. The themes
 * still say their shadows as CSS says them; this is how they are drawn.
 */

/** One inset shadow: its offset, its blur, its spread, in pixels, and its colour. */
type Inset = { x: number; y: number; blur: number; spread: number; colour: string };

const PART = /^inset\s+(-?\d+(?:\.\d+)?)(?:px)?\s+(-?\d+(?:\.\d+)?)(?:px)?\s+(\d+(?:\.\d+)?)(?:px)?\s+(-?\d+(?:\.\d+)?)(?:px)?\s+(#[0-9a-f]{6}(?:[0-9a-f]{2})?)$/i;

function parse(part: string): Inset | null {
  const found = PART.exec(part.trim());
  if (!found) return null;
  return { x: Number(found[1]), y: Number(found[2]), blur: Number(found[3]), spread: Number(found[4]), colour: found[5]! };
}

/** A length in pixels as a gradient's stop is written. */
const px = (value: number) => `${Math.round(Math.max(0, value) * 10) / 10}px`;

/**
 * The light of [shadow] coming in from one edge, as a gradient from that edge
 * inwards ([angle], as CSS has it: 180deg from the top), or null where it does
 * not reach in from there. [depth] is how far in the shadow's edge stands from
 * that side: its spread, and its offset towards the inside.
 *
 * The blur is a fall from the whole of the colour to none across [blur],
 * centred on that edge: half of it where the shadow's edge is, all of it a
 * half blur further out, nothing a half blur further in.
 */
function fromEdge(angle: number, depth: number, blur: number, colour: string): string | null {
  const parsed = parseColour(colour);
  if (!parsed) return null;
  const end = depth + blur / 2;
  if (end <= 0) return null;
  const start = depth - blur / 2;
  const clear = withAlpha(colour.slice(0, 7), 0);
  if (start > 0) {
    return `linear-gradient(${angle}deg, ${colour} 0px, ${colour} ${px(start)}, ${clear} ${px(end)})`;
  }
  // Already part way through its fall at the edge itself: as much of it there as is left.
  const share = blur > 0 ? Math.min(1, end / blur) : 1;
  const at = withAlpha(colour.slice(0, 7), parsed.alpha * share);
  return `linear-gradient(${angle}deg, ${at} 0px, ${clear} ${px(end)})`;
}

/**
 * [sheen] and [shadow] as they are to be drawn: the blurred shadows taken out
 * of the shadow and put over the sheen as gradients, the sharp ones left in
 * the shadow. Either may come back null where nothing is left of it. The same
 * answer for the same question, kept, since it is asked for every surface.
 */
export function softened(sheen: string | null, shadow: string | null): { sheen: string | null; shadow: string | null } {
  const key = `${sheen ?? ''}|${shadow ?? ''}`;
  const kept = MADE.get(key);
  if (kept) return kept;
  const sharp: string[] = [];
  const light: string[] = [];
  for (const part of shadow?.split(',') ?? []) {
    const inset = parse(part);
    if (!inset || inset.blur === 0) {
      if (part.trim()) sharp.push(part.trim());
      continue;
    }
    const { x, y, blur, spread, colour } = inset;
    // How far in the shadow's edge stands from each side: its spread, and its offset towards that side's inside.
    const edges: [number, number][] = [
      [180, spread + y],
      [0, spread - y],
      [90, spread + x],
      [270, spread - x],
    ];
    for (const [angle, depth] of edges) {
      const made = fromEdge(angle, depth, blur, colour);
      if (made) light.push(made);
    }
  }
  const made = {
    // The light first, over the sheen: an inset shadow is drawn over a background.
    sheen: light.length > 0 || sheen ? [...light, ...(sheen ? [sheen] : [])].join(', ') : null,
    shadow: sharp.length > 0 ? sharp.join(', ') : null,
  };
  MADE.set(key, made);
  return made;
}

const MADE = new Map<string, { sheen: string | null; shadow: string | null }>();
