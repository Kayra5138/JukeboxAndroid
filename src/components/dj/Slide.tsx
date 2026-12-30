import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { makeStyles } from '../../lib/theme';
import { ROUND, SPACE, TOUCH } from '../../lib/theme/measures';
import { haptic } from '../../lib/ui/haptics';

/** How near a notch a slide is held at it, so that it can be found by feel. */
const CATCH = 0.03;

/** How far a finger has to move before it moves the fader at all, in points: see `Knob`'s. */
const SLOP = 6;

/** How soon a second tap makes a double tap, in milliseconds. */
const DOUBLE_TAP_MS = 300;

/** The thumb, as long as a finger needs to see where it is under it. */
const THUMB = SPACE.l;
/** As thick as a small button, beside which it stands. */
const THICK = TOUCH.small;
const RAIL = SPACE.xs;

/**
 * A DJ mixer's fader, 0 to 1: a channel's volume, the crossfader, sideways;
 * a tempo, [upright], 1 at the top. A finger drawn along it moves it from
 * where it was, once the finger has really moved; a touch alone moves
 * nothing, as the app's other faders (`Fader`): taking the thumb to wherever
 * a finger came down, the crossfader jumped where nobody meant it to (8 Dec,
 * Kayra). It is caught for a moment at [notch], where it has one, and felt
 * there, and a double tap puts it back there.
 *
 * Its own gesture and not React Native's one responder, so that any number
 * of the DJ screen's controls are played at once, by as many fingers (8 Dec,
 * Kayra: both effects pads were not).
 *
 * [onSlide] is told at every move, should reach the sound and nothing else,
 * and is taken as the fader is first drawn. It keeps its own place, from
 * [value], which it goes to whenever it changes while no finger is on it.
 */
export function Slide({
  label,
  value: outside,
  notch,
  upright = false,
  accent,
  onSlide,
}: {
  label: string;
  value: number;
  notch?: number;
  upright?: boolean;
  accent: string;
  onSlide: (value: number) => void;
}) {
  const styles = useStyles();
  const [value, setValue] = useState(outside);
  const [length, setLength] = useState(0);

  /*
    Where it is, how long its track is and whether a finger is on it are the
    gesture's own, kept on one object whose fields are changed: the gesture's
    callbacks are made worklets by Reanimated's plugin, each with its own copy
    of any plain variable round it, so that where a drag set off from, set as
    the finger came down, was never seen by the moves after it, and every
    fader went to its end at a touch (8 Dec, Kayra). An object is the one
    object to all of them. It is drawn from [value] and [length].
  */
  const [gesture] = useState(() => {
    const state = { now: outside, track: 0, from: 0, held: false, setOff: null as number | null };
    const put = (next: number) => {
      let to = Math.min(1, Math.max(0, next));
      if (notch != null && Math.abs(to - notch) < CATCH) to = notch;
      if (notch != null && to === notch && state.now !== notch) haptic('notches', 'tick');
      state.now = to;
      setValue(to);
      onSlide(to);
    };
    const pan = Gesture.Pan()
      .runOnJS(true)
      .minDistance(0)
      .onBegin(() => {
        state.held = true;
        state.from = state.now;
        state.setOff = null;
      })
      .onUpdate((event) => {
        // Up is more on an upright one, as a finger pushes a fader up to raise it.
        const gone = upright ? -event.translationY : event.translationX;
        if (state.setOff == null) {
          if (Math.abs(gone) < SLOP) return;
          state.setOff = gone;
        }
        put(state.from + (gone - state.setOff) / Math.max(1, state.track - THUMB));
      })
      .onFinalize(() => {
        state.held = false;
      });
    // Back to the notch on a second tap, played alongside the drag rather than in place of it.
    const twice = Gesture.Tap()
      .runOnJS(true)
      .numberOfTaps(2)
      .maxDelay(DOUBLE_TAP_MS)
      .onEnd((_, done) => {
        if (done && notch != null) put(notch);
      });
    return {
      gesture: Gesture.Simultaneous(pan, twice),
      measured: (to: number) => {
        state.track = to;
      },
      step: (by: number) => put(state.now + by),
      /** Whether it may go to [to] from outside: not while a finger is on it. */
      follows: (to: number) => {
        if (state.held) return false;
        state.now = to;
        return true;
      },
    };
  });

  useEffect(() => {
    if (gesture.follows(outside)) setValue(outside);
  }, [gesture, outside]);

  const along = Math.max(0, length - THUMB);
  return (
    <GestureDetector gesture={gesture.gesture}>
      <View
        style={upright ? styles.upright : styles.across}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => gesture.step(event.nativeEvent.actionName === 'increment' ? 0.1 : -0.1)}
        onLayout={(event) => {
          const size = upright ? event.nativeEvent.layout.height : event.nativeEvent.layout.width;
          gesture.measured(size);
          setLength(size);
        }}>
        <View style={upright ? styles.railUpright : styles.rail} />
        {notch != null ? (
          <View style={[upright ? styles.notchUpright : styles.notch, upright ? { bottom: THUMB / 2 + notch * along } : { left: THUMB / 2 + notch * along }]} />
        ) : null}
        <View
          style={[
            upright ? styles.thumbUpright : styles.thumb,
            { backgroundColor: accent },
            upright ? { bottom: value * along } : { left: value * along },
          ]}
        />
      </View>
    </GestureDetector>
  );
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    across: { flex: 1, height: THICK, justifyContent: 'center' },
    upright: { flex: 1, width: THICK, alignItems: 'center' },
    rail: { marginHorizontal: THUMB / 2, height: RAIL, borderRadius: ROUND, backgroundColor: c.borderStrong },
    railUpright: { flex: 1, marginVertical: THUMB / 2, width: RAIL, borderRadius: ROUND, backgroundColor: c.borderStrong },
    notch: { position: 'absolute', width: 1, height: THICK / 2, backgroundColor: c.textDisabled },
    notchUpright: { position: 'absolute', height: 1, width: THICK / 2, backgroundColor: c.textDisabled },
    thumb: { position: 'absolute', width: THUMB, height: THICK - SPACE.s, borderRadius: SPACE.xs },
    thumbUpright: { position: 'absolute', height: THUMB, width: THICK - SPACE.s, borderRadius: SPACE.xs },
  })
);
