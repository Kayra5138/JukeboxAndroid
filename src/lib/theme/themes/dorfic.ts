import { withEffects } from '../effects.ts';
import type { Theme } from '../tokens.ts';
import { GLASS_MAGNIFY } from './glass.ts';

/**
 * DORFic: daylight, orange, red, futurism, graphic.
 *
 * The look of a games console's dashboard and an office suite of the late
 * 2000s, and of a white concrete station in hard sun: white and steel grey,
 * cut at angles, and one orange that marks the way through. The page is a
 * cool white with a grey plane across it at a slant, and a wedge of orange
 * at its foot with two lines running beside its edge. Every card is visor
 * glass, frosted white in a steel-grey frame, with a bar of orange across
 * its top; every button is a polished bead, and the chosen one and the
 * button that matters are orange.
 *
 * Orange is a fill here and never ink. Written on white it cannot be read,
 * so the accent is a burnt orange taken down to a brown, deep enough to be
 * read over the wedge; what is orange is what is chosen, what starts the
 * music, and the bars along the tops of the cards.
 *
 * Over "DORFic 4K" by Jason Benjamin, used with his permission (28 Nov).
 */
export const dorfic: Theme = {
  id: 'dorfic',
  nameKey: 'dorfic',
  group: 'glassLight',
  base: 'light',
  colours: withEffects(
    {
      bg: '#f4f5f7',
      bar: '#ffffffb3',
      surface: '#ffffffa6',
      surfaceRaised: '#ffffffcc',
      border: '#14171f1f',
      borderStrong: '#14171f59',

      text: '#14171f',
      textSecondary: '#262a33',
      textMuted: '#32363f',
      textFaint: '#363a43',
      textDisabled: '#8a8f99',

      // The button that matters is orange, with the ink on it.
      primary: '#ff6a00',
      onPrimary: '#14171f',

      accent: '#5e2200',
      onAccent: '#ffffff',
      accentMuted: '#ff6a0080',
      accentSoft: '#ff6a0026',

      danger: '#6a0a04',
      dangerSoft: '#6a0a0414',
      success: '#073d1b',
      successSoft: '#073d1b14',
      warning: '#4a3000',

      scrim: '#14171f4d',
      pressed: '#14171f14',

      switchTrack: '#14171f2e',
      switchThumb: '#ffffff',

      // The way through: the chosen one of a tray, the open tab.
      selected: '#ff6a00',
      onSelected: '#14171f',

      // A frame of matte steel.
      outline: '#c0c4cc',
    },
    {
      /*
        "DORFic 4K" by Jason Benjamin (perfecthue.com), used with his
        permission (`assets/backdrops/dorfic.jpg`; see THIRD_PARTY_NOTICES.md
        and Settings › Credits): waves of light and a field of hexagons in
        orange and gold (28 Nov, Kayra). Shown as it is, with a tenth of white
        over its foot, where the bars stand: a page with a picture has a
        backdrop drawn over it, and is measured over what that makes of it.
      */
      backdrop: ['linear-gradient(180deg, #ffffff00 0%, #ffffff00 60%, #ffffff1a 100%)'],
      picture: {
        name: 'dorfic',
        // Measured where the plain page's glows and ends are, as seen, at its upright cut below: see Aero.
        plain: { glows: ['#e37400', '#e87602', '#f6ac16'], top: '#e47600', foot: '#faca40' },
        // Measured from the picture: its commonest colours, then its darkest and its lightest pixel. Not read over: see Aero.
        colours: [
          '#fcc900', '#fab500', '#ed8000', '#e37300', '#e56c00', '#f7a403', '#fce38c', '#fedd29', '#e67900',
          '#f18901', '#f49702', '#eb7a00', '#e97400', '#da5400', '#fbca2d', '#f9b613', '#a21d00', '#fff7e2',
        ],
        top: '#e87c00',
        // Its gold, #f7b421 measured, under the tenth of white over it.
        foot: '#f8bc37',
        readOver: false,
        // Cut near its left edge upright, the blocks of hexagons at the top of the screen (2 Dec, Kayra).
        upright: 0.12,
      },
      // Its floating glass is glass-magnify, as Aero's is.
      magnify: GLASS_MAGNIFY,
      // A bar of orange across the top of every card, ended sharp, and a line of steel along its foot.
      sheen: 'linear-gradient(180deg, #ff6600 0px, #ff6600 3px, #ff660000 3px)',
      shadow: 'inset 0 -1px 0 0 #14171f1f',
      veil: 8,
      // Enough that the faintest line and the accent are read at 4.5:1 over any cover; see the tests.
      coverWash: 0.9,
      /*
        A button is a polished bead: a gloss over its upper half that ends
        sharp at the middle, light gathered again at its foot, a white line
        along its top and a dark one along its foot. On the chosen one it is
        a bead of orange.
      */
      control: {
        sheen: 'linear-gradient(180deg, #ffffffe6 0%, #ffffff66 48%, #ffffff00 50%, #ffffff00 80%, #ffffff4d 100%)',
        shadow: 'inset 0 1px 0 0 #ffffffff, inset 0 -1px 0 0 #14171f40',
        go: { fill: '#f25c00', ink: '#ffffff' },
      },
    }
  ),
};
