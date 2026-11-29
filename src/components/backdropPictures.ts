import type { ImageSourcePropType } from 'react-native';

import type { BackdropPicture } from '../lib/theme/effects';

/**
 * What each photograph a theme can name for its page is. Here, beside the
 * components, and not in the theme: a theme is read by the tests in Node,
 * where a picture cannot be required.
 */
export const BACKDROP_PICTURES: Record<BackdropPicture, ImageSourcePropType> = {
  // "Orb Waves" by Jason Benjamin (perfecthue.com), used with his permission. See THIRD_PARTY_NOTICES.md.
  aero: require('../../assets/backdrops/aero.jpg'),
  // A sunset over a field by Md Mahmudul hasan, WordPress Photo Directory, CC0; its colours as Kayra edited them. See THIRD_PARTY_NOTICES.md.
  sundown: require('../../assets/backdrops/sundown.jpg'),
  // "DORFic 4K" by Jason Benjamin (perfecthue.com), used with his permission. See THIRD_PARTY_NOTICES.md.
  dorfic: require('../../assets/backdrops/dorfic.jpg'),
  // "Cobalt Tech Waves" by Jason Benjamin (perfecthue.com), used with his permission. See THIRD_PARTY_NOTICES.md.
  frost: require('../../assets/backdrops/frost.jpg'),
  // "Deep Blue Mist" by Jason Benjamin (perfecthue.com), used with his permission. See THIRD_PARTY_NOTICES.md.
  night: require('../../assets/backdrops/night.jpg'),
};
