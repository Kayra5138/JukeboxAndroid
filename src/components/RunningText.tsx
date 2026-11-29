import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { useMotionReduced } from '../lib/ui/motion';

/** How long the words rest at either end before they run back, in milliseconds. */
const REST_MS = 1600;
/** How fast they run, in points a second: slow enough to be read as they go. */
const RUN_SPEED = 30;

/**
 * Words on one line that, where they are longer than the room they have, run
 * along it to their end and back again, resting at either end, rather than
 * being cut short or taking a second line (26 Nov, Kayra: the panel of what
 * is playing, whose cover and buttons moved with every name a line longer or
 * shorter). Where they fit, they stand still. With the decoration held still
 * (`useMotionReduced`), cut short with an ellipsis instead.
 */
export function RunningText({ style, children }: { style?: StyleProp<TextStyle>; children: ReactNode }) {
  const still = useMotionReduced();
  const [room, setRoom] = useState(0);
  const [wide, setWide] = useState(0);
  const at = useSharedValue(0);
  const over = room > 0 ? Math.max(0, wide - room) : 0;

  useEffect(() => {
    cancelAnimation(at);
    at.value = 0;
    if (still || over <= 0) return;
    const run = (over / RUN_SPEED) * 1000;
    at.value = withRepeat(
      withSequence(
        withDelay(REST_MS, withTiming(-over, { duration: run, easing: Easing.linear })),
        withDelay(REST_MS, withTiming(0, { duration: run, easing: Easing.linear }))
      ),
      -1
    );
    return () => cancelAnimation(at);
  }, [at, over, still]);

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
      <ScrollView
        horizontal
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        onContentSizeChange={(width) => setWide(width)}>
        <Animated.View style={moved}>
          <Text style={style} numberOfLines={1}>
            {children}
          </Text>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  room: { overflow: 'hidden', alignSelf: 'stretch' },
});
