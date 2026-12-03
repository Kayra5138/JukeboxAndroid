import { withEffects, type Magnify } from '../effects.ts';
import { GLASS_MAGNIFY } from './glass.ts';
import type { Theme } from '../tokens.ts';

/*
  The three colours of its page, which are the theme's colours throughout
  (29 Nov, Kayra): an ice blue, a pink-lilac and a cold white.
*/
const ICE = '#b3d0ff';
const LILAC = '#f0c4e6';
/** The two together, which its glass is tinted with: white glass on a pale page was white (29 Nov, Kayra). */
const LAVENDER = '#e0e0f8';

/**
 * Its glass as acrylic: what is under it hardly bent at all and well out of
 * focus, under a veil tinted with the ice blue, with a fine grain over it
 * (`Effects.grain`) — not the fisheye of the other glass (29 Nov, Kayra).
 * Its veil is the lavender, and over it the blue goes to the lilac across
 * the pane.
 */
const FROST_MAGNIFY: Magnify = {
  ...GLASS_MAGNIFY,
  lens: { strength: 0.12, across: 0, fish: 0, zoom: 0, blur: 16 },
  // A little thinner than it was, so that more of the picture comes through (29 Nov, Kayra).
  veil: `${LAVENDER}8c`,
  sheen: `linear-gradient(90deg, ${ICE}59 0%, ${LILAC}59 100%)`,
};

/**
 * Frosted glass: acrylic, frosted by day (29 Nov, Kayra).
 *
 * A pale page, ice blue going to pink-lilac, and glass that is those colours
 * as acrylic is: well out of focus, tinted with the lavender between them
 * and going from the one to the other across a floating pane, a fine grain
 * over it, and hardly any bending. The ice blue is the
 * accent, made deep enough to be read; what is chosen is a pane of the blue
 * going to the lilac, lit along its top; and a button's glass carries a
 * little of both. The rim is white, which on a
 * light page is the edge of a pane seen from the lit side.
 *
 * The ink is a navy and not a black, so that it belongs to the page it is
 * seen against, and every level of it meant to be read clears 4.5:1 over
 * the deepest part of either glow.
 */
export const frost: Theme = {
  id: 'frost',
  nameKey: 'frost',
  group: 'glassLight',
  base: 'light',
  colours: withEffects(
    {
      bg: '#e9eef7',
      // Tinted with the lavender, and the lilac a step nearer, as acrylic is tinted.
      bar: `${LAVENDER}66`,
      surface: '#dcdcf573',
      surfaceRaised: '#e6ddf48c',
      border: '#1b254a1f',
      borderStrong: '#1b254a59',

      text: '#161a2b',
      textSecondary: '#363c54',
      textMuted: '#444b64',
      textFaint: '#4d546d',
      textDisabled: '#8089a6',

      primary: '#161a2b',
      onPrimary: '#ffffff',

      accent: '#1f4fbd',
      onAccent: '#ffffff',
      accentMuted: '#1f4fbd66',
      accentSoft: '#1f4fbd1f',

      danger: '#8f1d17',
      dangerSoft: '#8f1d171f',
      success: '#165c30',
      successSoft: '#165c301f',
      warning: '#6e4706',

      scrim: '#1b254a4d',
      pressed: '#1b254a14',

      switchTrack: '#1b254a2e',
      switchThumb: '#ffffff',

      // What is chosen, between the blue and the lilac, under the two of them across it (`control.markFill`).
      selected: '#d6cdf2cc',
      onSelected: '#161a2b',

      outline: '#ffffffb3',
    },
    {
      /*
        "Cobalt Tech Waves" by Jason Benjamin (perfecthue.com), used with his
        permission (`assets/backdrops/frost.jpg`; see THIRD_PARTY_NOTICES.md
        and Settings › Credits): panes and waves of glass going from the
        lilac to the ice blue that are this theme's colours (29 Nov, Kayra).
        Shown as it is, with a tenth of white over its foot, where the bars
        stand.
      */
      backdrop: ['linear-gradient(180deg, #ffffff00 0%, #ffffff00 60%, #ffffff1a 100%)'],
      picture: {
        name: 'frost',
        // Measured where the plain page's glows and ends are, as seen: see Aero.
        plain: { glows: ['#b5a3f2', '#abcef1', '#aecdf2'], top: '#a7aff2', foot: '#a6ccf2' },
        // Measured from the picture: its commonest colours, then its darkest and its lightest pixel. Not read over: see Aero.
        colours: [
          '#91beed', '#a6cdf3', '#cedeef', '#dfe0f1', '#ce9fec', '#cbbcf2', '#c8d3eb', '#b6d7f3', '#9ec9f3',
          '#84baf2', '#d498f0', '#d1a9f0', '#b3cff0', '#a5aaf1', '#a2bef1', '#d6d3f0', '#8979e8', '#edeeee',
        ],
        top: '#a6aef2',
        // Its blue, #a0c9f1 measured, under the tenth of white over it.
        foot: '#aacef2',
        readOver: false,
      },
      sheen: 'linear-gradient(180deg, #ffffff80 0px, #ffffff00 48px)',
      shadow: null,
      veil: 8,
      // Enough that the faintest line and the accent are read at 4.5:1 over any cover; see the tests.
      coverWash: 0.87,
      magnify: FROST_MAGNIFY,
      glassTint: LAVENDER,
      // Its bars a little clearer than worked out (0.71), mostly over its own picture and its glass.
      frostedWash: 0.6,
      // A fine grain, hardly seen until looked for: acrylic, not sandpaper. A third of what it was over its picture (29 Nov, Kayra).
      grain: 0.12,
      // A button's glass, a little of the blue and the lilac across it, and its rim lit along the top.
      control: {
        sheen: `linear-gradient(135deg, ${ICE}40 0%, ${LILAC}40 100%)`,
        shadow: 'inset 0 1px 0 0 #ffffffcc',
        // The chosen one a pane of glass from the blue to the lilac, ringed in white and lit softly along its top.
        markFill: `linear-gradient(90deg, ${ICE}cc 0%, ${LILAC}cc 100%)`,
        mark: 'inset 0 1px 0 0 #ffffffe6, inset 0 0 0 1px #ffffff73, inset 0 8px 8px -6px #ffffff80',
      },
    }
  ),
};
