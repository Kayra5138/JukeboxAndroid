import { withEffects, type Magnify } from '../effects.ts';
import type { Palette, Theme } from '../tokens.ts';

/**
 * Panes of white glass over a sky after dark: what Night glass was until 29
 * Nov, and what Cover glass is still made from.
 *
 * Every card is white at a few parts in a hundred, so it is the page seen
 * through something, lighter the nearer it is. That is the app's one rule
 * about depth — nearer is lighter — kept by stacking rather than by choosing
 * shades. A theme that is the same glass over a different sky takes `GLASS`
 * and changes what is behind it.
 */
export const GLASS: Palette = {
  bg: '#0c1022',
  bar: '#ffffff0f',
  surface: '#ffffff14',
  surfaceRaised: '#ffffff1f',
  border: '#ffffff1f',
  borderStrong: '#ffffff52',

  text: '#f2f4fb',
  textSecondary: '#e0e3f0',
  textMuted: '#cfd3e4',
  textFaint: '#c4c9dd',
  textDisabled: '#7d86a4',

  primary: '#f2f4fb',
  onPrimary: '#0c1022',

  accent: '#c6e1ff',
  onAccent: '#0c1022',
  accentMuted: '#c6e1ff52',
  accentSoft: '#c6e1ff21',

  danger: '#ffc4c4',
  dangerSoft: '#ffc4c41a',
  success: '#b0efc4',
  successSoft: '#b0efc41a',
  warning: '#f5da98',

  scrim: '#060a1855',
  pressed: '#ffffff1f',

  switchTrack: '#ffffff26',
  switchThumb: '#e0e3f0',

  selected: '#ffffff29',
  onSelected: '#f2f4fb',

  // The rim: where a pane catches the light.
  outline: '#ffffff2e',
};

/** What glass does whatever is behind it: a little light along the top, and a soft standing-off. */
/**
 * glass-magnify (see `Effects.magnify`): the glass of the bar of what is
 * playing when it floats, found on the phone with Kayra step by step and
 * named by him (26 Nov). It bends what is under it, magnified towards its
 * rim and its ends and a little as through a fisheye, hardly blurred, under
 * a light veil; its light fades down its top and gathers round its rim; and
 * writing on it glows faintly in the page's colour. Shared by every theme of
 * glass that wants it, and kept whole here.
 */
export const GLASS_MAGNIFY: Magnify = {
  lens: { strength: 0.45, across: 0.2, fish: 0.06, zoom: 0, blur: 6 },
  veil: '#ffffff59',
  sheen: 'linear-gradient(180deg, #ffffff73 0%, #ffffff26 40%, #ffffff00 70%)',
  shadow: 'inset 0 1px 0 0 #ffffffff, inset 0 0 0 1px #ffffff59, inset 0 0 14px 0 #ffffff59, inset 0 -1px 0 0 #0b2a4a33',
  edge: '#ffffffcc',
  halo: { strength: 0.7, radius: 14 },
};

export const GLASS_FINISH = {
  magnify: GLASS_MAGNIFY,
  sheen: 'linear-gradient(180deg, #ffffff1a 0px, #ffffff00 56px)',
  shadow: null,
  veil: 8,
  // Enough that the faintest line is read at 4.5:1 over any cover; see the tests.
  coverWash: 0.72,
} as const;

/**
 * Night glass: smoked glass at midnight (29 Nov, Kayra).
 *
 * Plain and dark, the glass doing the work. Every pane is smoke the colour
 * of the night sky, near two thirds of the way to black, so that what is
 * behind it is a shape in the dark and not a colour; its rim is a thread of
 * ice, faint, with almost no light inside it. The ink is a cool white, and
 * the accent an ice blue. The chosen one of a few is not filled with a light
 * colour, which stood out on so dark a page, but a pane of deeper glass
 * going from navy to violet across it, ringed in ice and with a line of
 * lilac along its foot.
 *
 * The page is a picture of the night: near black, and low across it waves
 * of mist going from violet to blue.
 */
const NIGHT: Palette = {
  bg: '#060914',
  bar: '#0508169e',
  surface: '#050816a0',
  surfaceRaised: '#1a2347a6',
  border: '#b8c8ff1f',
  borderStrong: '#b8c8ff5c',

  text: '#eef2ff',
  textSecondary: '#dde3f7',
  textMuted: '#c3cbe6',
  textFaint: '#b4bcda',
  textDisabled: '#6f7896',

  primary: '#b9d3ff',
  onPrimary: '#0a1130',

  accent: '#b9d3ff',
  onAccent: '#0a1130',
  accentMuted: '#b9d3ff55',
  accentSoft: '#b9d3ff1f',

  danger: '#ffc4cf',
  dangerSoft: '#ffc4cf1a',
  success: '#b0efc4',
  successSoft: '#b0efc41a',
  warning: '#f5da98',

  scrim: '#02040e80',
  pressed: '#b9c8ff1f',

  switchTrack: '#ffffff26',
  switchThumb: '#dde3f7',

  // Deeper glass, navy going to violet across it (`control.markFill`), and lit round in ice.
  selected: '#1f2c5ccc',
  onSelected: '#e6e2ff',

  // A thread of ice, faint.
  outline: '#b8c8ff24',
};

/**
 * glass-magnify in smoke: bending what is under it as the glass-magnify of
 * the light themes does, magnified towards its rim and its ends (29 Nov,
 * Kayra: "the glass has to bend"), a little more out of focus, under a veil
 * of the night's own colour, its rim faint.
 */
const NIGHT_MAGNIFY: Magnify = {
  lens: { strength: 0.45, across: 0.2, fish: 0.06, zoom: 0, blur: 9 },
  veil: '#050816a6',
  sheen: 'linear-gradient(180deg, #ffffff12 0%, #ffffff00 50%)',
  shadow: 'inset 0 0 0 1px #b9c8ff1f',
  edge: '#b9c8ff40',
  halo: { strength: 0.6, radius: 12 },
};

export const glass: Theme = {
  id: 'glass',
  nameKey: 'glass',
  group: 'glassDark',
  base: 'dark',
  colours: withEffects(
    { ...NIGHT },
    {
      /*
        Its picture, "Deep Blue Mist" by Jason Benjamin (see the notices
        and Settings › Credits): a night near black at the top, and low
        across it waves of mist going from violet to blue (29 Nov, Kayra).
        Shown as it is, with a tenth of black over its foot, where the bars
        stand.
      */
      backdrop: ['linear-gradient(180deg, #00000000 0%, #00000000 60%, #0000001a 100%)'],
      picture: {
        name: 'night',
        // Measured where the plain page's glows and ends are, as seen: see Aero.
        plain: { glows: ['#0d0016', '#110123', '#251877'], top: '#0e0019', foot: '#300365' },
        // Measured from the picture: its commonest colours, then its darkest and its lightest pixel. Not read over: see Aero.
        colours: [
          '#0a000f', '#08000c', '#0f0019', '#13092b', '#1c1353', '#0c0015', '#190025', '#1c3683', '#0b0011',
          '#0f031a', '#200947', '#160226', '#0f0017', '#250244', '#0b0110', '#0e001a', '#060008', '#147dbf',
        ],
        top: '#0f0019',
        // Its violet, #390175 measured, under the tenth of black over it.
        foot: '#330169',
        readOver: false,
      },
      magnify: NIGHT_MAGNIFY,
      // Hardly any light across a pane: smoke catches little, and its rim says where it is.
      sheen: 'linear-gradient(180deg, #b9c8ff0f 0px, #b9c8ff00 40px)',
      shadow: null,
      veil: 8,
      // Enough that the faintest line is read at 4.5:1 over any cover; see the tests.
      coverWash: 0.74,
      control: {
        sheen: 'linear-gradient(180deg, #ffffff0a 0%, #ffffff00 50%)',
        shadow: 'inset 0 0 0 1px #b9c8ff1a',
        // The chosen one: ringed in ice, a line of lilac along its foot.
        mark: 'inset 0 0 0 1px #b9c8ff88, inset 0 -2px 0 0 #c9b8ff',
        markFill: 'linear-gradient(90deg, #1f2c5ccc 0%, #2c2160cc 100%)',
      },
    }
  ),
};
