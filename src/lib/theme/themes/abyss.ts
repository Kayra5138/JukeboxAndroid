import { withEffects, type Magnify } from '../effects.ts';
import type { Theme } from '../tokens.ts';
import { GLASS_MAGNIFY } from './glass.ts';

/**
 * Deep sea: dark water, all but black, with light that lives in it, cyan,
 * as the sea's own creatures make (5 Dec, Kayra chose it from five drawn).
 *
 * Glass the colour of deep water, its rim a thread of cyan, and the chosen
 * one lit from within as those creatures are. Its page is a photograph of
 * jellyfish, turned to the theme's own petrol and cyan.
 */

/** glass-magnify, its own: The lens as everywhere: water bends what is seen through it, no more than glass does. */
const ABYSS_MAGNIFY: Magnify = {
  ...GLASS_MAGNIFY,
  lens: { ...GLASS_MAGNIFY.lens },
  veil: '#010d12a6',
  sheen: 'linear-gradient(180deg, #ffffff12 0%, #ffffff00 50%)',
  shadow: 'inset 0 0 0 1px #78fff01f, inset 0 -10px 18px -8px #4ef2e033',
  edge: '#78fff059',
  halo: { strength: 0.8, radius: 14 },
};

export const abyss: Theme = {
  id: 'abyss',
  nameKey: 'abyss',
  group: 'glassDark',
  base: 'dark',
  colours: withEffects(
    {
      bg: '#021a22',
      bar: '#021a2299',
      surface: '#021a2099',
      surfaceRaised: '#ffffff12',
      border: '#78fff01f',
      borderStrong: '#78fff05c',
      text: '#e6fbf8',
      textSecondary: '#cdeeea',
      textMuted: '#b5dcd8',
      textFaint: '#a2ccc8',
      textDisabled: '#5f8582',
      primary: '#4ef2e0',
      onPrimary: '#021a1c',
      accent: '#6ff5e6',
      onAccent: '#021a1c',
      accentMuted: '#6ff5e652',
      accentSoft: '#6ff5e61f',
      danger: '#ffb4b4',
      dangerSoft: '#ffb4b41a',
      success: '#a8f0c8',
      successSoft: '#a8f0c81a',
      warning: '#ffe08a',
      scrim: '#00000080',
      pressed: '#4ef2e026',
      switchTrack: '#ffffff26',
      switchThumb: '#cdeeea',
      selected: '#4ef2e0',
      onSelected: '#021a1c',
      outline: '#4ef2e066',
    },
    {
      /*
        "Neon jellyfish under a black light" by mdburnette (WordPress Photo
        Directory, CC0), its violet water turned to the theme's own (5 Dec,
        Kayra: "darker, petrol blue, deep water"): the photograph's light
        laid along a ramp from the deep to the cyan of the creatures, and
        darker toward the foot, by `.local/drawn/grade.py`. A thin veil at the
        foot, as Night glass has.
      */
      backdrop: ['linear-gradient(180deg, #00000000 0%, #00000000 60%, #0000001a 100%)'],
      picture: {
        name: 'abyss',
        // Measured where the plain page's glows and ends are, as seen with the veil: see Aero.
        plain: { glows: ['#10474f', '#031f27', '#031d23'], top: '#052e38', foot: '#010f14' },
        // Measured from the picture: its commonest colours, then its darkest and its lightest pixel. Not read over: see Aero.
        colours: [
          '#021c25', '#084753', '#126b72', '#03222b', '#011118', '#010d14', '#021a23', '#02151d', '#05333d',
          '#021821', '#011821', '#43b0ac', '#011a22', '#01151d', '#021118', '#010c11', '#00171f', '#001117', '#000a0e', '#edfeff',
        ],
        top: '#052e38',
        foot: '#010f14',
        readOver: false,
      },
      sheen: 'linear-gradient(180deg, #ffffff0d 0px, #ffffff00 40px)',
      shadow: 'inset 0 0 0 1px #78fff014, inset 0 -10px 18px -10px #4ef2e026',
      veil: 8,
      // Enough that the faintest line is read at 4.5:1 over any cover; see the tests.
      coverWash: 0.78,
      magnify: ABYSS_MAGNIFY,
      control: {
        sheen: 'linear-gradient(180deg, #ffffff0d 0%, #ffffff00 50%)',
        shadow: 'inset 0 0 0 1px #78fff01f, inset 0 -8px 12px -6px #4ef2e033',
        // Play lit cyan, as the creatures are.
        go: { fill: '#4ef2e0', ink: '#021a1c' },
        // The chosen one lit from within.
        mark: 'inset 0 0 0 1px #a0fff5b3, inset 0 0 12px 0 #ffffff59',
      },
    }
  ),
};
