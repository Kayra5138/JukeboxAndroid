import { coverGlassColours, coverGlassOver } from '../coverGlass.ts';
import type { CoverHue, Palette, Theme } from '../tokens.ts';

/*
  Cover glass by day: near-white glass over a pale sky of the
  colours of the record that is on. See `coverGlass.ts`.
*/

/** Cover glass by day as it is drawn over the sky of [hues]: for measuring it over every cover. */
export function auroraLightColours(hues: readonly CoverHue[]): Palette {
  return coverGlassOver(hues, true);
}

export const auroraLight: Theme = {
  id: 'auroraLight',
  nameKey: 'auroraLight',
  group: 'glassLight',
  base: 'light',
  colours: coverGlassColours(true),
  dynamic: {
    // The cover's colours for the page's sky alone: the theme is the same whatever plays (`Effects.coverSky`).
    needs: ['coverSky'],
    resolve: () => ({ base: 'light', colours: coverGlassColours(true) }),
  },
};
