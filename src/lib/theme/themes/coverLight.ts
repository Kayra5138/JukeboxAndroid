import { accentFrom, coverColour } from '../coverAccent.ts';
import type { Theme } from '../tokens.ts';
import { light } from './light.ts';

/**
 * Cover flat, light: the default light theme, with the accent of whatever is
 * playing, as `cover` is the dark one with it (28 Nov, Kayra).
 *
 * Everything neutral is `light`'s and stays put; only the accent moves, to
 * the colour of the record that is on, held to what can be read on white.
 *
 * With nothing playing, no cover, or a cover with no colour in it, this is
 * `light` exactly.
 */
export const coverLight: Theme = {
  id: 'coverLight',
  nameKey: 'coverLight',
  group: 'flatLight',
  base: 'light',
  colours: light.colours,
  dynamic: {
    needs: ['cover'],
    resolve: (around) => {
      const accent = accentFrom(coverColour(around.cover), light.colours);
      return { base: 'light', colours: accent ? { ...light.colours, ...accent } : light.colours };
    },
  },
};
