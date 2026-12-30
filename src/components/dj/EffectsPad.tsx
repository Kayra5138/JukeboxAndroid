import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { makeStyles } from '../../lib/theme';
import { ROUND, SPACE, TYPE } from '../../lib/theme/measures';

/** The mark under the finger. */
const DOT = SPACE.l;

/**
 * A deck's effects pad (8 Dec, Kayra: as a Kaoss pad): the effect plays for
 * as long as a finger is on it, its two settings where the finger is, across
 * and up, named along the foot ([across]) and up the side ([up]). [onPad] is
 * told of every touch and every move, and should reach the sound and nothing
 * else; it is taken as the pad is first drawn. Its own gesture, so that
 * both pads, and anything else on the screen, are played at once (8 Dec,
 * Kayra: the two pads were not).
 */
export function EffectsPad({
  label,
  hint,
  across,
  up,
  accent,
  onPad,
}: {
  label: string;
  hint: string;
  across: string;
  up: string;
  accent: string;
  onPad: (on: boolean, x: number, y: number) => void;
}) {
  const styles = useStyles();
  const [touch, setTouch] = useState<{ x: number; y: number } | null>(null);

  // The pad's size is the gesture's own, on an object whose fields are changed (see `Slide`), measured as it is laid out; it is drawn from [touch].
  const [gesture] = useState(() => {
    const size = { width: 1, height: 1 };
    const at = (x: number, y: number, on: boolean) => {
      const across = Math.min(1, Math.max(0, x / size.width));
      const up = Math.min(1, Math.max(0, 1 - y / size.height));
      setTouch(on ? { x: across, y: up } : null);
      onPad(on, across, up);
    };
    const pan = Gesture.Pan()
      .runOnJS(true)
      .minDistance(0)
      .onBegin((event) => at(event.x, event.y, true))
      .onUpdate((event) => at(event.x, event.y, true))
      .onFinalize((event) => at(event.x, event.y, false));
    return {
      pan,
      measured: (width: number, height: number) => {
        size.width = Math.max(1, width);
        size.height = Math.max(1, height);
      },
    };
  });

  return (
    <GestureDetector gesture={gesture.pan}>
    <View
      style={[styles.pad, touch && { borderColor: accent }]}
      accessible
      accessibilityLabel={label}
      accessibilityHint={hint}
      onLayout={(event) => gesture.measured(event.nativeEvent.layout.width, event.nativeEvent.layout.height)}>
      {/* Nothing in it takes the touch, so that where a finger is is always where it is on the pad. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={styles.across} />
        <View style={styles.down} />
        {/* An effect that does nothing across or up has no name there. */}
        {across ? (
          <Text style={[styles.name, styles.foot]} numberOfLines={1}>
            {across} →
          </Text>
        ) : null}
        {up ? (
          <Text style={[styles.name, styles.side]} numberOfLines={1}>
            {up} ↑
          </Text>
        ) : null}
        {touch ? (
          <View
            style={[
              styles.dot,
              { backgroundColor: accent, left: `${touch.x * 100}%`, top: `${(1 - touch.y) * 100}%` },
            ]}
          />
        ) : null}
      </View>
    </View>
    </GestureDetector>
  );
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    // Square at every roundness: a pad is a surface to play on, its corners as much of it as its middle (8 Dec, Kayra).
    pad: {
      flex: 1,
      alignSelf: 'stretch',
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
    },
    across: { position: 'absolute', left: 0, right: 0, top: '50%', height: 1, backgroundColor: c.border },
    down: { position: 'absolute', top: 0, bottom: 0, left: '50%', width: 1, backgroundColor: c.border },
    name: { position: 'absolute', color: c.textFaint, fontSize: TYPE.label },
    foot: { bottom: SPACE.xxs, right: SPACE.xs },
    side: { top: SPACE.xxs, left: SPACE.xs },
    dot: { position: 'absolute', width: DOT, height: DOT, marginLeft: -DOT / 2, marginTop: -DOT / 2, borderRadius: ROUND, opacity: 0.8 },
  })
);
