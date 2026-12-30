import { memo } from 'react';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { HeartIcon } from '../../components/Icons';
import { HEART_FLIES_MS } from './LifeMeter';
import { HEART, LIFE } from './constants';

/**
 * One life, a heart, lit or spent.
 *
 * Reads the count off the board rather than off the score above, so it goes
 * out at the moment the key is lost rather than at the next time the figures
 * are copied over. A life is the one thing worth being exact about: the
 * difference between two left and one is the difference between carrying on
 * and being careful.
 */
export const Life = memo(function Life({
  slot,
  left,
  combo,
  still,
}: {
  slot: number;
  left: SharedValue<number>;
  combo: SharedValue<number>;
  still: SharedValue<number>;
}) {
  /*
    Timed rather than switched, and on the size as well as the brightness.

    A heart that simply dims is one that has to be compared with its neighbours
    to be read at all. One that shrinks as it goes out, and swells as it comes
    back, says which way it moved -- and a life coming back is rare enough that
    it should be allowed to look like something.

    The spring on the way back is deliberately only on the way back: a life lost
    should not bounce.
  */
  /*
    Moved when this heart itself goes out or comes back, and not when another
    does: worked out in the style, every one still lit swelled again each
    time one was lost.
  */
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  useAnimatedReaction(
    () => slot < left.value,
    (on, was) => {
      if (was === on) return;
      if (still.value === 1 || was == null) {
        opacity.value = on ? 1 : 0.22;
        scale.value = on || still.value === 1 ? 1 : 0.62;
        return;
      }
      // One won by a combo flies to its place (`WonHeart`), and is lit as it lands; one lost goes out at once.
      const wait = on && combo.value > 0 ? HEART_FLIES_MS - 60 : 0;
      opacity.value = withDelay(wait, withTiming(on ? 1 : 0.22, { duration: on ? 140 : 260 }));
      scale.value = on
        ? withDelay(wait, withSequence(withTiming(1.45, { duration: 140 }), withTiming(1, { duration: 220 })))
        : withTiming(0.62, { duration: 260 });
    }
  );
  const lit = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={lit}>
      <HeartIcon size={LIFE} color={HEART} full />
    </Animated.View>
  );
});
