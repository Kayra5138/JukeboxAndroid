import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

/**
 * A button of the DJ screen pressed while other fingers are on the screen:
 * [children] (a `Button`, a `Chip`) drawn as they are, and the press taken by
 * a tap gesture of its own over them, not by React Native's one responder,
 * which a finger on a pad, a knob or a fader already held, so that the
 * press went nowhere (8 Dec, Kayra: any two places at once). A screen reader
 * still presses [children] itself, which is why they keep their own
 * [onPress]; a finger never reaches them.
 */
export function Together({
  onPress,
  disabled = false,
  style,
  children,
}: {
  onPress: () => void;
  disabled?: boolean;
  /** Where it stands among what is round it: stretched across a column, for a button that is to be as wide as it. */
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const tap = Gesture.Tap()
    .runOnJS(true)
    .enabled(!disabled)
    .onEnd((_, done) => {
      if (done) onPress();
    });
  return (
    <GestureDetector gesture={tap}>
      <View pointerEvents="box-only" style={style}>
        {children}
      </View>
    </GestureDetector>
  );
}
