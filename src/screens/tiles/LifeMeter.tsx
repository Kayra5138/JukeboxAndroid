import { memo, useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { HeartIcon } from '../../components/Icons';
import { LIVES } from '../../lib/tiles/game';
import { CLEAN_FOR_A_LIFE, HEART, METER } from './constants';
import { styles } from './styles';

/**
 * How near a lost life is to being won back (22 Dec, Kayra): a heart under
 * the lives that fills from its foot with each key struck, full at fifty in a
 * row, and empties at a miss. Apart from the combo's bar, which goes by its
 * own steps. There only while a life is missing (29 Dec, Kayra): it comes as
 * one is lost, and goes once the last has been won back and has flown up.
 *
 * Read off the board on the thread it is drawn on, as the lives are.
 */
export const LifeMeter = memo(function LifeMeter({
  clean,
  lives,
  still,
  top,
}: {
  /** How many of the fifty for a life have been struck. */
  clean: SharedValue<number>;
  lives: SharedValue<number>;
  still: boolean;
  top: number;
}) {
  const fill = useSharedValue(0);
  const swell = useSharedValue(1);
  const shown = useSharedValue(0);
  useAnimatedReaction(
    () => lives.value < LIVES,
    (missing, was) => {
      if (missing === was) return;
      if (still || was == null) shown.set(missing ? 1 : 0);
      // Seen full first, where it goes because the last life was won.
      else shown.set(missing ? withTiming(1, { duration: 200 }) : withDelay(420, withTiming(0, { duration: 260 })));
    },
    [still]
  );
  useAnimatedReaction(
    () => ({ now: clean.value, held: lives.value }),
    ({ now, held }, was) => {
      if (was == null || now === was.now) return;
      const before = was.now;
      const part = now / CLEAN_FOR_A_LIFE;
      if (still) {
        fill.set(part);
        return;
      }
      // Back to nought with a life more is the fiftieth struck, and is seen full; without, it is a miss.
      if (now === 0 && before === CLEAN_FOR_A_LIFE - 1 && held > was.held) {
        fill.set(withSequence(withTiming(1, { duration: 90 }), withDelay(140, withTiming(0, { duration: 240 }))));
        swell.set(withSequence(withTiming(1.35, { duration: 110 }), withTiming(1, { duration: 300 })));
        return;
      }
      fill.set(withTiming(part, { duration: now < before ? 220 : 120 }));
    },
    [still]
  );
  useEffect(
    () => () => {
      for (const each of [fill, shown, swell]) cancelAnimation(each);
    },
    [fill, shown, swell]
  );
  const whole = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ scale: swell.value }] }));
  // A window as large as the heart let down over it, and the heart in it held where it is.
  const window = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - fill.value) * METER }] }));
  const held = useAnimatedStyle(() => ({ transform: [{ translateY: (fill.value - 1) * METER }] }));
  return (
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[styles.meter, { top }, whole]}>
      <HeartIcon size={METER} color={HEART} />
      <View style={styles.meterCut}>
        <Animated.View style={[styles.meterWindow, window]}>
          <Animated.View style={held}>
            <HeartIcon size={METER} color={HEART} full />
          </Animated.View>
        </Animated.View>
      </View>
    </Animated.View>
  );
});

/** How long a won heart takes from the one that filled to its place among the lives. */
export const HEART_FLIES_MS = 720;

/**
 * The life won back at fifty: the heart that filled (`LifeMeter`) grows, and
 * flies up to the place it fills, which lights as it lands (`Life`).
 * The life itself counts from the moment it is won.
 */
export const WonHeart = memo(function WonHeart({
  lives,
  combo,
  still,
  from,
  to,
  apart,
}: {
  lives: SharedValue<number>;
  combo: SharedValue<number>;
  still: boolean;
  /** The middle of the heart it leaves, and of the first of the lives; each life [apart] from the one before. */
  from: { x: number; y: number };
  to: { x: number; y: number };
  apart: number;
}) {
  const flown = useSharedValue(1);
  const slot = useSharedValue(0);
  useAnimatedReaction(
    () => lives.value,
    (now, before) => {
      // One more by a combo, and not the lives handed out as a run begins.
      if (still || before == null || now !== before + 1 || combo.value === 0) return;
      slot.set(now - 1);
      flown.set(0);
      flown.set(withTiming(1, { duration: HEART_FLIES_MS, easing: Easing.inOut(Easing.cubic) }));
    },
    [still]
  );
  useEffect(() => () => cancelAnimation(flown), [flown]);
  const flying = useAnimatedStyle(() => {
    const at = flown.value;
    const over = Math.sin(at * Math.PI);
    const endX = to.x + slot.value * apart;
    return {
      opacity: at >= 1 ? 0 : 1,
      transform: [
        // Out to the side on its way, so that it is seen to fly even to the place right over it.
        { translateX: from.x + (endX - from.x) * at + 30 * over - BIG_HEART / 2 },
        { translateY: from.y + (to.y - from.y) * at - BIG_HEART / 2 },
        { rotate: `${-0.35 * over}rad` },
        { scale: 0.45 + 0.75 * over },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[styles.wonHeart, flying]}>
      <HeartIcon size={BIG_HEART} color={HEART} full />
    </Animated.View>
  );
});

/** Drawn at its largest and made smaller, so that it is never stretched. */
const BIG_HEART = 44;
