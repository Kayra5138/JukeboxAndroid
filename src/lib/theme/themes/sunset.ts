import { withDepth, type Depth } from '../flatDepth.ts';
import type { Theme } from '../tokens.ts';

/**
 * Sunset: the last of the light, on a wall that is already dark.
 *
 * The neutrals are a plum that is nearly a brown, warm enough that the text
 * can be a cream instead of a white, and the accent is the orange of the sun
 * itself.
 *
 * An orange accent sits close to red, and red is what "something went wrong"
 * is written in. So the red here is moved round towards pink, away from the
 * accent: beside the orange it reads as a different colour and not as a
 * darker one.
 */
/** Its own depth (8 Dec, Kayra: each flat theme its own; see `withDepth`). A warm evening: orange and pink light low on the page, as the sun goes down. */
const DEPTH: Depth = {
  glows: [
    'radial-gradient(ellipse at 50% 105%, #ff8a5b22 0%, #ff8a5b00 55%)',
    'radial-gradient(ellipse at 85% 100%, #ff5b8a18 0%, #ff5b8a00 40%)',
  ],
  foot: '#24161b',
  lift: 'raised',
  shade: '#00000066',
  light: '10',
  edge: '#ff8a5b1f',
  mark: ['#ff8a5b38', '#ff5b8a0d'],
};

export const sunset: Theme = {
  id: 'sunset',
  nameKey: 'sunset',
  group: 'flatDark',
  base: 'dark',
  colours: withDepth({
    bg: '#1d1418',
    bar: '#22171c',
    surface: '#2a1c22',
    surfaceRaised: '#352329',
    border: '#3d2a31',
    borderStrong: '#5c4048',

    text: '#f6e9e4',
    textSecondary: '#cdb5b4',
    textMuted: '#bfa5a9',
    textFaint: '#b89da2',
    textDisabled: '#7a6166',

    primary: '#f6e9e4',
    onPrimary: '#1d1418',

    accent: '#ff8a5b',
    onAccent: '#1d1418',
    accentMuted: '#6e3a2a',
    accentSoft: '#3d2420',

    danger: '#ff8a9a',
    dangerSoft: '#3d1c26',
    success: '#8fcf9a',
    successSoft: '#223528',
    warning: '#f0c75e',

    scrim: '#0a0507cc',
    pressed: '#ffffff14',

    switchTrack: '#3d2a31',
    switchThumb: '#8a6f74',

    selected: '#352329',
    onSelected: '#f6e9e4',

    outline: '#00000000',
  }, DEPTH),
};
