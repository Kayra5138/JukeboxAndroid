import { withEffects, type Magnify } from '../effects.ts';
import type { Theme } from '../tokens.ts';
import { GLASS_MAGNIFY } from './glass.ts';

/**
 * Obsidian: black glass over graphite and liquid metal (5 Dec, Kayra chose it
 * from five drawn), with the faintest violet in it, the sheen obsidian has
 * (Kayra: "a touch colourless"; B of three tints).
 *
 * Smoked glass all but black, its lines and fills colourless chrome and
 * silver, and the colour only in two glints on the rim of a floating pane
 * (`Magnify.rim`), as obsidian catches its sheen in places and not all over
 * (7 Dec, Kayra: violet lines all round were too much; 8 Dec: inside the
 * panes, the same glints at the same places on each, they looked wrong). Nothing on
 * it is bright with a colour of its own: the covers are still the only colour
 * there is. Its lens is the
 * faintest of the glass themes', as a pane of polished stone would bend. Its
 * page is a photograph of obsidian shards, turned to the theme.
 */

/** glass-magnify, its own: The faintest bend of any glass: polished stone, not water. */
const OBSIDIAN_MAGNIFY: Magnify = {
  ...GLASS_MAGNIFY,
  lens: { strength: 0.2, across: 0.1, fish: 0, zoom: 0, blur: 6 },
  veil: '#0c0b0fb3',
  /*
    Only the glass's own light from the top, the same height on any pane.
    The two glints were inside every pane as well (7 Dec), at the same places
    on each, and drawn out with a tall one; they are on the rim alone now
    (8 Dec, Kayra: "the outer line is fine, inside it looks bad").
  */
  sheen: 'linear-gradient(180deg, #ffffff12 0px, #ffffff00 40px)',
  shadow: 'inset 0 1px 0 0 #ffffff47, inset 0 0 0 1px #ffffff1a',
  edge: '#ffffff66',
  // Obsidian's sheen, caught in two places on the outline and nowhere else: violet along the top between its left and its
  // middle, and opposite it along the foot a smaller one of red lilac (7–8 Dec, Kayra).
  rim: [
    'radial-gradient(ellipse at 30% 0%, #c39cffff 0px, #c39cff00 110px)',
    'radial-gradient(ellipse at 70% 100%, #ff86cce6 0px, #ff86cc00 60px)',
  ].join(', '),
  halo: { strength: 0.8, radius: 14 },
};

export const obsidian: Theme = {
  id: 'obsidian',
  nameKey: 'obsidian',
  group: 'glassDark',
  base: 'dark',
  colours: withEffects(
    {
      bg: '#17151c',
      bar: '#17151c99',
      surface: '#0d0c1099',
      surfaceRaised: '#ffffff14',
      border: '#ffffff1f',
      borderStrong: '#ffffff5c',
      text: '#f4f2f8',
      textSecondary: '#e2dcef',
      textMuted: '#cbc3da',
      textFaint: '#bebac8',
      textDisabled: '#6e6a78',
      primary: '#e9eaee',
      onPrimary: '#0c0a10',
      accent: '#e4e6ea',
      onAccent: '#0c0a10',
      accentMuted: '#e4e6ea52',
      accentSoft: '#e4e6ea1f',
      danger: '#ffb4b4',
      dangerSoft: '#ffb4b41a',
      success: '#b8f2c8',
      successSoft: '#b8f2c81a',
      warning: '#ffe08a',
      scrim: '#00000080',
      pressed: '#ffffff1a',
      switchTrack: '#ffffff26',
      switchThumb: '#e1e2e5',
      selected: '#e9eaee',
      onSelected: '#0c0a10',
      outline: '#ffffff66',
    },
    {
      /*
        "Obsidienne 20" by Renhour48 (Wikimedia Commons, CC0): a heap of
        obsidian shards, turned to the theme by `.local/drawn/
        obsidian_sheen.py` (6 Dec, Kayra's choice, K of many, its colour and its brightest places then taken down a little): black and
        graphite with a little violet over all, a deep full violet in a few
        places, the brightest glints lilac and magenta, a hard dark red here
        and there giving off light split as a prism splits it, and the wood
        the shards lay on laid in shadow. A thin veil at the foot, as Night
        glass has.
      */
      backdrop: ['linear-gradient(180deg, #00000000 0%, #00000000 60%, #0000001a 100%)'],
      picture: {
        name: 'obsidian',
        // Measured where the plain page's glows and ends are, as seen with the veil: see Aero.
        plain: { glows: ['#0c0b0f', '#402a47', '#0d0b10'], top: '#0e0c10', foot: '#0e0d11' },
        // Measured from the picture: its commonest colours, then its darkest and its lightest pixel. Not read over: see Aero.
        colours: [
          '#292131', '#050505', '#3c334a', '#030303', '#040404', '#18151e', '#1f1c26', '#0c0b0f', '#141017',
          '#070609', '#68406e', '#0a090c', '#120c13', '#08070a', '#402441', '#020202', '#070407', '#050303', '#010101', '#c05582',
        ],
        top: '#0e0c10',
        foot: '#0e0d11',
        readOver: false,
      },
      sheen: 'linear-gradient(180deg, #ffffff12 0px, #ffffff00 40px)',
      shadow: 'inset 0 1px 0 0 #ffffff24, inset 0 0 0 1px #ffffff12',
      veil: 8,
      // Enough that the faintest line is read at 4.5:1 over any cover; see the tests.
      coverWash: 0.78,
      magnify: OBSIDIAN_MAGNIFY,
      control: {
        sheen: 'linear-gradient(180deg, #ffffff14 0px, #ffffff00 20px)',
        shadow: 'inset 0 1px 0 0 #ffffff38, inset 0 0 0 1px #ffffff1a',
        // Play silver, the one bright thing.
        go: { fill: '#e9eaee', ink: '#0c0a10' },
        // The chosen one chrome, lit along its top.
        mark: 'inset 0 1px 0 0 #ffffffff, inset 0 0 0 1px #ffffffe6',
      },
    }
  ),
};
