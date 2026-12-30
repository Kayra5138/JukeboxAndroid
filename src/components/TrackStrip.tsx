import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Faded } from './Faded';
import { SPACE } from '../lib/theme/measures';
import type { Track } from '../lib/types';
import { haptic } from '../lib/ui/haptics';
import { unlessStill } from '../lib/ui/motion';

/**
 * How far the finger must travel sideways before this is a swipe at all.
 *
 * Smaller than the one guarding a row in the library, because nothing here is
 * scrolling underneath and the only other gesture this competes with is a tap.
 */
const CLAIM = 14;

/** And how much more sideways than up-and-down it has to be. */
const STRAIGHTNESS = 1.6;

/** How much of a card has to be pulled past for letting go to mean go. */
const COMMIT = 0.28;

/**
 * A flick this quick counts however short it was, in points per millisecond.
 *
 * Without it the only way through is to drag most of a card across, which is
 * a lot of finger for skipping a track; with it, the gesture can be the flick
 * people actually make.
 */
const FLICK = 0.4;

/**
 * How long to wait for the player to reach where the strip already is, in
 * milliseconds, before assuming it never will.
 *
 * Only reached when a skip fails outright. Until then a report of somewhere
 * else is treated as an older one still on its way rather than as a
 * disagreement, which is what lets several swipes be made in a row.
 */
const PATIENCE_MS = 1_500;

/**
 * What is playing, as one of three cards you can pull sideways.
 *
 * The neighbours are really there rather than implied, so dragging uncovers the
 * cover and title of the track it would land on. A swipe that moves nothing
 * until it is over asks to be trusted; this one shows its work, and can be
 * changed your mind about half way through.
 *
 * The strip keeps its own idea of which track it is centred on, rather than
 * reading it off the player, and that is what lets the animation and the audio
 * stop waiting for each other. Letting go moves that idea on immediately: the
 * cards shift one place, the transform is put back by exactly one card in the
 * same breath so nothing appears to have moved, and the spring then carries it
 * home. The player is told at the same moment and is free to take as long as it
 * likes. Another swipe can start before any of that has finished.
 *
 * The cards are keyed by their place in the queue, which is what keeps the
 * covers still. Keyed by position in the strip instead, the middle card would
 * be handed a different track every time one was skipped, and the cover would
 * blink through the old picture on its way to the new one — the swap has to be
 * React moving a card that already exists, not building a fresh one.
 */
export function TrackStrip({
  queue,
  at,
  wraps,
  renderTrack,
  onGo,
  swipes = true,
  bleed = 0,
  fade = 0,
  reversed = false,
  style,
}: {
  queue: Track[];
  /** Where the player says it is, which the strip follows but does not obey. */
  at: number;
  /** Whether the ends of the queue join up, as they do on repeat. */
  wraps: boolean;
  renderTrack: (track: Track) => React.ReactNode;
  onGo: (to: number) => void;
  /** Whether it can be pulled sideways at all: not, where it is set not to be (`ui/miniPlayer.ts`), and it is a card. */
  swipes?: boolean;
  /**
   * How far past its start the songs go, to the edge of what it is in, their
   * cards still where they were: going by, a song is not cut off short of the
   * edge of the bar it is on (27 Nov, Kayra). On the left; on the right
   * where it is [reversed].
   */
  bleed?: number;
  /** How far in from its other end the songs fade out as they go by, rather than being cut off there (`Faded`). */
  fade?: number;
  /** Its songs going by on the right, faded on the left: the bar laid out for a left thumb. */
  reversed?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const [width, setWidth] = useState(0);
  const [shownAt, setShownAt] = useState(at);
  const shift = useRef(new Animated.Value(0)).current;

  /** Where the strip is, kept here because an animated value cannot be read. */
  const now = useRef(0);
  /** Cards the transform still has to be put back by, set when the cards move. */
  const nudge = useRef(0);
  /** Carried into the spring so a flick keeps its pace instead of restarting. */
  const fling = useRef(0);
  /** The last place the player was asked for, while it is still on its way. */
  const asked = useRef<number | null>(null);
  const patience = useRef<ReturnType<typeof setTimeout> | null>(null);

  const live = useRef({ queue, wraps, width, onGo, at, shownAt, swipes });
  live.current = { queue, wraps, width, onGo, at, shownAt, swipes };

  /** The queue position one step either side, or -1 where there is nothing. */
  const step = (from: number, delta: number, q: Track[], round: boolean) => {
    const count = q.length;
    if (count === 0 || from < 0) return -1;
    const to = from + delta;
    if (to >= 0 && to < count) return to;
    return round && count > 1 ? (to + count) % count : -1;
  };

  // Only needed while a spring is running, when nobody is setting the value by
  // hand; a gesture that starts mid-flight has to know where to carry on from.
  useEffect(() => {
    const id = shift.addListener(({ value }) => {
      now.current = value;
    });
    return () => shift.removeListener(id);
  }, [shift]);

  const pan = useMemo(() => {
    const place = (value: number) => {
      now.current = value;
      shift.setValue(value);
    };

    /** Sideways travel turned into where the strip actually sits. */
    const follow = (base: number, dx: number) => {
      const { queue: q, wraps: round, width: w, shownAt: centre } = live.current;
      const total = base + dx;
      const nothingThere =
        total > 0 ? step(centre, -1, q, round) < 0 : step(centre, 1, q, round) < 0;
      // Rubber band rather than a dead stop at the ends of the queue: a strip
      // that ignores the finger entirely reads as broken, one that gives a
      // little and pulls back reads as the end of the list.
      if (nothingThere) return total * 0.22;
      return Math.max(-w, Math.min(w, total));
    };

    let base = 0;

    return PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gesture) => {
        if (live.current.width <= 0 || !live.current.swipes) return false;
        const across = Math.abs(gesture.dx);
        return across >= CLAIM && across >= Math.abs(gesture.dy) * STRAIGHTNESS;
      },
      onPanResponderGrant: () => {
        // Carry on from wherever the spring had got to, rather than snapping
        // back to the middle the instant the finger lands.
        shift.stopAnimation();
        base = now.current;
      },
      /*
        Having claimed it, keep it. The bar is a button as well as a strip, and
        handing the gesture back mid-swipe would leave the cards stranded
        between two tracks.
      */
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_event, gesture) => place(follow(base, gesture.dx)),
      onPanResponderRelease: (_event, gesture) => {
        const { queue: q, wraps: round, width: w, onGo: go, shownAt: centre } = live.current;
        const total = now.current;
        if (total === 0 || w <= 0) return;

        const forward = total < 0;
        const moved = Math.abs(total);
        // A flick counts only when it agrees with the way the strip has been
        // pulled; thrown back the other way it is somebody changing their mind.
        const flicked = Math.abs(gesture.vx) > FLICK && gesture.vx * total > 0;
        const target = step(centre, forward ? 1 : -1, q, round);

        if (target < 0 || !(moved > w * COMMIT || flicked)) {
          fling.current = gesture.vx;
          unlessStill(
            Animated.spring(shift, {
              toValue: 0,
              velocity: gesture.vx,
              useNativeDriver: true,
              speed: 16,
              bounciness: 4,
            }),
            shift,
            0
          );
          return;
        }

        haptic('player', 'tick');
        fling.current = gesture.vx;
        nudge.current = forward ? 1 : -1;
        asked.current = target;
        setShownAt(target);
        go(target);
      },
      onPanResponderTerminate: () => {
        unlessStill(Animated.spring(shift, { toValue: 0, useNativeDriver: true, speed: 16, bounciness: 4 }), shift, 0);
      },
    });
  }, [shift]);

  /*
    The cards have just moved one place along. Putting the transform back by
    exactly one card leaves the picture untouched, and the spring from there is
    the whole of the animation. Done in a layout effect so it lands in the same
    commit as the cards: a frame with one moved and not the other is a jump.
  */
  useLayoutEffect(() => {
    if (nudge.current !== 0 && width > 0) {
      const put = now.current + nudge.current * width;
      now.current = put;
      shift.setValue(put);
      nudge.current = 0;
    }
    if (now.current === 0) return;

    // Held still, the new song is simply there.
    unlessStill(Animated.spring(shift, { toValue: 0, velocity: fling.current, useNativeDriver: true, speed: 16, bounciness: 0 }), shift, 0);
    fling.current = 0;
  }, [shownAt, width, shift]);

  /*
    Following the player without obeying it.

    A report of somewhere the strip has not been asked to be is the player
    moving on its own — a track ending, the next button, the notification — and
    the strip goes there. A report of somewhere older than the last place it was
    asked for is one still on its way, and is ignored, which is what lets swipes
    be made faster than the player can answer them. If the place asked for never
    arrives the ask is given up on and whatever the player says is believed.
  */
  useEffect(() => {
    const clear = () => {
      if (patience.current) clearTimeout(patience.current);
      patience.current = null;
    };

    const adopt = (to: number) => {
      clear();
      asked.current = null;
      nudge.current = 0;
      fling.current = 0;
      shift.stopAnimation();
      now.current = 0;
      shift.setValue(0);
      setShownAt(to);
    };

    if (at >= 0 && !queue[shownAt]) {
      adopt(at);
      return;
    }
    if (at < 0 || at === shownAt) {
      if (at === shownAt) {
        clear();
        asked.current = null;
      }
      return;
    }
    if (asked.current === null) {
      adopt(at);
      return;
    }
    if (patience.current) return;
    patience.current = setTimeout(() => {
      patience.current = null;
      asked.current = null;
      adopt(live.current.at);
    }, PATIENCE_MS);
  }, [at, shownAt, queue, shift]);

  useEffect(
    () => () => {
      if (patience.current) clearTimeout(patience.current);
    },
    []
  );

  const behindAt = step(shownAt, -1, queue, wraps);
  const aheadAt = step(shownAt, 1, queue, wraps);

  /*
    Only the middle card is for a screen reader. The two either side are
    clipped out of sight until a finger brings one in, and a reader that found
    one would announce the track before or after as though it were playing.
  */
  const keyOf = (index: number, spare: string) => (index >= 0 && queue[index] ? `q${index}` : spare);
  // A queue of two going round has the same song either side: the one behind
  // then goes by its side's name, and the one ahead keeps its own.
  const hereKey = keyOf(shownAt, 'here');
  const aheadKey = keyOf(aheadAt, 'after');
  const behindKey = [hereKey, aheadKey].includes(keyOf(behindAt, 'before')) ? 'before' : keyOf(behindAt, 'before');
  const slot = (index: number, key: string, shown: boolean) => (
    <View
      key={key}
      /*
        Always a view of its own. Left to React Native, the card in the
        middle, which a screen reader may read, was folded into its parent,
        and the two either side, which it may not, were not: so each move of
        the strip took a card's view away or made one, while moving it. With
        several moves waiting to be drawn at once — songs that changed while
        the app was behind the screen — the two went out of step, and the
        next move asked for a view that had been taken away, which closed
        the app.
      */
      collapsable={false}
      /*
        And a little room at its far end, so that nothing of it reaches its
        edge: the card before sits just outside the frame, and the end of a
        long name on it, rounded to the pixel, was a sliver of white at the
        foot bar's very edge (11 Dec, Kayra).
      */
      style={[{ width }, reversed ? { paddingLeft: SPACE.xs } : { paddingRight: SPACE.xs }, bleed > 0 && (reversed ? { paddingRight: bleed } : { paddingLeft: bleed })]}
      importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}>
      {index >= 0 && queue[index] ? renderTrack(queue[index]) : null}
    </View>
  );

  const strip = (
    <Animated.View
      style={[
        styles.strip,
        // A card either side of the middle one, drawn outside the frame and
        // clipped by it until the finger brings one in. The offset is layout
        // rather than animation so the transform stays a single translation
        // the native driver can run on its own thread.
        { width: width * 3, marginLeft: -width, transform: [{ translateX: shift }] },
      ]}
      {...pan.panHandlers}>
      {slot(behindAt, behindKey, false)}
      {slot(shownAt, hereKey, true)}
      {slot(aheadAt, aheadKey === hereKey ? 'after' : aheadKey, false)}
    </Animated.View>
  );
  const reach = bleed > 0 ? (reversed ? { marginRight: -bleed } : { marginLeft: -bleed }) : null;
  const measure = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  if (fade <= 0) {
    return (
      <View style={[styles.frame, style, reach]} onLayout={measure}>
        {strip}
      </View>
    );
  }
  /*
    Faded at its far end: the frame inside the fade, in the run of what the
    fade holds, so that the fade is as tall as the songs in it. Laid over it
    instead, the fade had no height of its own but the bar's, and the foot of
    a cover and of the line under the name was cut off (27 Nov, Kayra).
  */
  const share = width > 0 ? Math.min(1, fade / width) : 0;
  return (
    <Faded
      across
      from={reversed ? 0 : 1}
      to={reversed ? 1 : 0}
      start={reversed ? 0 : 1 - share}
      till={reversed ? share : 1}
      style={[style, reach]}
      onLayout={measure}>
      <View style={styles.frame}>{strip}</View>
    </Faded>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
  strip: { flexDirection: 'row' },
});
