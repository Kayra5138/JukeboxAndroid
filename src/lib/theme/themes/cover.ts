import { accentFrom, coverColour, neutralsFrom } from '../coverAccent.ts';
import { withDepth } from '../flatDepth.ts';
import type { Theme } from '../tokens.ts';
import { dark, DEPTH } from './dark.ts';

/**
 * From the cover: the default dark theme, coloured by whatever is playing.
 *
 * The accent is the record's colour, held to what can be read; and since 8
 * Dec (Kayra: only the accent moving left most of the theme plain) the page,
 * the cards, the bars and their lines take a little of it too, more as they
 * rise (`neutralsFrom`), with a glow of it in the page's corner and the
 * chosen one two shades of it. Every neutral keeps its own lightness, and
 * the writing stays as it was: the app is a little different for every song
 * without being harder to read, and without a page that is a new colour
 * every three minutes.
 *
 * With nothing playing, no cover, or a cover with no colour in it, this is
 * `dark` exactly, sky blue and all.
 */
export const cover: Theme = {
  id: 'cover',
  nameKey: 'cover',
  group: 'flatDark',
  base: 'dark',
  colours: dark.colours,
  dynamic: {
    needs: ['cover'],
    resolve: (around) => {
      const cover = coverColour(around.cover);
      const neutrals = neutralsFrom(cover, dark.colours, 'dark');
      const accent = neutrals ? accentFrom(cover, neutrals) : null;
      if (!neutrals || !accent) return { base: 'dark', colours: dark.colours };
      /*
        The page, the cards, the bars and the lines a little of the cover's
        colour, the accent all of it, a glow of it in the page's corner and
        the chosen one two shades of it, ringed (8 Dec, Kayra: only the
        accent moving left most of the theme plain).
      */
      const glow = accent.accent.slice(0, 7);
      return {
        base: 'dark',
        colours: withDepth(
          { ...neutrals, ...accent },
          {
            ...DEPTH,
            // One colour down the page: a foot of the plain theme's grey under a tinted page was a seam of grey.
            foot: undefined,
            glows: [`radial-gradient(circle at 85% 0%, ${glow}24 0%, ${glow}00 55%)`],
            edge: `${glow}24`,
            mark: [`${glow}38`, `${glow}14`],
          }
        ),
      };
    },
  },
};
