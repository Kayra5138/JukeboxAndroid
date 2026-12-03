import { useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';

import { motionReduced } from './motion';

/** How long something must be wanted before it comes: what is over sooner is never drawn. */
const COME_AFTER_MS = 700;
/** How long it stays once it has come, however soon it stops being wanted. */
const STAY_AT_LEAST_MS = 4000;
/** How long it takes to fade in, and out. */
const FADE_MS = 220;

/**
 * Something that floats over the app for as long as it is [wanted], kept
 * from blinking (3 Dec, Kayra: the downloads button came and went in a
 * moment for a download Discover had made on its own). It comes only once
 * it has been wanted for a little while, stays a few seconds at least once
 * it has, and fades in and out rather than being there and gone.
 *
 * [drawn] is whether to draw it at all: still true while it fades out.
 * [opacity] is for the view that is it, run by the phone; held still, it is
 * simply there or not.
 */
export function useSteadyShown(wanted: boolean): { drawn: boolean; opacity: Animated.Value } {
  const [shown, setShown] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const [opacity] = useState(() => new Animated.Value(0));
  const since = useRef(0);

  useEffect(() => {
    if (wanted === shown) return;
    const wait = wanted ? COME_AFTER_MS : Math.max(0, since.current + STAY_AT_LEAST_MS - Date.now());
    const timer = setTimeout(() => {
      if (wanted) since.current = Date.now();
      setShown(wanted);
    }, wait);
    return () => clearTimeout(timer);
  }, [wanted, shown]);

  useEffect(() => {
    if (shown) setDrawn(true);
    if (motionReduced()) {
      opacity.setValue(shown ? 1 : 0);
      if (!shown) setDrawn(false);
      return;
    }
    const fade = Animated.timing(opacity, { toValue: shown ? 1 : 0, duration: FADE_MS, useNativeDriver: true });
    fade.start(({ finished }) => {
      if (finished && !shown) setDrawn(false);
    });
    return () => fade.stop();
  }, [shown, opacity]);

  return { drawn, opacity };
}
