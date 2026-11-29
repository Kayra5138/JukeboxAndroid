import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Animated, PanResponder, type View } from 'react-native';

import JukeboxAudio from '../../modules/jukebox-audio/index.ts';
import { useT } from '../lib/i18n/index';
import { playerPositionNow } from '../lib/player/PlayerProvider';
import { placeAt } from '../lib/player/barPull';
import { haptic } from '../lib/ui/haptics';
import { motionReduced, unlessStill } from '../lib/ui/motion';
import type { MiniSwipe } from '../lib/ui/miniPlayer';
import { durationLabel } from '../lib/youtube/types';

/** What the bar shows while it is being pulled: how far along, and what that is in words. */
export type Pulled = { share: number; said: string };

/** How far sideways a finger goes before the pull is the bar's, and how much straighter than up or down: as the strip's (`TrackStrip`). */
const CLAIM = 14;
const STRAIGHTNESS = 1.6;

/**
 * Pulling the bar of what is playing sideways, where it is set to go through
 * the song or to set the volume (`miniSwipe`, 27 Nov, Kayra); the song before
 * or after is the strip's own (`TrackStrip`). Through the song, the place is
 * where the finger is along the whole bar [bar] (`barPull.ts`), only shown as
 * it goes and gone to when it is lifted; the volume is set as it goes, a
 * bar's width for all of it. [pulled] is what to show meanwhile, null the rest of the time.
 */
export function useBarSwipe(does: MiniSwipe, seekTo: (seconds: number) => void, bar: RefObject<View | null>) {
  const t = useT();
  const [pulled, setPulled] = useState<Pulled | null>(null);
  const live = useRef<Live>({ does, seekTo, t, width: 0 });
  // What the pull reads as it goes, kept up to date for handlers made once.
  useLayoutEffect(() => {
    live.current.does = does;
    live.current.seekTo = seekTo;
    live.current.t = t;
  }, [does, seekTo, t]);

  /** Where the pull began and is now: seconds in the song, or a step of the volume; out of all there are; and the finger's way so far. */
  const run = useRef<Run>({ at: 0, most: 0, lastDx: 0, lastStep: -1, timer: null, left: 0, across: 0 });
  // How much of the line under the name is seen: faded out and in again as what a pull said goes.
  const [seen] = useState(() => new Animated.Value(1));

  // Made once the bar is up, which is before any finger can come to it: they read what the pull holds as they are called, never as the bar is drawn.
  const [handlers, setHandlers] = useState<ReturnType<typeof pullHandlers> | null>(null);
  useEffect(() => {
    setHandlers(pullHandlers(live, run, setPulled, seen, bar));
    const held = run.current;
    return () => {
      if (held.timer) clearTimeout(held.timer);
    };
  }, [bar, seen]);

  return {
    pulled,
    /** How much of the line under the name to show: see [letGo]. */
    seen,
    handlers: handlers ?? NO_HANDLERS,
    /** The bar's width, for a pull of the volume to be measured against. */
    onWidth: (width: number) => {
      live.current.width = width;
    },
  };
}

const NO_HANDLERS = {};

type Live = { does: MiniSwipe; seekTo: (seconds: number) => void; t: ReturnType<typeof useT>; width: number };
type Run = {
  at: number;
  most: number;
  lastDx: number;
  lastStep: number;
  timer: ReturnType<typeof setTimeout> | null;
  /** The whole bar's left edge on the screen and its width, measured as each pull begins. */
  left: number;
  across: number;
};

/** How long what a pull said stays once let go, and how long it takes to fade and the line under the name to come back. */
const LINGER_MS = 1000;
const FADE_MS = 220;

/** The handlers of a pull of the bar ([useBarSwipe]), reading [live] and keeping where it is in [run]. */
function pullHandlers(
  live: RefObject<Live>,
  run: RefObject<Run>,
  setPulled: (pulled: Pulled | null) => void,
  seen: Animated.Value,
  bar: RefObject<View | null>
) {
  /** A pull begun again before what the last said has gone: it stays, wholly seen. */
  const stay = () => {
    if (run.current.timer) clearTimeout(run.current.timer);
    run.current.timer = null;
    seen.stopAnimation();
    seen.setValue(1);
  };
  /*
    Let go: what it said stays a second, then fades, and the line it stood in
    for comes back in its place (27 Nov, Kayra). Held still, it is simply
    there again after the second.
  */
  const letGo = () => {
    stay();
    run.current.timer = setTimeout(() => {
      run.current.timer = null;
      const back = () => {
        setPulled(null);
        unlessStill(Animated.timing(seen, { toValue: 1, duration: FADE_MS, useNativeDriver: true }), seen, 1);
      };
      if (motionReduced()) back();
      else Animated.timing(seen, { toValue: 0, duration: FADE_MS, useNativeDriver: true }).start(({ finished }) => finished && back());
    }, LINGER_MS);
  };
  const show = (value: number) => {
    const { does: what, t: words } = live.current;
    if (what === 'seek') setPulled({ share: run.current.most > 0 ? value / run.current.most : 0, said: `${durationLabel(value)} / ${durationLabel(run.current.most)}` });
    else setPulled({ share: run.current.most > 0 ? value / run.current.most : 0, said: words.player.bar.volume(words.format.percent(Math.round(run.current.most > 0 ? (value / run.current.most) * 100 : 0))) });
  };
  return PanResponder.create({
    onMoveShouldSetPanResponder: (_event, gesture) => {
      const what = live.current.does;
      if (what !== 'seek' && what !== 'volume') return false;
      const across = Math.abs(gesture.dx);
      return across >= CLAIM && across >= Math.abs(gesture.dy) * STRAIGHTNESS;
    },
    onPanResponderGrant: () => {
      stay();
      run.current.lastDx = 0;
      if (live.current.does === 'seek') {
        const place = playerPositionNow();
        run.current.at = place.positionSec;
        run.current.most = place.durationSec;
        run.current.across = 0;
        bar.current?.measureInWindow((x, _y, width) => {
          run.current.left = x;
          run.current.across = width;
        });
      } else {
        const [step, steps] = JukeboxAudio.musicVolume?.() ?? [0, 0];
        run.current.at = step;
        run.current.most = steps;
        run.current.lastStep = step;
      }
      haptic('player', 'tick');
      show(run.current.at);
    },
    // Held once it is the bar's: given back half way, the place shown would be left standing.
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_event, gesture) => {
      const step = gesture.dx - run.current.lastDx;
      run.current.lastDx = gesture.dx;
      if (live.current.does === 'seek') {
        // Points a second: the gesture's own speed is in points a millisecond.
        // Where the finger is along the whole bar, once it is measured.
        const { left, across } = run.current;
        if (across > 0) run.current.at = placeAt(gesture.moveX, left, across, run.current.most);
      } else {
        // A bar's width for all of the volume.
        const width = live.current.width;
        run.current.at = Math.max(0, Math.min(run.current.most, run.current.at + (width > 0 ? (step / width) * run.current.most : 0)));
        const rounded = Math.round(run.current.at);
        if (rounded !== run.current.lastStep) {
          run.current.lastStep = rounded;
          JukeboxAudio.setMusicVolume?.(rounded);
        }
      }
      show(live.current.does === 'volume' ? Math.round(run.current.at) : run.current.at);
    },
    onPanResponderRelease: () => {
      if (live.current.does === 'seek' && run.current.most > 0) {
        haptic('player', 'tick');
        live.current.seekTo(run.current.at);
      }
      letGo();
    },
    onPanResponderTerminate: () => letGo(),
  }).panHandlers;
}
