import { withEffects, type Magnify } from '../effects.ts';
import type { Theme } from '../tokens.ts';
import { GLASS_MAGNIFY } from './glass.ts';

/**
 * Forest night: dark green glass in a wood at night, under a green aurora,
 * among fireflies (5 Dec, Kayra chose it from five drawn).
 *
 * Glass the green of leaves in the dark, its rim a pale green thread, the
 * chosen one emerald glass, and the accent the yellow-green of a firefly.
 * The dark themes had no green. Its page is a photograph of a rainforest,
 * turned from day to night.
 */

/** glass-magnify, its own: The lens as everywhere. */
const GROVE_MAGNIFY: Magnify = {
  ...GLASS_MAGNIFY,
  lens: { ...GLASS_MAGNIFY.lens },
  veil: '#03100aa6',
  sheen: 'linear-gradient(180deg, #ffffff12 0%, #ffffff00 50%)',
  shadow: 'inset 0 1px 0 0 #c8ffd838, inset 0 0 0 1px #b4ffc81f, inset 0 -10px 18px -8px #50dc8c26',
  edge: '#b4ffc859',
  halo: { strength: 0.8, radius: 14 },
};

export const grove: Theme = {
  id: 'grove',
  nameKey: 'grove',
  group: 'glassDark',
  base: 'dark',
  colours: withEffects(
    {
      bg: '#041a10',
      bar: '#041a1099',
      surface: '#061e1499',
      surfaceRaised: '#b4ffc814',
      border: '#b4ffc826',
      borderStrong: '#b4ffc85c',
      text: '#eefbf1',
      textSecondary: '#dcefe0',
      textMuted: '#c4dbca',
      textFaint: '#b3cdb9',
      textDisabled: '#6a8571',
      primary: '#d8f36a',
      onPrimary: '#132007',
      accent: '#d8f36a',
      onAccent: '#132007',
      accentMuted: '#d8f36a52',
      accentSoft: '#d8f36a1f',
      danger: '#ffb4a8',
      dangerSoft: '#ffb4a81a',
      success: '#a8f0c0',
      successSoft: '#a8f0c01a',
      warning: '#ffe08a',
      scrim: '#00000080',
      pressed: '#b4ffc826',
      switchTrack: '#ffffff26',
      switchThumb: '#dcefe0',
      selected: '#1b6e48',
      onSelected: '#eefbf1',
      outline: '#d8f36a66',
    },
    {
      /*
        "Panoramic view of the rainforest in Sarapiquí" by Juan Pablo Vega
        Murillo (WordPress Photo Directory, CC0), Kayra's choice (5 Dec),
        turned from day to night by `.local/drawn/grove_night.py`: darker,
        the leaves an emerald, the overcast sky a deep night blue-green, the
        edges darker still, and a few fireflies over the trees. A thin veil
        at the foot, as Night glass has.
      */
      backdrop: ['linear-gradient(180deg, #00000000 0%, #00000000 60%, #0000001a 100%)'],
      picture: {
        name: 'grove',
        // Measured where the plain page's glows and ends are, as seen with the veil: see Aero.
        plain: { glows: ['#142b2b', '#0a1a17', '#050704'], top: '#0d1f1f', foot: '#030503' },
        // Measured from the picture: its commonest colours, then its darkest and its lightest pixel. Not read over: see Aero.
        colours: [
          '#040805', '#1d3b38', '#070e09', '#010101', '#254945', '#112927', '#0b1712', '#0b1d1b', '#172f2b',
          '#030c08', '#010402', '#0d201e', '#020704', '#020403', '#071510', '#030403', '#11221d', '#000101', '#000000', '#e3eeb1',
        ],
        top: '#0d1f1f',
        foot: '#030503',
        readOver: false,
      },
      sheen: 'linear-gradient(180deg, #ffffff0d 0px, #ffffff00 40px)',
      shadow: 'inset 0 1px 0 0 #c8ffd824, inset 0 0 0 1px #b4ffc814',
      veil: 8,
      // Enough that the faintest line is read at 4.5:1 over any cover; see the tests.
      coverWash: 0.78,
      magnify: GROVE_MAGNIFY,
      control: {
        sheen: 'linear-gradient(180deg, #ffffff0d 0%, #ffffff00 50%)',
        shadow: 'inset 0 1px 0 0 #c8ffd82e, inset 0 0 0 1px #b4ffc81f',
        // Play a firefly.
        go: { fill: '#d8f36a', ink: '#132007' },
        // The chosen one emerald glass, lit from within.
        mark: 'inset 0 0 0 1px #aaffc899, inset 0 0 10px 0 #50dc8c59',
      },
    }
  ),
};
