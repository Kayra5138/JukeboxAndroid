import { coverGlassColours, coverGlassOver } from '../coverGlass.ts';
import type { CoverHue, Palette, Theme } from '../tokens.ts';

/*
  Cover glass by night: near-black glass over a deep sky of the
  colours of the record that is on. See `coverGlass.ts`.
*/

/** Cover glass by night as it is drawn over the sky of [hues]: for measuring it over every cover. */
export function auroraColours(hues: readonly CoverHue[]): Palette {
  return coverGlassOver(hues, false);
}

export const aurora: Theme = {
  id: 'aurora',
  nameKey: 'aurora',
  group: 'glassDark',
  base: 'dark',
  colours: coverGlassColours(false),
  dynamic: {
    // The cover's colours for the page's sky alone: the theme is the same whatever plays (`Effects.coverSky`).
    needs: ['coverSky'],
    resolve: () => ({ base: 'dark', colours: coverGlassColours(false) }),
  },
};
