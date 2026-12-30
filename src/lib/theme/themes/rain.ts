import { withEffects, type Magnify } from '../effects.ts';
import type { Theme } from '../tokens.ts';
import { GLASS_MAGNIFY } from './glass.ts';

/**
 * Rainy glass: a city on a rainy night, its lights on the wet road (5 Dec,
 * Kayra chose it from five drawn).
 *
 * Cold smoked glass, grey going to teal, over warm lights, and its accent
 * the glass's own teal made bright, a turquoise (12 Dec, Kayra, of six tried
 * over the photograph; the amber it had was too yellow). Its lens is bent
 * harder than the other dark glass's: on this glass it reads as a drop. Its
 * page is a photograph of Shinjuku in the rain, its lights taken down.
 */

/** glass-magnify, its own: Bent as a drop bends what is behind it: harder than the other dark glass. */
const RAIN_MAGNIFY: Magnify = {
  ...GLASS_MAGNIFY,
  lens: { ...GLASS_MAGNIFY.lens, strength: 0.55, fish: 0.08 },
  veil: '#0a1216a6',
  sheen: 'linear-gradient(180deg, #ffffff12 0%, #ffffff00 50%)',
  shadow: 'inset 0 1px 0 0 #ffffff38, inset 0 0 0 1px #c8ebeb1f',
  edge: '#c8ebeb59',
  halo: { strength: 0.8, radius: 14 },
};

export const rain: Theme = {
  id: 'rain',
  nameKey: 'rain',
  group: 'special',
  base: 'dark',
  colours: withEffects(
    {
      bg: '#0a1216',
      bar: '#0a121699',
      surface: '#12202499',
      surfaceRaised: '#ffffff14',
      border: '#ffffff1f',
      borderStrong: '#ffffff5c',
      text: '#eef4f3',
      textSecondary: '#dbe6e5',
      textMuted: '#c6d4d3',
      textFaint: '#b5c6c5',
      textDisabled: '#6f8584',
      primary: '#5fdcc8',
      onPrimary: '#04161a',
      accent: '#7ee8d8',
      onAccent: '#04161a',
      accentMuted: '#7ee8d852',
      accentSoft: '#7ee8d81f',
      danger: '#ffb4a8',
      dangerSoft: '#ffb4a81a',
      success: '#a8f0d0',
      successSoft: '#a8f0d01a',
      warning: '#ffe08a',
      scrim: '#00000080',
      pressed: '#ffffff1a',
      switchTrack: '#ffffff26',
      switchThumb: '#dbe6e5',
      selected: '#5fdcc8',
      onSelected: '#04161a',
      outline: '#7ee8d866',
    },
    {
      /*
        Shinjuku on a rainy night, taken by a friend of Kayra's, who gave it
        to the app and asked not to be named (12 Dec): the signs of a street
        over umbrellas, one lit amber. Cut to the screen round the street,
        made darker, the green of the tree taken down, and its brightest the
        most, the signs and the lamps (Kayra chose "D" of four, its lights
        lower still); the faces that can be told apart out of focus. A veil
        only over the foot, where the umbrellas are.
      */
      backdrop: ['linear-gradient(180deg, #00000000 0%, #00000000 50%, #00000040 75%, #00000059 100%)'],
      picture: {
        name: 'rain',
        // Measured where the plain page's glows and ends are, as seen with the veil: see Aero.
        plain: { glows: ['#111011', '#1e1c1d', '#23211a'], top: '#1f1621', foot: '#010100' },
        // Measured from the picture: its commonest colours, then its darkest and its lightest pixel. Not read over: see Aero.
        colours: [
          '#000000', '#4e3c32', '#1e1c18', '#615c4d', '#2b2720', '#171512', '#422c29', '#0e0e0e', '#475350',
          '#212323', '#131110', '#0e0808', '#203d48', '#090708', '#050303', '#030102', '#010102', '#3c1328', '#000000', '#7a807c',
        ],
        top: '#1f1621',
        foot: '#010100',
        readOver: false,
      },
      // And the rain itself, on the window in front of it (5 Dec, Kayra: "the rain has to fall").
      rain: true,
      sheen: 'linear-gradient(180deg, #ffffff12 0px, #ffffff00 40px)',
      shadow: 'inset 0 1px 0 0 #ffffff1f, inset 0 0 0 1px #c8ebeb14',
      veil: 8,
      // Enough that the faintest line is read at 4.5:1 over any cover; see the tests.
      coverWash: 0.78,
      magnify: RAIN_MAGNIFY,
      control: {
        sheen: 'linear-gradient(180deg, #ffffff14 0%, #ffffff00 50%)',
        shadow: 'inset 0 1px 0 0 #ffffff2e, inset 0 0 0 1px #c8ebeb1f',
        // Play in the accent's turquoise.
        go: { fill: '#5fdcc8', ink: '#04161a' },
        // The chosen one turquoise, lit along its top.
        mark: 'inset 0 0 0 1px #aaf3e8b3, inset 0 1px 0 0 #ffffff99',
      },
    }
  ),
};
