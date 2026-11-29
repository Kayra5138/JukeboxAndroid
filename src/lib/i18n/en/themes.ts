/**
 * What each theme is called in the picker, by the key its descriptor names.
 * A new theme adds its name here, in every language, and nothing else.
 *
 * The lines ending in `Group` are not themes but the shelves they are on in
 * Look & feel. `effectsNote` is the line under the glass shelves: why they
 * cost more than the rest. The two plain themes are both "Basic", one on the
 * light shelf and one on the dark (28 Nov, Kayra); `system` is the word for
 * following the phone, which is a switch under the shelves and not a theme.
 */
export const themes = {
  system: 'System',
  light: 'Basic',
  dark: 'Basic',

  pastel: 'Sweet pastel',
  sepia: 'Sepia',
  ice: 'Ice',
  mint: 'Mint',
  lavender: 'Lavender',
  peach: 'Peach',
  coverLight: 'Cover flat',

  black: 'Pure black',
  midnight: 'Midnight blue',
  forest: 'Forest',
  sunset: 'Sunset',
  dusk: 'Dark pastel',
  plum: 'Plum',

  contrast: 'High contrast',
  cover: 'Cover flat',
  material: 'System colours',
  custom: 'Custom',

  glass: 'Night glass',
  frost: 'Frosted glass',
  aero: 'Aero',
  aurora: 'Cover glass',
  auroraLight: 'Cover glass',
  sundown: 'Sundown',
  dorfic: 'DORFic',

  flatLightGroup: 'Flat light',
  flatDarkGroup: 'Flat dark',
  glassLightGroup: 'Glass light',
  glassDarkGroup: 'Glass dark',
  effectsNote: 'Live blur: more work than the flat themes.',
  specialGroup: 'Special',
};
