import { accentFrom, coverColour, neutralsFrom } from '../coverAccent.ts';
import { withDepth } from '../flatDepth.ts';
import type { Theme } from '../tokens.ts';
import { light, DEPTH } from './light.ts';

/**
 * Cover flat, light: the default light theme coloured by whatever is
 * playing, as `cover` is the dark one (28 Nov, Kayra): the accent the
 * record's colour, held to what can be read on white, and the page, the
 * cards, the bars and the lines a little of it too (8 Dec, see `cover`).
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
      const cover = coverColour(around.cover);
      const neutrals = neutralsFrom(cover, light.colours, 'light');
      const accent = neutrals ? accentFrom(cover, neutrals) : null;
      if (!neutrals || !accent) return { base: 'light', colours: light.colours };
      /*
        The page, the cards, the bars and the lines a little of the cover's
        colour, the accent all of it, a glow of it in the page's corner and
        the chosen one two shades of it, ringed (8 Dec, Kayra: only the
        accent moving left most of the theme plain).
      */
      const glow = accent.accent.slice(0, 7);
      return {
        base: 'light',
        colours: withDepth(
          { ...neutrals, ...accent },
          {
            ...DEPTH,
            // One colour down the page: a foot of the plain theme's grey under a tinted page was a seam of grey.
            foot: undefined,
            glows: [`radial-gradient(circle at 85% 0%, ${glow}1f 0%, ${glow}00 55%)`],
            edge: `${glow}1f`,
            mark: [`${glow}38`, `${glow}14`],
          }
        ),
      };
    },
  },
};
