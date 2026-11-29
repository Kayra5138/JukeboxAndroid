import { useEffect, useState, type ReactNode } from 'react';
import { PixelRatio } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import JukeboxAudio from '../../modules/jukebox-audio/index.ts';
import { useLandscape } from '../lib/ui/layout';

/** How long after a turn of the phone the cutout is read again: the phone tells the new one a moment after the new size. */
const READ_AGAIN_MS = 250;

/** How far the camera's cutout reaches in from the left and the right, in points. */
function cutoutNow(): { left: number; right: number } {
  const [left = 0, right = 0] = JukeboxAudio.cutoutSides?.() ?? [0, 0];
  return { left: PixelRatio.roundToNearestPixel(left / PixelRatio.get()), right: PixelRatio.roundToNearestPixel(right / PixelRatio.get()) };
}

/**
 * Sideways, the room the phone keeps at its sides with the camera's cutout
 * taken out of it, for everything inside: the app is laid out the same
 * whichever way the phone is turned, the tabs down the left and what is
 * playing down the right running over the camera either way, rather than
 * one of them standing clear of it and leaving a gap where it is (28 Nov,
 * Kayra). Only the cutout: room kept for the phone's own buttons stays.
 * Upright, as the phone says.
 *
 * Read as the window is laid out, and again a moment after: at a turn of the
 * phone the new size comes before the new cutout, and read only then it was
 * the old one's, nothing at the sides, and the gap stayed by the camera.
 */
export function CameraSides({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const landscape = useLandscape();
  const [cutout, setCutout] = useState(cutoutNow);
  useEffect(() => {
    // Kept as it was where it has not changed, so that nothing inside is drawn again for it.
    const read = () => {
      const now = cutoutNow();
      setCutout((was) => (was.left === now.left && was.right === now.right ? was : now));
    };
    read();
    const again = setTimeout(read, READ_AGAIN_MS);
    return () => clearTimeout(again);
  }, [landscape, insets.left, insets.right]);
  const sides = landscape ? { left: Math.max(0, insets.left - cutout.left), right: Math.max(0, insets.right - cutout.right) } : null;
  /*
    Always the same view round what is inside, upright or sideways, with the
    room as it is where nothing is taken out: handed back bare upright and
    wrapped sideways, the whole app was a different tree at every turn of the
    phone and made again from nothing, the player shut and every page back
    at its top (28 Nov, Kayra: "nothing must break").
  */
  return <SafeAreaInsetsContext value={sides ? { ...insets, ...sides } : insets}>{children}</SafeAreaInsetsContext>;
}
