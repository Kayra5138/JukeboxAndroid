import { requireNativeViewManager } from 'expo-modules-core';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Image, Platform, StyleSheet, type ImageSourcePropType, type ViewProps } from 'react-native';

import { usePlayerUp } from '../lib/player/playerUp';
import { useMotionReduced } from '../lib/ui/motion';
import { createStore } from '../lib/ui/store';
import { useTabOpen } from '../lib/ui/tabOpen';

/** Rain on the window pane, drawn by the phone: see `RainView.kt`. */
const NativeRain = requireNativeViewManager<
  ViewProps & { picture: string; across: number; down: number; active: boolean }
>('JukeboxAudio', 'RainView');

/**
 * The panes that could rain now, in the order they came to the front: only
 * the last of them rains. A page opened in place of another in a tab has a
 * picture of its own over the picture under all the tabs, both on top in
 * their own stacks, and both rained, the one under unseen, twice the work
 * (5 Dec, measured: two surfaces at thirty frames a second each).
 */
const fronts = createStore<readonly number[]>([]);
let made = 0;

/** A new pane's place in the order: later than every one before it. */
function newPane(): number {
  made += 1;
  return made;
}

/** Whether this pane, [able] to rain, is the one at the front, which alone does. */
function useAtFront(able: boolean): boolean {
  const [id] = useState(newPane);
  useEffect(() => {
    if (!able) return;
    fronts.set([...fronts.get().filter((other) => other !== id), id]);
    return () => fronts.set(fronts.get().filter((other) => other !== id));
  }, [able, id]);
  const all = useSyncExternalStore(fronts.subscribe, fronts.get);
  return able && all[all.length - 1] === id;
}

/** A shader, so only where the phone can run one (as the lens of the glass, `CAN_LENS`). */
export const CAN_RAIN = Platform.OS === 'android' && Number(Platform.Version) >= 33;

/**
 * Rain on a window pane in front of the page's [picture] (`Effects.rain`,
 * Rainy glass, 5 Dec, Kayra): the street through misted glass and drops on
 * it, the picture cut as the page cuts it, [across] and [down] being where
 * (as `contentPosition` has it, a share of what is left over).
 *
 * On a surface of its own, under a hole in the app's window over the
 * page's picture: anything moving in the window had the phone go over all
 * of its views at every frame (5 Dec, measured). The picture stays under the
 * hole, unseen, for the glass of the bars to blur (`markBackdrop`): a pane is
 * the still street blurred, and is never blurred again for a drop moving.
 *
 * It runs while the page is on [top], in front of any other with rain
 * ([useAtFront]), and nothing is over the whole screen (the player), and
 * stands where it was otherwise; the phone stops it as well while the app is
 * away or the screen is off. Held still, it never runs. Not there at all in
 * a tab not open: a surface is a screen's worth of memory a few times over,
 * and the street it is cut from is kept, so that it is back at once.
 */
export function RainPane({
  picture,
  across,
  down,
  top,
}: {
  picture: ImageSourcePropType;
  across: number;
  down: number;
  top: boolean;
}) {
  const still = useMotionReduced();
  const playerUp = usePlayerUp();
  const open = useTabOpen();
  const front = useAtFront(CAN_RAIN && open && top);
  const uri = Image.resolveAssetSource(picture)?.uri;
  if (!CAN_RAIN || !uri || !open) return null;
  return (
    <NativeRain
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      picture={uri}
      across={across}
      down={down}
      active={front && !playerUp && !still}
    />
  );
}
