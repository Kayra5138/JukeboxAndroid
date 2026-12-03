import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { motionReduced } from '../lib/ui/motion';

/** How long it takes to stand aside, or come back. */
const ASIDE_MS = 190;

/**
 * Something beside a search box that stands aside while the box is typed in
 * ([away]), and comes back once it is let go of: the box has its width while
 * a query is being written, which wants all of it, and nothing beside it is
 * about to be pressed then (the library's views and order, the downloads'
 * videos and playlists, 1 Dec, Kayra: "as the library does").
 *
 * It narrows to nothing and fades as it goes, the box beside it growing into
 * the room; held still, it is simply gone. Its own width is measured once,
 * on the first layout, before it is ever animated, and again whenever what
 * it shows is another thing ([of]: its words, say, in another language, or
 * the same words in a heavier weight). Not while it is away: measured, it
 * would stand at its full width for a moment over the box that has its room.
 * [room] is the space between it and the box, on the side the box is
 * ([toward]), which goes with it: a row's `gap` would be left behind as
 * room round nothing.
 */
export function Aside({
  away,
  of,
  room = 0,
  toward = 'left',
  children,
}: {
  away: boolean;
  of: string;
  room?: number;
  toward?: 'left' | 'right';
  children: ReactNode;
}) {
  const [measured, setMeasured] = useState({ of: '', width: 0 });
  // Away, the width it went with is kept until it comes back, when it is measured afresh.
  const width = measured.of === of || (away && measured.width > 0) ? measured.width : 0;
  const [shown] = useState(() => new Animated.Value(away ? 0 : 1));
  useEffect(() => {
    // Straight there where the decoration is to hold still.
    if (motionReduced()) {
      shown.setValue(away ? 0 : 1);
      return;
    }
    Animated.timing(shown, {
      toValue: away ? 0 : 1,
      duration: ASIDE_MS,
      easing: Easing.out(Easing.quad),
      // Width is laid out, which the native driver cannot touch: one small view for a fifth of a second.
      useNativeDriver: false,
    }).start();
  }, [away, shown]);
  // The room beside it, going with it once its width is known.
  const margin = width ? shown.interpolate({ inputRange: [0, 1], outputRange: [0, room] }) : room;
  // Nothing until its width is known, so that the first layout is the one that measures it.
  const slot = [
    width ? { width: shown.interpolate({ inputRange: [0, 1], outputRange: [0, width] }), opacity: shown } : null,
    toward === 'left' ? { marginLeft: margin } : { marginRight: margin },
  ];
  return (
    <Animated.View
      pointerEvents={away ? 'none' : 'auto'}
      importantForAccessibility={away ? 'no-hide-descendants' : 'auto'}
      style={[styles.slot, slot]}>
      <View
        // Made afresh to be measured, so that it is told its width even where that has not changed.
        key={width ? 'laid' : of}
        style={[styles.inside, width ? { width } : null]}
        onLayout={(event) => {
          // Up to a whole point: held to the very fraction it was laid out at, a word in it ran onto a second line (1 Dec, Kayra).
          const laid = Math.ceil(event.nativeEvent.layout.width);
          if (!width && laid > 0) setMeasured({ of, width: laid });
        }}>
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slot: { overflow: 'hidden', flexShrink: 0 },
  // As wide as it was measured, whatever is left of the slot round it while it goes.
  inside: { flexShrink: 0 },
});
