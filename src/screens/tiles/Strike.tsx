import { memo, useEffect } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { COMBO_LOOKS, STRIKE_FROM, STRIKE_MS, STRIKE_SPARKS, STRIKE_TALL } from './constants';
import { Fire } from './Fire';
import { styles } from './styles';

/** What a lane's last strike is told in: how many there have been, how far down the board, and the combo's step at it. */
export const STRIKE_FIELDS = 3;

/**
 * What a key struck throws off in its lane while the combo is long (22 and 29
 * Dec, Kayra), in the colours of the combo's step and more at each: a few
 * sparks at first, then a light up the lane from under the finger, rings, and
 * the fire itself leaping out of it (`COMBO_LOOKS`). A key struck in the lane
 * before it is done begins it afresh. Nothing before fifty, nor with the
 * decoration held still.
 *
 * One to a lane and always there, unseen, as the tiles are: moved on the
 * thread the board is drawn on, and never put up or taken down by a strike.
 */
export const Strike = memo(function Strike({ lane, width, step, strikes, still }: { lane: number; width: number; /** The combo's step, for its colours. */ step: number; strikes: SharedValue<number[]>; still: boolean }) {
  const base = lane * STRIKE_FIELDS;
  const { light: lightInk, bright, inks, sparks, rings, fire: leap } = COMBO_LOOKS[step]!.strike;
  const gone = useSharedValue(1);
  const y = useSharedValue(0);
  useAnimatedReaction(
    () => strikes.value[base]!,
    (now, before) => {
      if (still || before == null || now === before) return;
      const reached = strikes.value[base + 2]!;
      if (reached < STRIKE_FROM) return;
      y.set(strikes.value[base + 1]!);
      gone.set(0);
      gone.set(withTiming(1, { duration: STRIKE_MS, easing: Easing.out(Easing.quad) }));
    },
    [base, still]
  );
  useEffect(() => () => cancelAnimation(gone), [gone]);

  const place = useAnimatedStyle(() => ({ opacity: gone.value >= 1 ? 0 : 1, transform: [{ translateX: (lane + 0.5) * width }, { translateY: y.value }] }));
  const light = useAnimatedStyle(() => ({ opacity: bright * (1 - gone.value), transform: [{ scaleY: 0.5 + 0.5 * gone.value }] }));
  const fire = useAnimatedStyle(() => ({
    opacity: leap === 0 ? 0 : 1 - gone.value * gone.value,
    transform: [{ translateY: -34 * gone.value }, { scaleX: ((1 - 0.3 * gone.value) * width) / 80 }, { scaleY: (0.4 + 0.75 * gone.value) * leap }],
  }));
  const ring = useAnimatedStyle(() => ({ opacity: rings > 0 ? 1 - gone.value : 0, transform: [{ scale: 0.35 + 0.95 * gone.value }] }));
  const inner = useAnimatedStyle(() => ({ opacity: rings > 1 ? 1 - gone.value : 0, transform: [{ scale: (0.35 + 0.95 * gone.value) * 0.65 }] }));

  const round = { left: -width / 2, top: -width / 2, width, height: width, borderRadius: width / 2 };
  return (
    <Animated.View style={[styles.strike, place]}>
      <Animated.View style={[styles.strikeLight, { left: -width / 2, top: -STRIKE_TALL, width, height: STRIKE_TALL }, light]}>
        <LinearGradient colors={[`rgba(${lightInk},0)`, `rgba(${lightInk},1)`]} style={styles.whole} />
      </Animated.View>
      <Animated.View style={[styles.tongue, fire]}>
        <Fire tongue step={leap > 0 ? step : 0} seed={lane} style={styles.whole} />
      </Animated.View>
      <Animated.View style={[styles.strikeRing, round, { borderColor: inks[0] }, ring]} />
      <Animated.View style={[styles.strikeRing, round, { borderColor: inks[1] }, inner]} />
      {STRIKE_SPARKS.map((spark, index) => (
        <StrikeSpark key={index} at={spark} colour={index % 3 === 2 ? '#ffffff' : inks[index % 2]!} on={index < sparks} gone={gone} />
      ))}
    </Animated.View>
  );
});

/** One of its sparks, flying out and up and falling a little as it goes out. */
const StrikeSpark = memo(function StrikeSpark({ at, colour, on, gone }: { at: (typeof STRIKE_SPARKS)[number]; colour: string; on: boolean; gone: SharedValue<number> }) {
  const flying = useAnimatedStyle(() => ({
    opacity: on ? 1 - gone.value * gone.value : 0,
    transform: [{ translateX: at.x * gone.value }, { translateY: at.y * gone.value + 40 * gone.value * gone.value }, { scale: 1.2 - 0.8 * gone.value }],
  }));
  return <Animated.View style={[styles.strikeSpark, { left: -at.size / 2, top: -at.size / 2, width: at.size, height: at.size, borderRadius: at.size / 2, backgroundColor: colour }, flying]} />;
});
