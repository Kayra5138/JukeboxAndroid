import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { makeStyles, useColours } from '../../lib/theme';
import { DISABLED, ROUND, TOUCH, TYPE } from '../../lib/theme/measures';
import { useT } from '../../lib/i18n';
import { haptic } from '../../lib/ui/haptics';

/** How long a cue is held to be cleared, in milliseconds. */
const CLEAR_AFTER_MS = 500;

/**
 * One of a deck's four hot cues, at a corner of its record (8 Dec, Kayra):
 * its number, filled where it is set. Tapped, it is set where the deck is, or
 * gone to where it is set; held, it is cleared. Its own gestures, so that it
 * is pressed while other fingers play the rest (`Together`).
 */
export function CueButton({
  number,
  set,
  disabled,
  onPress,
  onClear,
}: {
  number: number;
  set: boolean;
  disabled: boolean;
  onPress: () => void;
  onClear: () => void;
}) {
  const t = useT();
  const c = useColours();
  const styles = useStyles();
  const clear = Gesture.LongPress()
    .runOnJS(true)
    .enabled(!disabled && set)
    .minDuration(CLEAR_AFTER_MS)
    .onStart(() => {
      haptic('results', 'heavy');
      onClear();
    });
  const tap = Gesture.Tap()
    .runOnJS(true)
    .enabled(!disabled)
    .onEnd((_, done) => {
      if (!done) return;
      haptic('choices', 'tick');
      onPress();
    });
  return (
    <GestureDetector gesture={Gesture.Exclusive(clear, tap)}>
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={t.dj.hotCue(number)}
        accessibilityHint={set ? t.dj.cueHint : t.dj.cueSetHint}
        accessibilityState={{ disabled }}
        accessibilityActions={set ? [{ name: 'activate' }, { name: 'longpress' }] : [{ name: 'activate' }]}
        onAccessibilityAction={(event) => (event.nativeEvent.actionName === 'longpress' ? onClear() : onPress())}
        style={[styles.cue, set ? { backgroundColor: c.accent, borderColor: c.accent } : null, disabled && styles.off]}>
        <Text style={[styles.number, set && { color: c.onAccent }]}>{number}</Text>
      </View>
    </GestureDetector>
  );
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    cue: {
      width: TOUCH.row,
      height: TOUCH.row,
      borderRadius: ROUND,
      borderWidth: 1.5,
      borderColor: c.borderStrong,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    number: { color: c.textMuted, fontSize: TYPE.small, fontWeight: '700' },
    off: { opacity: DISABLED },
  })
);
