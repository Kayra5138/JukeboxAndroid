/*
  What the app carries that others made: the photographs behind the themes,
  the recap's typeface, and whatever comes after them from outside (28 Nov,
  Kayra). Each with who
  made it and where it is from, as Settings › Credits shows it, and the
  licence it is under. THIRD_PARTY_NOTICES.md says the same for whoever reads
  the source.

  Nothing here knows about React, so it can be tested.
*/

/** What each is used for, named for its line in `settings.credits.uses`. */
export type CreditUse = 'aero' | 'sundown' | 'dorfic' | 'frost' | 'night' | 'recapType';

/** The credits of the themes' photographs, one for each picture in `assets/backdrops`. */
export const BACKDROP_USES: readonly CreditUse[] = ['aero', 'sundown', 'dorfic', 'frost', 'night'];

export type Credit = {
  use: CreditUse;
  /** The work's own name, where it has one; not translated. */
  work: string | null;
  /** Who made it, where that is known. */
  by: string | null;
  /** Where it was found. */
  from: string;
  /** Its page there. */
  url: string;
  /** CC0, free to anybody; the SIL Open Font License, a typeface's; or used with its maker's permission, given to Kayra. */
  licence: 'CC0' | 'OFL' | 'permission';
  /** Changed here from how it was found: cropped, its colours edited. */
  changed: boolean;
};

export const CREDITS: readonly Credit[] = [
  {
    use: 'aero',
    work: 'Orb Waves',
    by: 'Jason Benjamin',
    from: 'PerfectHue',
    url: 'https://perfecthue.com/wallpapers/orb-waves',
    // Asked for and given to Kayra by its maker, as DORFic's was (28 Nov 2026).
    licence: 'permission',
    changed: false,
  },
  {
    use: 'sundown',
    // Untitled where it is found: a sunset over a field, published there on 9 June 2026.
    work: null,
    by: 'Md Mahmudul hasan',
    from: 'WordPress Photo Directory',
    url: 'https://wordpress.org/photos/photo/7716a27f58/',
    licence: 'CC0',
    changed: true,
  },
  {
    use: 'dorfic',
    work: 'DORFic 4K',
    by: 'Jason Benjamin',
    from: 'PerfectHue',
    url: 'https://perfecthue.com/wallpapers/dorfic-4k',
    // Asked for and given to Kayra by its maker (28 Nov 2026).
    licence: 'permission',
    changed: false,
  },
  {
    use: 'frost',
    work: 'Cobalt Tech Waves',
    by: 'Jason Benjamin',
    from: 'PerfectHue',
    url: 'https://perfecthue.com/wallpapers/cobalt-tech-waves',
    // By the same maker's permission as DORFic's and Aero's (29 Nov 2026).
    licence: 'permission',
    changed: false,
  },
  {
    use: 'night',
    work: 'Deep Blue Mist',
    by: 'Jason Benjamin',
    from: 'PerfectHue',
    url: 'https://perfecthue.com/wallpapers/deep-blue-mist',
    // By the same maker's permission as DORFic's and Aero's (29 Nov 2026).
    licence: 'permission',
    changed: false,
  },
  {
    use: 'recapType',
    work: 'Fira Sans Condensed Heavy',
    by: 'Carrois Apostrophe for Mozilla',
    from: 'Fira',
    url: 'https://github.com/mozilla/Fira',
    licence: 'OFL',
    // Cut down to the scripts the app writes in (2 Dec 2026).
    changed: true,
  },
];

/** Where each licence is set out: a permission is a word between two people, set out nowhere. */
export const LICENCE_URLS: Record<Credit['licence'], string | null> = {
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
  OFL: 'https://openfontlicense.org/open-font-license-official-text/',
  permission: null,
};
