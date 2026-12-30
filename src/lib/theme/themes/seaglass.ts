import { withEffects, type Magnify } from '../effects.ts';
import type { Theme } from '../tokens.ts';
import { GLASS_MAGNIFY } from './glass.ts';

/** The colour its glass is tinted with: clear glass on a pale page is white. */
const TINT = '#dcf2ec';

/** glass-magnify, its own: the lens as everywhere, under a veil of its tint. */
const SEAGLASS_MAGNIFY: Magnify = {
  ...GLASS_MAGNIFY,
  veil: `${TINT}8c`,
  sheen: 'linear-gradient(180deg, #ffffff80 0%, #d4f6f033 45%, #ffffff00 70%)',
  shadow: 'inset 0 1px 0 0 #ffffffe6, inset 0 0 0 1px #ffffff66',
  edge: '#ffffffcc',
  halo: { strength: 0.7, radius: 12 },
};

/**
 * Sea glass: frosted shards worn smooth by the sea, on the sand of a beach
 * (8 Dec, Kayra chose it from six drawn).
 *
 * Glass the mint and turquoise of sea glass, frosted, over the beige of the
 * sand, and the accent and the chosen one the blue-green of deep water. The
 * page is a sea of glass by PerfectHue, turned to the theme's mint and
 * turquoise.
 *
 * The ink is a deep shade of the theme's own colour and not black, so that
 * it belongs to the page, and every level of it meant to be read clears
 * 4.5:1 over the deepest part of any glow.
 */
export const seaglass: Theme = {
  id: 'seaglass',
  nameKey: 'seaglass',
  group: 'glassLight',
  base: 'light',
  colours: withEffects(
    {
      bg: '#e6f4f1',
      bar: `${TINT}66`,
      surface: `${TINT}73`,
      surfaceRaised: '#ffffff59',
      border: '#0b3b3e1f',
      borderStrong: '#0b3b3e59',

      text: '#10302d',
      textSecondary: '#1f413d',
      textMuted: '#264a46',
      textFaint: '#2b504c',
      textDisabled: '#7b9894',

      primary: '#10302d',
      onPrimary: '#ffffff',

      accent: '#095c61',
      onAccent: '#ffffff',
      accentMuted: '#095c6166',
      accentSoft: '#095c611f',

      danger: '#8f1d17',
      dangerSoft: '#8f1d171f',
      success: '#165c30',
      successSoft: '#165c301f',
      warning: '#6e4706',

      scrim: '#0b3b3e4d',
      pressed: '#0b3b3e14',

      switchTrack: '#0b3b3e2e',
      switchThumb: '#ffffff',

      // What is chosen, a pane of the theme's colour under its two shades across it (`control.markFill`).
      selected: '#a9ded6cc',
      onSelected: '#10302d',

      outline: '#ffffffb3',
    },
    {
      /*
        "Sea Waves - Alt" by Jason Benjamin (PerfectHue), used with his
        permission, Kayra's choice (8 Dec): a sea of glass under a sky, cut
        to the phone from its widest picture, its blue laid along the theme's
        mint and turquoise and lifted toward white by `.local/drawn/
        light_grade.py`. A tenth of white over its foot, where the bars stand.
      */
      backdrop: ['linear-gradient(180deg, #ffffff00 0%, #ffffff00 60%, #ffffff1a 100%)'],
      picture: {
        name: 'seaglass',
        // Measured where the plain page's glows and ends are, as seen with the veil: see Aero.
        plain: { glows: ['#b4eae9', '#c3e9eb', '#83c3c3'], top: '#98dcdc', foot: '#80bebe' },
        // Measured from the picture: its commonest colours, then its darkest and its lightest pixel. Not read over: see Aero.
        colours: [
          '#a0e3e1', '#80c4c5', '#7bbfc1', '#d8f0f2', '#8ed4d4', '#72b6b8', '#97dcdb', '#77bbbe', '#67aaae',
          '#e8f6f7', '#6cb0b2', '#85cbca', '#c2eeed', '#b5e6e7', '#f7fdfd', '#effafa', '#ddf2f3', '#def6f4', '#65a1a1', '#fbffff',
        ],
        top: '#98dcdc',
        foot: '#80bebe',
        readOver: false,
      },
      sheen: 'linear-gradient(180deg, #ffffff80 0px, #ffffff00 48px)',
      shadow: null,
      veil: 8,
      // Enough that the faintest line and the accent are read at 4.5:1 over any cover; see the tests.
      coverWash: 0.87,
      magnify: SEAGLASS_MAGNIFY,
      glassTint: TINT,
      frostedWash: 0.6,
      control: {
        sheen: 'linear-gradient(135deg, #bfece440 0%, #ffffff40 100%)',
        shadow: 'inset 0 1px 0 0 #ffffffcc',
        // Play the theme's own deep colour, with white on it.
        go: { fill: '#0d7178', ink: '#ffffff' },
        // The chosen one a pane of the theme's colour, ringed in white and lit softly along its top.
        markFill: 'linear-gradient(90deg, #bfece4cc 0%, #7fcac4cc 100%)',
        mark: 'inset 0 1px 0 0 #ffffffe6, inset 0 0 0 1px #ffffff73, inset 0 8px 8px -6px #ffffff80',
      },
    }
  ),
};
