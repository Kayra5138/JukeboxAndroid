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
  // Shinjuku in the rain, a friend's photograph, given to the app by its maker, who is not named; darkened. See THIRD_PARTY_NOTICES.md.
  rain: require('../../assets/backdrops/rain.jpg'),
  // "Neon jellyfish under a black light" by mdburnette, WordPress Photo Directory, CC0; its colours turned to Deep sea's. See THIRD_PARTY_NOTICES.md.
  abyss: require('../../assets/backdrops/abyss.jpg'),
  // "Panoramic view of the rainforest in Sarapiquí" by Juan Pablo Vega Murillo, WordPress Photo Directory, CC0; turned to night. See THIRD_PARTY_NOTICES.md.
  grove: require('../../assets/backdrops/grove.jpg'),
  // "Wave Ripples - Amber" by Jason Benjamin (perfecthue.com), used with his permission. See THIRD_PARTY_NOTICES.md.
  amber: require('../../assets/backdrops/amber.jpg'),
  // "Obsidienne 20" by Renhour48, Wikimedia Commons, CC0; its colours turned to Obsidian's. See THIRD_PARTY_NOTICES.md.
  obsidian: require('../../assets/backdrops/obsidian.jpg'),
  // "Cherry blossoms in bloom" by annezazu, WordPress Photo Directory, CC0; its colours turned to Sakura's. See THIRD_PARTY_NOTICES.md.
  sakura: require('../../assets/backdrops/sakura.jpg'),
  // "Sea Waves - Alt" by Jason Benjamin (perfecthue.com), used with his permission; its colours turned to Sea glass's. See THIRD_PARTY_NOTICES.md.
  seaglass: require('../../assets/backdrops/seaglass.jpg'),
  // "Data Waves" by Jason Benjamin (perfecthue.com), used with his permission; its colours turned to Citrus's. See THIRD_PARTY_NOTICES.md.
  citrus: require('../../assets/backdrops/citrus.jpg'),
};

/**
 * Rainy glass's page where the rain cannot run (`CAN_RAIN`, Android 12 and
 * before): its photograph with drops on it, one moment of the rain the
 * phone runs, drawn at the photograph's own size by
 * `.local/drawn/rain_still.py` (8 Dec, Kayra). Our own drawing of the
 * credited photograph, and so not a picture of its own under Credits.
 */
export const RAIN_STILL: ImageSourcePropType = require('../../assets/drawn/rain_still.jpg');
