import { requireNativeViewManager } from 'expo-modules-core';
import { useEffect, useState } from 'react';
import { StyleSheet, View, type ViewProps, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { SkyPattern } from '../lib/theme/effects';
import { useMotionReduced } from '../lib/ui/motion';

/** Beams and ribbons over a sky, drawn by the phone: see `SkyPatternView.kt`. */
const NativePattern = requireNativeViewManager<ViewProps & { pattern: string }>('JukeboxAudio', 'SkyPatternView');

/** How long a new sky takes to come in over the old one. */
const CHANGE_MS = 1_500;

/** A sky as it is drawn: its backdrop, and what lies over it (`Effects.pattern`). */
type Sky = { backdrop: ViewStyle; pattern: SkyPattern | undefined };

/**
 * A backdrop that a new one comes in over rather than in its place: Cover
 * glass's sky of the record that is on (`Effects.fadesOver`), with its beams
 * and ribbons over it ([pattern]). With the decoration held still, a new sky
 * is simply there.
 *
 * It stands still. It drifted and breathed for a while, very slowly, and at
 * every step of that every pane of glass over it had what was under it
 * blurred again: idle, the phone was drawing most of the time, and a list
 * stumbled as it scrolled where on any other theme it ran smoothly (29 Nov,
 * Kayra: "as fast as the other themes, on weak phones as well").
 */
export function ChangingSky({ backdrop, pattern }: Sky) {
  const still = useMotionReduced();
  // The sky that was, while the new one comes in over it.
  const [shown, setShown] = useState<Sky>({ backdrop, pattern });
  const [going, setGoing] = useState<Sky | null>(null);
  const leaving = useSharedValue(0);

  if (backdrop !== shown.backdrop || pattern !== shown.pattern) {
    setGoing(still ? null : shown);
    setShown({ backdrop, pattern });
  }

  useEffect(() => {
    if (!going) return;
    leaving.value = 1;
    leaving.value = withTiming(0, { duration: CHANGE_MS, easing: Easing.inOut(Easing.quad) });
    const done = setTimeout(() => setGoing(null), CHANGE_MS + 50);
    return () => clearTimeout(done);
  }, [going, leaving]);

  const fading = useAnimatedStyle(() => ({ opacity: leaving.value }));

  /*
    Each sky kept as a picture by the graphics chip (`renderToHardwareTextureAndroid`),
    so that the one going is faded as a picture rather than its pools of
    colour, beams and ribbons, some fifty curves, drawn again at every frame
    of the change.
  */
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View collapsable={false} renderToHardwareTextureAndroid style={[StyleSheet.absoluteFill, shown.backdrop]}>
        <Pattern of={shown.pattern} />
      </View>
      {going ? (
        <Animated.View collapsable={false} renderToHardwareTextureAndroid style={[StyleSheet.absoluteFill, going.backdrop, fading]}>
          <Pattern of={going.pattern} />
        </Animated.View>
      ) : null}
    </View>
  );
}

/** A sky's beams and ribbons over the whole of it, or nothing where it has none. */
function Pattern({ of }: { of: SkyPattern | undefined }) {
  if (!of) return null;
  return <NativePattern pointerEvents="none" pattern={JSON.stringify(of)} style={StyleSheet.absoluteFill} />;
}
