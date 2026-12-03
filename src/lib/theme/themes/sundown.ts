import { withEffects, type Magnify } from '../effects.ts';
import type { Theme } from '../tokens.ts';
import { GLASS_MAGNIFY } from './glass.ts';

/**
 * Sundown glass: dark smoked glass with neon edges, over the moment the sun
 * goes down (27 Nov, Kayra chose it from three drawn: "neon").
 *
 * Everything that floats is glass-magnify made dark: the same lens, but under
 * a veil of smoke rather than of white, edged in a magenta that is lit, with
 * that light gathering inside its foot. The chosen one of a few is not filled
 * but lit, a line of neon along its foot and a glow round it. The ink is a
 * warm white and the accent a pink light enough to be read over the sun;
 * what went wrong is a peach, so that it is never taken for the accent.
 *
 * Over Kayra's own photograph of a sunset over a field (28 Nov).
 */
const NEON = '#ff2f8c';

/** glass-magnify, smoked: the lens as everywhere, the veil, rim and light its own. */
const SMOKE_MAGNIFY: Magnify = {
  ...GLASS_MAGNIFY,
  veil: '#050306a6',
  sheen: 'linear-gradient(180deg, #ffffff0d 0%, #ffffff00 50%)',
  shadow: `inset 0 0 0 1px ${NEON}26, inset 0 -10px 18px -8px ${NEON}40, inset 0 8px 14px -10px ${NEON}1f`,
  edge: `${NEON}cc`,
  halo: { strength: 0.8, radius: 14 },
};

export const sundown: Theme = {
  id: 'sundown',
  nameKey: 'sundown',
  group: 'glassDark',
  base: 'dark',
  colours: withEffects(
    {
      bg: '#050306',
      bar: '#05030699',
      // Smoke, darker than what is behind it, and edged in neon: what says where a card ends is its edge.
      surface: '#0a050a99',
      surfaceRaised: '#ffffff14',
      border: '#ffffff1f',
      borderStrong: '#ffffff5c',

      text: '#fdf2f6',
      textSecondary: '#f3e2e9',
      textMuted: '#e6cfd8',
      textFaint: '#dcc2cd',
      textDisabled: '#8a6f7c',

      primary: '#ff4f9e',
      onPrimary: '#050306',

      accent: '#ffb3d6',
      onAccent: '#050306',
      accentMuted: '#ffb3d652',
      accentSoft: '#ffb3d61f',

      danger: '#ffc2ad',
      dangerSoft: '#ffc2ad1a',
      success: '#b8f2c8',
      successSoft: '#b8f2c81a',
      warning: '#ffe08a',

      scrim: '#00000080',
      pressed: '#ff2f8c26',

      switchTrack: '#ffffff26',
      switchThumb: '#f3e2e9',

      // The chosen one barely filled: it is its neon that marks it (see `control.mark`).
      selected: '#ff2f8c1a',
      onSelected: '#fdf2f6',

      outline: '#ff2f8c66',
    },
    {
      /*
        A photograph of a sunset over a field (`assets/backdrops/sundown.jpg`,
        CC0, by Md Mahmudul hasan from the WordPress Photo Directory; see
        THIRD_PARTY_NOTICES.md), its colours as Kayra edited them (28 Nov).
        Under a veil of black that follows its light: thin over
        the dark clouds at the top and the field at the foot, and thick over
        the band of the sunset along the horizon, where writing on the page
        was lost in the glow (28 Nov, Kayra chose it from three drawn). The
        picture is fixed to the screen, so the veil stays over the band as
        the page scrolls; sideways the band is at the same height.
      */
      backdrop: ['linear-gradient(180deg, #00000026 0%, #0000004d 45%, #00000099 62%, #00000099 78%, #0000004d 90%, #00000026 100%)'],
      picture: {
        name: 'sundown',
        // Measured where the plain page's glows and ends are, as seen: see Aero.
        plain: { glows: ['#4d1b45', '#793048', '#100505'], top: '#401b46', foot: '#0a0405' },
        // Measured from the picture: its commonest colours, then its darkest and its lightest pixel. Not read over: see Aero.
        colours: [
          '#902951', '#d5578c', '#2c0709', '#120707', '#5b2355', '#d0416f', '#4c1c44', '#0e0406', '#080404',
          '#a63c5d', '#050204', '#e683a4', '#80284d', '#721e46', '#a62c55', '#351327', '#000000', '#ffffff',
        ],
        top: '#481e50',
        // Its field at dusk, all but black.
        foot: '#0a0404',
        readOver: false,
      },
      // Hardly any light across a card: smoke catches little; its edge and the glow at its foot say where it is.
      sheen: 'linear-gradient(180deg, #ffffff0d 0px, #ffffff00 40px)',
      shadow: `inset 0 0 0 1px ${NEON}1f, inset 0 -10px 18px -10px ${NEON}33`,
      veil: 8,
      // Enough that the faintest line is read at 4.5:1 over any cover; see the tests.
      coverWash: 0.78,
      // Its floating glass is glass-magnify in smoke.
      magnify: SMOKE_MAGNIFY,
      control: {
        // A bead of smoke: a faint light over its top half and the neon gathering at its foot.
        sheen: 'linear-gradient(180deg, #ffffff0d 0%, #ffffff00 50%)',
        shadow: `inset 0 0 0 1px ${NEON}26, inset 0 -8px 12px -6px ${NEON}40`,
        // Play is glass like the rest, its sign lit; where it cannot be glass, a magenta of its own.
        go: { fill: '#8a2460', ink: '#ff9cc6' },
        // The chosen one lit: a line of neon along its foot and a glow inside it.
        mark: `inset 0 -2px 0 0 #ff4f9e, inset 0 0 14px 0 ${NEON}66`,
      },
    }
  ),
};
