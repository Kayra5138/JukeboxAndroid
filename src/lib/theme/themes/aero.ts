import { withEffects, type Magnify } from '../effects.ts';
import { GLASS_MAGNIFY } from './glass.ts';
import type { Theme } from '../tokens.ts';

/**
 * Aero: a clear sky over grass, and everything on it polished.
 *
 * The look of a desktop from the years when a button was a drop of water:
 * the page is a photograph of a sky over a field, with the sun off to one
 * side, and every surface is white glass with a band of gloss across its
 * top — a hard-edged one, as if something bright were reflected in it,
 * where the other glass themes have a soft glow. On a chip the band is half
 * of it and it is a bead; on a card it is a shine along the upper edge.
 *
 * It is the one glass theme with a colour of its own for the button that
 * matters, a blue, because a black button has never been polished. The ink
 * is a deep navy, and the accent that same blue taken down until it can be
 * read as text over the lawn as well as over the sky.
 */
/**
 * glass-magnify, bent harder: towards its rim and as a fisheye, so that the
 * orbs and ribbons under it are seen to swell through it (28 Nov, Kayra).
 * Within what the lens bears: the rim's and the sideways bend together
 * under one (see the tests).
 */
const AERO_MAGNIFY: Magnify = {
  ...GLASS_MAGNIFY,
  lens: { ...GLASS_MAGNIFY.lens, strength: 0.6, fish: 0.12 },
};

export const aero: Theme = {
  id: 'aero',
  nameKey: 'aero',
  group: 'glassLight',
  base: 'light',
  // Beads and capsules over a sky: the bars at the foot float too.
  floats: true,
  colours: withEffects(
    {
      // The top of the sky, as the wash leaves it: where the page meets the bar over a pushed screen.
      bg: '#92c0fc',
      bar: '#ffffff66',
      /*
        A card is white at two parts in five, filled rather than blurred: at
        six in a hundred the sky came through it all but whole, and a card
        that is not blurred, the Settings tab's, looked like an empty frame
        over the picture (1 Dec, Kayra). A blur behind every card is too dear
        to draw; a thicker fill costs nothing. Buttons on the page keep their
        own thin glass (`surfaceRaised`), and the bars theirs.
      */
      surface: '#ffffff66',
      surfaceRaised: '#ffffff1f',
      border: '#0b2a4a24',
      borderStrong: '#0b2a4a66',

      // Close together, and all deep: each is read at 4.5:1 on the palest grey of the picture as well as on its sky.
      text: '#0b2a4a',
      textSecondary: '#122d4a',
      textMuted: '#16304d',
      textFaint: '#18324f',
      textDisabled: '#62809c',

      primary: '#0f6fc8',
      onPrimary: '#ffffff',

      accent: '#042f60',
      onAccent: '#ffffff',
      accentMuted: '#042f6066',
      accentSoft: '#042f6024',

      danger: '#5e0d0a',
      dangerSoft: '#5e0d0a14',
      success: '#083a1b',
      successSoft: '#083a1b14',
      warning: '#422900',

      scrim: '#0b2a4a4d',
      pressed: '#0b2a4a1a',

      switchTrack: '#0b2a4a33',
      switchThumb: '#ffffff',

      /*
        The chosen one is a bead of Aero's blue with white on it, as the
        chosen button of its day was. A bead of clearer glass than its tray
        was white on white over a light picture, and which of a tray or of the
        tabs was open was not to be told, least of all on a pane along the
        top, whose marks have no edge (28 Nov, Kayra).
      */
      selected: '#0f6fc8',
      onSelected: '#ffffff',

      outline: '#ffffffcc',
    },
    {
      /*
        "Orb Waves" by Jason Benjamin (perfecthue.com), used with his
        permission (`assets/backdrops/aero.jpg`; see THIRD_PARTY_NOTICES.md
        and Settings › Credits): glass orbs and ribbons in aqua and green over
        white (28 Nov, Kayra), where a sky over a field was. Under a veil of
        white that follows how busy it is, measured down the upright screen:
        a tenth over the pale sky at the top, a third over the orbs and the
        ribbons across the middle, where navy writing met their dark rims,
        less again over the pale band below them, and more at the foot, where
        the bars stand over the last orb (28 Nov, Kayra); light all
        over, under the theme's navy ink, though not held to be read over
        every part of it (`readOver`).
      */
      backdrop: ['linear-gradient(180deg, #ffffff1a 0%, #ffffff1a 25%, #ffffff59 36%, #ffffff59 70%, #ffffff26 80%, #ffffff26 90%, #ffffff4d 100%)'],
      // Its bars are mostly over its own page: a thin wash over their blur, which a dark cover passing under dims.
      frostedWash: 0.45,
      // Its floating glass is glass-magnify, whose light fades down a bar where a card's ends sharp.
      magnify: AERO_MAGNIFY,
      picture: {
        name: 'aero',
        // Measured from the picture where the plain page's glows and ends are, as seen with its wash (`picture.plain`).
        plain: { glows: ['#e2efef', '#6adce4', '#b4e6f0'], top: '#bce5ed', foot: '#ade5eb' },
        // Measured from the picture: its commonest colours, then its darkest and its lightest pixel. Not read over: see above.
        colours: [
          '#81dfea', '#a3e0eb', '#ffffff', '#d3efef', '#d1ebea', '#26c4d3', '#97eae7', '#c1e0e9', '#b8ebf0',
          '#e6f0f0', '#27808e', '#77e8d9', '#bbe9eb', '#9ad4e1', '#31d3e2', '#42ded9', '#01082a', '#ffffff',
        ],
        top: '#b5e3ec',
        // Its aqua, #79cfdb measured, under the three tenths of white over it.
        foot: '#a1dde6',
        readOver: false,
      },
      sheen: 'linear-gradient(180deg, #ffffff8c 0px, #ffffff33 24px, #ffffff00 25px)',
      shadow: 'inset 0 1px 0 0 #ffffffff, inset 0 0 0 1px #ffffff59, inset 0 0 14px 0 #ffffff59, inset 0 -1px 0 0 #0b2a4a33',
      veil: 8,
      // Enough that the faintest line and the accent are read at 4.5:1 over any cover; see the tests.
      coverWash: 0.92,
      /*
        A button is a bead: the gloss across its upper half ends sharp at the
        middle, the light let through gathers again at its foot, and a dark
        line under the bright one along its top gives it a thickness.
      */
      control: {
        // The gloss thin enough that the sky is seen through the bead under it, the edge of it all that is bright (25 Nov, Kayra).
        sheen: 'linear-gradient(180deg, #ffffff8c 0%, #ffffff2e 48%, #ffffff0a 50%, #ffffff00 62%, #ffffff00 76%, #c8f3ff40 100%)',
        shadow: 'inset 0 1px 0 0 #ffffffff, inset 0 -1px 0 0 #0b2a4a59, inset 0 -6px 10px -6px #ffffff80',
      },
    }
  ),
};
