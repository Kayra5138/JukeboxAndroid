import { memo, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { COMBO_FROM, comboPart, comboStep, comboTimes } from '../../lib/tiles/game';
import { COMBO_LOOKS, COMBO_WIDE, SPARKS } from './constants';
import { Fire } from './Fire';
import { styles } from './styles';
import { Words } from './Words';

/** One round of what goes on moving round the bar while a combo is long: its sheen, its sparks, its glow. */
const BEAT_MS = 1800;

/**
 * The keys struck one after another with none missed (Kayra, 21 and 22 Dec):
 * a bar that fills from one step to the next, with how many times over the
 * points are counted at its end, and the count large under it. At each step
 * (`COMBO_STEPS`) it is dressed up further (`COMBO_LOOKS`, 29 Dec): the bar
 * takes fire, one fire along the whole of it (`Fire`), and burns higher and in
 * another colour, the figure grows and glows in that colour, and a ring is
 * thrown out as each is reached; at the last two its colour passes over the
 * board as well. A slip sets it back a step, and the fire with it.
 *
 * The bar and all that moves are worked out on the thread the board is drawn
 * on, from the board's own count; only the figure and the colours are drawn
 * from here, as often as the count is brought over. Everything is there from
 * the start and unseen until wanted, and nothing goes on moving once the run
 * is held or over ([live]), so that no view is taken away while it is still
 * being moved: see `leave` on the screen. Held still, it only changes colour.
 */
export const Combo = memo(function Combo({
  count,
  combo,
  live,
  still,
  top,
}: {
  count: number;
  combo: SharedValue<number>;
  live: boolean;
  still: boolean;
  top: number;
}) {
  const step = comboStep(count);
  const look = COMBO_LOOKS[step]!;
  const fill = useSharedValue(0);
  const swell = useSharedValue(1);
  const ring = useSharedValue(1);
  const beat = useSharedValue(0);

  useAnimatedReaction(
    () => combo.value,
    (now, before) => {
      if (before == null || now === before) return;
      const part = comboPart(now);
      if (still) {
        fill.set(part);
        return;
      }
      if (now < before) {
        fill.set(withTiming(part, { duration: 220 }));
        return;
      }
      if (comboStep(now) > comboStep(before)) {
        // Filled to the end, seen full, and begun again for the next step; at the last it stays full.
        fill.set(withSequence(withTiming(1, { duration: 90 }), withDelay(140, withTiming(part, { duration: 240 }))));
        ring.set(0);
        ring.set(withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
        swell.set(withSequence(withTiming(1.55, { duration: 110 }), withTiming(1, { duration: 380, easing: Easing.out(Easing.back(2)) })));
        return;
      }
      fill.set(withTiming(part, { duration: 120 }));
      // Not while the figure is still thrown up by a step, which the very next key would cut short.
      if (now >= COMBO_FROM && ring.value >= 1) swell.set(withSequence(withTiming(1.16, { duration: 60 }), withTiming(1, { duration: 120 })));
    },
    [still]
  );

  const moving = live && !still && step > 0;
  useEffect(() => {
    if (!moving) return;
    beat.set(0);
    beat.set(withRepeat(withTiming(1, { duration: BEAT_MS, easing: Easing.linear }), -1));
    return () => cancelAnimation(beat);
  }, [beat, moving]);
  useEffect(
    () => () => {
      for (const each of [fill, swell, ring]) cancelAnimation(each);
    },
    [fill, ring, swell]
  );

  const filled = useAnimatedStyle(() => ({ transform: [{ translateX: (fill.value - 1) * COMBO_WIDE }] }));
  // The colours run along the bar and round again: twice its width, the second half the first over.
  const running = useAnimatedStyle(() => ({ transform: [{ translateX: -beat.value * COMBO_WIDE }] }));
  const sheen = useAnimatedStyle(() => ({ opacity: step === 0 ? 0 : 1, transform: [{ translateX: -60 + beat.value * (COMBO_WIDE + 120) }, { skewX: '-20deg' }] }));
  const glow = useAnimatedStyle(() => ({ opacity: step === 0 ? 0 : 0.6 + 0.4 * Math.sin(beat.value * Math.PI * 2), transform: [{ scaleY: 1 + 0.25 * Math.sin(beat.value * Math.PI * 2) }] }));
  // Gone in the frame it is broken; the figure itself is brought over a moment later.
  const counted = useAnimatedStyle(() => ({ opacity: combo.value >= COMBO_FROM ? 1 : 0, transform: [{ scale: swell.value }] }));
  const thrown = useAnimatedStyle(() => ({ opacity: ring.value >= 1 ? 0 : 0.9 * (1 - ring.value), transform: [{ scale: 0.4 + ring.value * 2.2 }] }));
  // The fire leaps with each key struck, and further at a step, though never as high as the points.
  const leaping = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + Math.min(0.18, (swell.value - 1) * 0.6) }] }));
  const washed = useAnimatedStyle(() => ({ opacity: ring.value >= 1 ? 0 : 0.2 * Math.sin(Math.PI * ring.value) }));
  const shown = count >= COMBO_FROM;

  return (
    <>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: look.wash ?? 'transparent' }, washed]} />
      <View pointerEvents="none" style={[styles.combo, { top }]}>
        <View style={styles.comboRow}>
          <View style={styles.comboTrack}>
            <Animated.View style={[styles.comboGlow, { backgroundColor: look.glow }, glow]} />
            <Animated.View style={[styles.fire, leaping]}>
              <Fire step={step} burning={live && !still} style={styles.whole} />
            </Animated.View>
            <View style={[styles.comboBar, { backgroundColor: look.track }]}>
              <Animated.View style={[styles.comboFill, filled]}>
                <Animated.View style={[styles.comboColours, running]}>
                  <LinearGradient colors={look.bar} start={ACROSS_FROM} end={ACROSS_TO} style={styles.comboHalf} />
                  <LinearGradient colors={look.bar} start={ACROSS_FROM} end={ACROSS_TO} style={styles.comboHalf} />
                </Animated.View>
                <Animated.View style={[styles.comboSheen, sheen]} />
              </Animated.View>
            </View>
            {SPARKS.map((spark, index) => (
              <Spark key={index} at={spark} beat={beat} colour={look.sparks[index % look.sparks.length]!} on={moving && index < look.sparking} />
            ))}
          </View>
          {step > 0 ? <Text style={[styles.comboTimes, { color: look.ink }]}>{`×${comboTimes(count)}`}</Text> : null}
        </View>
        <Animated.View style={[styles.comboRing, { borderColor: look.ink }, thrown]} />
        <Words>
          {(t) => (
            <Animated.View
              accessible={shown}
              accessibilityLabel={shown ? t.tiles.hud.comboSpoken(count) : undefined}
              importantForAccessibility={shown ? 'yes' : 'no-hide-descendants'}
              style={[styles.comboWords, counted]}>
              <Text style={[styles.comboCount, { color: look.ink, fontSize: look.size, lineHeight: Math.round(look.size * 1.2) }, step > 0 && { textShadowColor: look.halo, textShadowRadius: 10 + 3 * step }]}>
                {count}
              </Text>
              <Text style={[styles.comboName, { color: look.ink }]}>{t.tiles.hud.combo}</Text>
            </Animated.View>
          )}
        </Words>
      </View>
    </>
  );
});

const ACROSS_FROM = { x: 0, y: 0 };
const ACROSS_TO = { x: 1, y: 0 };

/** One spark off the bar: up from its own place on it, drifting and going out, once every beat. */
const Spark = memo(function Spark({ at, beat, colour, on }: { at: (typeof SPARKS)[number]; beat: SharedValue<number>; colour: string; on: boolean }) {
  const flying = useAnimatedStyle(() => {
    const gone = (beat.value + at.after) % 1;
    return {
      opacity: on ? (gone < 0.15 ? gone / 0.15 : 1 - (gone - 0.15) / 0.85) : 0,
      transform: [
        { translateX: at.x * COMBO_WIDE + at.drift * gone },
        { translateY: -at.rise * gone },
        { scale: 1 - 0.6 * gone },
      ],
    };
  });
  return <Animated.View style={[styles.comboSpark, { width: at.size, height: at.size, borderRadius: at.size / 2, backgroundColor: colour }, flying]} />;
});
