import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

/**
 * A button of the DJ screen that does something for as long as it is held:
 * [children] drawn as they are, and [onHold] told true as a finger comes down
 * on it and false as it leaves, by a gesture of its own so that it is held
 * while other fingers play the rest (`Together`). A screen reader presses
 * [children] instead, which do their own thing with a press.
 */
export function Hold({ onHold, children }: { onHold: (held: boolean) => void; children: ReactNode }) {
  // Made once: [onHold] is to say the same thing for as long as the button is drawn.
  const [hold] = useState(() =>
    Gesture.Pan()
      .runOnJS(true)
      .minDistance(0)
      .onBegin(() => onHold(true))
      .onFinalize(() => onHold(false))
  );
  return (
    <GestureDetector gesture={hold}>
      <View pointerEvents="box-only">{children}</View>
    </GestureDetector>
  );
}
