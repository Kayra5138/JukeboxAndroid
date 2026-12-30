import { withEffects, type Magnify } from '../effects.ts';
import type { Theme } from '../tokens.ts';
import { GLASS_MAGNIFY } from './glass.ts';

/** The colour its glass is tinted with: clear glass on a pale page is white. */
const TINT = '#fbe3ea';

/** glass-magnify, its own: the lens as everywhere, under a veil of its tint. */
const SAKURA_MAGNIFY: Magnify = {
  ...GLASS_MAGNIFY,
  veil: `${TINT}8c`,
  sheen: 'linear-gradient(180deg, #ffffff80 0%, #ffd6e233 45%, #ffffff00 70%)',
  shadow: 'inset 0 1px 0 0 #ffffffe6, inset 0 0 0 1px #ffffff66',
  edge: '#ffffffcc',
  halo: { strength: 0.7, radius: 12 },
};

/**
 * Sakura: a spring morning under cherry blossom, its petals in the air
 * (8 Dec, Kayra chose it from six drawn).
 *
 * Glass the pale pink of the blossom, its rim white as a petal's edge, and
 * the accent and the chosen one a deep rose. The light themes had no pink.
 * Its page is a photograph of cherry blossom, turned to the theme's pinks.
 *
 * The ink is a deep shade of the theme's own colour and not black, so that
 * it belongs to the page, and every level of it meant to be read clears
 * 4.5:1 over the deepest part of any glow.
 */
export const sakura: Theme = {
  id: 'sakura',
  nameKey: 'sakura',
  group: 'glassLight',
  base: 'light',
  colours: withEffects(
    {
      bg: '#fdeef2',
      bar: `${TINT}66`,
      surface: `${TINT}73`,
      surfaceRaised: '#ffffff59',
      border: '#5a1f3a1f',
      borderStrong: '#5a1f3a59',

      text: '#36192a',
      textSecondary: '#4f2a3c',
      textMuted: '#5c3346',
      textFaint: '#633a4d',
      textDisabled: '#a58494',

      primary: '#36192a',
      onPrimary: '#ffffff',

      accent: '#9c2049',
      onAccent: '#ffffff',
      accentMuted: '#9c204966',
      accentSoft: '#9c20491f',

      danger: '#8f1d17',
      dangerSoft: '#8f1d171f',
      success: '#165c30',
      successSoft: '#165c301f',
      warning: '#6e4706',

      scrim: '#5a1f3a4d',
      pressed: '#5a1f3a14',

      switchTrack: '#5a1f3a2e',
      switchThumb: '#ffffff',

      // What is chosen, a pane of the theme's colour under its two shades across it (`control.markFill`).
      selected: '#f3b9cbcc',
      onSelected: '#36192a',

      outline: '#ffffffb3',
    },
    {
      /*
        "Cherry blossoms in bloom" by annezazu (WordPress Photo Directory,
        CC0), Kayra's choice (8 Dec): a canopy of blossom against a white
        sky, its colour laid along the theme's own pinks and lifted toward
        white by `.local/drawn/light_grade.py`, light as the theme is. A
        tenth of white over its foot, where the bars stand.
      */
      backdrop: ['linear-gradient(180deg, #ffffff00 0%, #ffffff00 60%, #ffffff1a 100%)'],
      picture: {
        name: 'sakura',
        // Measured where the plain page's glows and ends are, as seen with the veil: see Aero.
        plain: { glows: ['#e6bfc6', '#eecfd6', '#e3c2c8'], top: '#f5dfe4', foot: '#d9b4bc' },
        // Measured from the picture: its commonest colours, then its darkest and its lightest pixel. Not read over: see Aero.
        colours: [
          '#f9e5ea', '#eecad1', '#f8dee3', '#cda1aa', '#f4d4da', '#f5dce0', '#fdf9fa', '#dfb3bc', '#ebc3cb',
          '#d9adb5', '#e3b9c1', '#e6bfc6', '#f1d1d7', '#b48b94', '#faeff2', '#fcf8f9', '#fefafb', '#fdf7f9', '#9b7582', '#fffbfc',
        ],
        top: '#f5dfe4',
        foot: '#d9b4bc',
        readOver: false,
      },
      sheen: 'linear-gradient(180deg, #ffffff80 0px, #ffffff00 48px)',
      shadow: null,
      veil: 8,
      // Enough that the faintest line and the accent are read at 4.5:1 over any cover; see the tests.
      coverWash: 0.87,
      magnify: SAKURA_MAGNIFY,
      glassTint: TINT,
      frostedWash: 0.6,
      control: {
        sheen: 'linear-gradient(135deg, #f6c1d140 0%, #ffffff40 100%)',
        shadow: 'inset 0 1px 0 0 #ffffffcc',
        // Play the theme's own deep colour, with white on it.
        go: { fill: '#b02c57', ink: '#ffffff' },
        // The chosen one a pane of the theme's colour, ringed in white and lit softly along its top.
        markFill: 'linear-gradient(90deg, #f6c1d1cc 0%, #e98faecc 100%)',
        mark: 'inset 0 1px 0 0 #ffffffe6, inset 0 0 0 1px #ffffff73, inset 0 8px 8px -6px #ffffff80',
      },
    }
  ),
};
