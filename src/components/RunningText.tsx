import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { SPACE } from '../lib/theme/measures';
import { useMotionReduced } from '../lib/ui/motion';

/**
 * How long the words rest at their start before they run, in milliseconds.
 * The bar is drawn afresh at every frame while they run, music playing or
 * not, and they rest a little longer (8 Dec, Kayra: from 1.6 seconds), which
 * costs nothing (measured: running, more than half a core and the graphics
 * chip busy at every frame on a theme of glass).
 */
const REST_MS = 4000;
/** How fast they run, in points a second: slow enough to be read as they go, a little quicker than it was (8 Dec, Kayra: from 30). */
const RUN_SPEED = 40;
/** The room between the words and the same words come round again after them. */
const GAP = SPACE.xl * 2;

/**
 * Words on one line that, where they are longer than the room they have, run
 * round: off to the left and in again from the right, the same words after a
 * gap, until they stand at their start again, where they rest; rather than
 * being cut short or taking a second line (26 Nov, Kayra: the panel of what
 * is playing, whose cover and buttons moved with every name a line longer or
 * shorter). The whole way round whatever is over: run to their end and back,
 * words a little too long only rocked a few points from side to side (2 Dec,
 * Kayra: "Rock You Like a Hurricane"). Where they fit, they stand still. With
 * the decoration held still (`useMotionReduced`), cut short with an ellipsis
 * instead.
 *
 * Words not in sight stand still where they start ([runs] false): the
 * songs either side of the one on the bar of what is playing, clipped out of
 * sight until a finger brings one in, ran round unseen and had the phone draw
 * the bar afresh at every frame while nothing on it moved (5 Dec, measured:
 * fifty to ninety frames a second, paused).
 */
export function RunningText({ style, runs = true, children }: { style?: StyleProp<TextStyle>; runs?: boolean; children: ReactNode }) {
  const still = useMotionReduced();
  const [room, setRoom] = useState(0);
  const [wide, setWide] = useState(0);
  const at = useSharedValue(0);
  const over = runs && room > 0 ? Math.max(0, wide - room) : 0;

  useEffect(() => {
    cancelAnimation(at);
    at.value = 0;
    if (still || over <= 0) return;
    // Once round is the words and the gap after them; at its end the copy behind stands where they began, and the two change places unseen.
    const round = wide + GAP;
    at.value = withRepeat(
      withSequence(
        withDelay(REST_MS, withTiming(-round, { duration: (round / RUN_SPEED) * 1000, easing: Easing.linear })),
        withTiming(0, { duration: 0 })
      ),
      -1
    );
    return () => cancelAnimation(at);
  }, [at, over, wide, still]);

  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: at.value }] }));

  if (still) {
    return (
      <Text style={style} numberOfLines={1}>
        {children}
      </Text>
    );
  }
  return (
    <View style={styles.room} onLayout={(event) => setRoom(event.nativeEvent.layout.width)}>
      {/*
        In a strip that does not scroll, which lets the words be as long as
        they are rather than as the room: that length is what is run along.
      */}
      <ScrollView horizontal scrollEnabled={false} showsHorizontalScrollIndicator={false}>
        <Animated.View style={[styles.round, moved]}>
          <Text style={style} numberOfLines={1} onLayout={(event) => setWide(event.nativeEvent.layout.width)}>
            {children}
          </Text>
          {/* The same words again, a gap behind, for coming in from the right: only while they run, and not read out twice. */}
          {over > 0 ? (
            <Text style={[style, styles.after]} numberOfLines={1} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              {children}
            </Text>
          ) : null}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  room: { overflow: 'hidden', alignSelf: 'stretch' },
  round: { flexDirection: 'row' },
  after: { marginLeft: GAP },
});
