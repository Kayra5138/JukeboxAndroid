import { useSyncExternalStore } from 'react';

import { coverSkyOf, huesFor, plainSkyOf, type CoverSky } from './coverGlass.ts';
import { edgesAt, type Edges, type SkyPattern } from './effects.ts';
import { themeSurroundings } from './registry.ts';

/** A sky as the page draws it: its mesh as a style, and the beams and ribbons over it. */
export type DrawnSky = { backdrop: { experimental_backgroundImage: string } & Edges; pattern: SkyPattern };

/** Each sky's style, made once, so that the same sky is the same style and nothing is drawn again for it. */
const DRAWN = new WeakMap<CoverSky, DrawnSky>();

/** What the store holds of the cover's colours, read for the sky alone. */
const huesNow = () => themeSurroundings.get().coverHues ?? null;

/**
 * The sky of the cover of what is playing, by day or by night ([side]), for
 * a page whose theme says its sky is the cover's (`Effects.coverSky`); null
 * for any other. Only what reads this is drawn again when the record
 * changes: the sky, and not the palette or anything written with it (29 Nov,
 * Kayra). With nothing playing, the last record's sky. [plain], the same
 * sky as a plain gradient (`plainSkyOf`).
 */
export function useCoverSky(side: 'day' | 'night' | undefined, plain = false): DrawnSky | null {
  const hues = useSyncExternalStore(themeSurroundings.subscribe, huesNow);
  if (!side) return null;
  const sky = (plain ? plainSkyOf : coverSkyOf)(huesFor(hues), side === 'day');
  let drawn = DRAWN.get(sky);
  if (!drawn) {
    drawn = { backdrop: { experimental_backgroundImage: sky.backdrop.join(', '), ...edgesAt(0) }, pattern: sky.pattern };
    DRAWN.set(sky, drawn);
  }
  return drawn;
}
