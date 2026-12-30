import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { makeStyles, useColours } from '../../lib/theme';
import { ROUND, SPACE, TOUCH, TYPE } from '../../lib/theme/measures';
import { haptic } from '../../lib/ui/haptics';

/** How far a finger goes, up and to the right together, to turn a knob from one end to the other, in points. */
const TRAVEL = 200;

/**
 * How far a finger has to move before it turns the knob at all, in points:
 * a finger put down, or lifted, is never quite still, and every small knob
 * turned a little where nobody meant it to (8 Dec, Kayra).
 */
const SLOP = 6;

/** How far the knob's mark turns either side of straight up, in degrees, as a mixer's knob does. */
const SWING = 135;

/** How near the middle a turn is held at it, so that the middle can be found by feel. */
const CATCH = 0.03;

/** A knob is as big as a small button: the mixer has six of them in its column. */
const SIZE = TOUCH.small;

/** How soon a second tap makes a double tap, in milliseconds. */
const DOUBLE_TAP_MS = 300;

/**
 * A knob of a DJ mixer, 0 to 1 with the middle where it does nothing:
 * turned up by a finger drawn up or to the right over it and down by one
 * drawn down or to the left, so that a finger going round it turns it the
 * way it goes, from where it was and only once the finger has really moved;
 * caught for a moment at the middle and felt there, and put back to the
 * middle by a double tap. [onTurn] is told at every move, and should reach
 * the sound and nothing else; the knob keeps its own place. It is taken as
 * the knob is first drawn, and is to say the same thing after. Its own
 * gesture, so that it is turned while other fingers play the rest (`Slide`).
 */
export function Knob({
  label,
  accent,
  onTurn,
}: {
  label: string;
  accent: string;
  onTurn: (value: number) => void;
}) {
  const c = useColours();
  const styles = useStyles();
  const [value, setValue] = useState(0.5);

  /*
    Where it is and where a turn set off from are the gesture's own, kept on
    one object whose fields are changed: see `Slide`, where plain variables
    round the callbacks were each callback's own copy, and the double tap and
    where a turn began were never seen (8 Dec, Kayra). The knob is drawn from
    [value], which every move sets.
  */
  const [gesture] = useState(() => {
    const state = { now: 0.5, from: 0.5, setOff: null as number | null };
    const put = (next: number) => {
      let to = Math.min(1, Math.max(0, next));
      if (Math.abs(to - 0.5) < CATCH) to = 0.5;
      if (to === 0.5 && state.now !== 0.5) haptic('notches', 'tick');
      state.now = to;
      setValue(to);
      onTurn(to);
    };
    const pan = Gesture.Pan()
      .runOnJS(true)
      .minDistance(0)
      .onBegin(() => {
        state.from = state.now;
        state.setOff = null;
      })
      .onUpdate((event) => {
        const gone = event.translationX - event.translationY;
        if (state.setOff == null) {
          if (Math.hypot(event.translationX, event.translationY) < SLOP) return;
          state.setOff = gone;
        }
        put(state.from + (gone - state.setOff) / TRAVEL);
      });
    // Straight again on a second tap, played alongside the turn rather than in place of it.
    const twice = Gesture.Tap()
      .runOnJS(true)
      .numberOfTaps(2)
      .maxDelay(DOUBLE_TAP_MS)
      .onEnd((_, done) => {
        if (done) put(0.5);
      });
    return { gesture: Gesture.Simultaneous(pan, twice), step: (by: number) => put(state.now + by) };
  });

  const off = value !== 0.5;
  return (
    <GestureDetector gesture={gesture.gesture}>
    <View
      style={styles.knob}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => gesture.step(event.nativeEvent.actionName === 'increment' ? 0.1 : -0.1)}>
      <View style={[styles.dial, off && { borderColor: accent }]}>
        <View style={[styles.mark, { transform: [{ rotate: `${(value - 0.5) * 2 * SWING}deg` }] }]}>
          <View style={[styles.tick, { backgroundColor: off ? accent : c.text }]} />
        </View>
      </View>
    </View>
    </GestureDetector>
  );
}

/** A knob's name between the two decks' knobs, which are one either side of it. */
export function KnobName({ children }: { children: string }) {
  const styles = useStyles();
  return (
    <Text style={styles.name} numberOfLines={1}>
      {children}
    </Text>
  );
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    knob: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
    dial: {
      width: SIZE - SPACE.xs,
      height: SIZE - SPACE.xs,
      borderRadius: ROUND,
      borderWidth: 2,
      borderColor: c.borderStrong,
      backgroundColor: c.surface,
    },
    mark: { ...StyleSheet.absoluteFill, alignItems: 'center' },
    tick: { width: 3, height: SIZE / 2 - SPACE.s, marginTop: SPACE.xxs, borderRadius: 2 },
    name: { color: c.textMuted, fontSize: TYPE.label, textAlign: 'center' },
  })
);
