import { withEffects, type Magnify } from '../effects.ts';
import type { Theme } from '../tokens.ts';
import { GLASS_MAGNIFY } from './glass.ts';

/** The colour its glass is tinted with: clear glass on a pale page is white. */
const TINT = '#f0f8d8';

/** glass-magnify, its own: the lens as everywhere, under a veil of its tint. */
const CITRUS_MAGNIFY: Magnify = {
  ...GLASS_MAGNIFY,
  veil: `${TINT}8c`,
  sheen: 'linear-gradient(180deg, #ffffff80 0%, #fffbd033 45%, #ffffff00 70%)',
  shadow: 'inset 0 1px 0 0 #ffffffe6, inset 0 0 0 1px #ffffff66',
  edge: '#ffffffcc',
  halo: { strength: 0.7, radius: 12 },
};

/**
 * Citrus: a summer noon through a glass of lemonade (8 Dec, Kayra chose it
 * from six drawn).
 *
 * Glass lit lemon and lime, the freshest of the light themes, and the
 * accent and the chosen one the green of a lime's rind. Its page is a wave
 * of green light by PerfectHue, turned to the theme's lime and lemon.
 *
 * The ink is a deep shade of the theme's own colour and not black, so that
 * it belongs to the page, and every level of it meant to be read clears
 * 4.5:1 over the deepest part of any glow.
 */
export const citrus: Theme = {
  id: 'citrus',
  nameKey: 'citrus',
  group: 'glassLight',
  base: 'light',
  colours: withEffects(
    {
      bg: '#f6fbe2',
      bar: `${TINT}66`,
      surface: `${TINT}73`,
      surfaceRaised: '#ffffff59',
      border: '#26420c1f',
      borderStrong: '#26420c59',

      text: '#1c2810',
      textSecondary: '#2a3a19',
      textMuted: '#31421e',
      textFaint: '#364822',
      textDisabled: '#7f8f6a',

      primary: '#1c2810',
      onPrimary: '#ffffff',

      accent: '#32620a',
      onAccent: '#ffffff',
      accentMuted: '#32620a66',
      accentSoft: '#32620a1f',

      danger: '#8f1d17',
      dangerSoft: '#8f1d171f',
      success: '#165c30',
      successSoft: '#165c301f',
      warning: '#6e4706',

      scrim: '#26420c4d',
      pressed: '#26420c14',

      switchTrack: '#26420c2e',
      switchThumb: '#ffffff',

      // What is chosen, a pane of the theme's colour under its two shades across it (`control.markFill`).
      selected: '#cfe9a3cc',
      onSelected: '#1c2810',

      outline: '#ffffffb3',
    },
    {
      /*
        "Data Waves" by Jason Benjamin (PerfectHue), used with his permission,
        Kayra's choice (8 Dec): a wave of green light, its colour laid along
        the theme's lime and lemon and lifted toward white by `.local/drawn/
        light_grade.py`. A tenth of white over its foot, where the bars stand.
      */
      backdrop: ['linear-gradient(180deg, #ffffff00 0%, #ffffff00 60%, #ffffff1a 100%)'],
      picture: {
        name: 'citrus',
        // Measured where the plain page's glows and ends are, as seen with the veil: see Aero.
        plain: { glows: ['#c3eba4', '#e5f8c6', '#d1eeb6'], top: '#d5f2ba', foot: '#bde0a1' },
        // Measured from the picture: its commonest colours, then its darkest and its lightest pixel. Not read over: see Aero.
        colours: [
          '#d9f6b8', '#bfeca5', '#bceaa1', '#c5efaa', '#b6e296', '#f7fde3', '#a5cf84', '#e6f9c4', '#d0f3b2',
          '#e1f6bf', '#b0dc8e', '#f4fcda', '#f5fcde', '#bae69c', '#8cb470', '#f3fcde', '#f0fbd5', '#f6fbe0', '#7d9f63', '#fbffef',
        ],
        top: '#d5f2ba',
        foot: '#bde0a1',
        readOver: false,
      },
      sheen: 'linear-gradient(180deg, #ffffff80 0px, #ffffff00 48px)',
      shadow: null,
      veil: 8,
      // Enough that the faintest line and the accent are read at 4.5:1 over any cover; see the tests.
      coverWash: 0.87,
      magnify: CITRUS_MAGNIFY,
      glassTint: TINT,
      frostedWash: 0.6,
      control: {
        sheen: 'linear-gradient(135deg, #e3f5a840 0%, #ffffff40 100%)',
        shadow: 'inset 0 1px 0 0 #ffffffcc',
        // Play the theme's own deep colour, with white on it.
        go: { fill: '#3f7a10', ink: '#ffffff' },
        // The chosen one a pane of the theme's colour, ringed in white and lit softly along its top.
        markFill: 'linear-gradient(90deg, #e3f5a8cc 0%, #a7d867cc 100%)',
        mark: 'inset 0 1px 0 0 #ffffffe6, inset 0 0 0 1px #ffffff73, inset 0 8px 8px -6px #ffffff80',
      },
    }
  ),
};
