import { withEffects, type Magnify } from '../effects.ts';
import type { Theme } from '../tokens.ts';
import { GLASS_MAGNIFY } from './glass.ts';

/**
 * Amber: a glass of whisky by candlelight, warm smoke and honey-gold
 * (5 Dec, Kayra chose it from five drawn).
 *
 * Smoked glass tinted amber, its rim a warm thread, the accent and the chosen
 * one a honey gold. Not Sundown's red and magenta: the gold of a late night's
 * lamp. Its page is a wave of honey glass on black, by PerfectHue.
 */

/** glass-magnify, its own: The lens as everywhere: a glass of whisky bends as any glass does. */
const AMBER_MAGNIFY: Magnify = {
  ...GLASS_MAGNIFY,
  lens: { ...GLASS_MAGNIFY.lens },
  veil: '#120a05a6',
  sheen: 'linear-gradient(180deg, #ffffff12 0%, #ffffff00 50%)',
  shadow: 'inset 0 1px 0 0 #ffdca047, inset 0 0 0 1px #ffc8781f, inset 0 -10px 18px -8px #ffb44a26',
  edge: '#ffc87866',
  halo: { strength: 0.8, radius: 14 },
};

export const amber: Theme = {
  id: 'amber',
  nameKey: 'amber',
  group: 'glassDark',
  base: 'dark',
  colours: withEffects(
    {
      bg: '#1a0e06',
      bar: '#1a0e0699',
      surface: '#2a180a73',
      surfaceRaised: '#ffd59a14',
      border: '#ffc87833',
      borderStrong: '#ffc8785c',
      text: '#fbf1e4',
      textSecondary: '#f1e2cf',
      textMuted: '#e2cdb3',
      textFaint: '#d3bc9f',
      textDisabled: '#86705a',
      primary: '#ffc46b',
      onPrimary: '#2a1606',
      accent: '#ffd08a',
      onAccent: '#2a1606',
      accentMuted: '#ffd08a52',
      accentSoft: '#ffd08a1f',
      danger: '#ffb4a0',
      dangerSoft: '#ffb4a01a',
      success: '#c8f0a8',
      successSoft: '#c8f0a81a',
      warning: '#fff0a0',
      scrim: '#00000080',
      pressed: '#ffc46b26',
      switchTrack: '#ffffff26',
      switchThumb: '#f1e2cf',
      selected: '#ffc46b',
      onSelected: '#2a1606',
      outline: '#ffc46b66',
    },
    {
      /*
        "Wave Ripples - Amber" by Jason Benjamin (PerfectHue), used with his
        permission (6 Dec, Kayra's choice): a wave of honey glass over rings
        of light, on black. Black at the top, where the bar is; a veil over the
        middle, where the wave is brightest.
      */
      backdrop: ['linear-gradient(180deg, #00000000 0%, #00000000 20%, #00000059 45%, #00000059 80%, #00000033 100%)'],
      picture: {
        name: 'amber',
        // Measured where the plain page's glows and ends are, as seen with the veil: see Aero.
        plain: { glows: ['#000000', '#030101', '#140a01'], top: '#000000', foot: '#200e01' },
        // Measured from the picture: its commonest colours, then its darkest and its lightest pixel. Not read over: see Aero.
        colours: [
          '#000000', '#000101', '#040102', '#080302', '#020001', '#ab4c02', '#e18504', '#d67502', '#441503',
          '#280e06', '#200602', '#632302', '#ba5b03', '#f2a203', '#c76a05', '#924206', '#7d3103', '#000001', '#000000', '#fed404',
        ],
        top: '#000000',
        foot: '#200e01',
        readOver: false,
      },
      sheen: 'linear-gradient(180deg, #ffe6c012 0px, #ffe6c000 40px)',
      shadow: 'inset 0 1px 0 0 #ffdca02e, inset 0 0 0 1px #ffc87814',
      veil: 8,
      // Enough that the faintest line is read at 4.5:1 over any cover; see the tests.
      coverWash: 0.78,
      magnify: AMBER_MAGNIFY,
      control: {
        sheen: 'linear-gradient(180deg, #ffe6c014 0%, #ffe6c000 50%)',
        shadow: 'inset 0 1px 0 0 #ffdca038, inset 0 0 0 1px #ffc8781f',
        // Play the honey gold.
        go: { fill: '#ffc46b', ink: '#2a1606' },
        // The chosen one honey, lit along its top.
        mark: 'inset 0 1px 0 0 #ffffff99, inset 0 0 0 1px #ffe6b4cc',
      },
    }
  ),
};
