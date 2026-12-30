import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LEADING, SPACE, TYPE, TOUCH } from '../lib/theme/measures';
import { ProgressBar } from './ProgressBar';
import { usePathname, useRouter } from 'expo-router';
import { Animated, AppState, Easing, Keyboard, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBatch } from './downloads/useBatch';
import { useHeardPreview } from './discover/heardPreview';
import { DownloadIcon } from './Icons';
import { NOW_PLAYING_WIDTH, nowPlayingHeight } from './NowPlayingBar';
import { Pressable } from './Pressable';
import { railWidth, tabBarHeight } from './TabBar';
import { useTabBarLaid } from './UnderBars';
import { useT } from '../lib/i18n/index';
import { usePlayerState } from '../lib/player/PlayerProvider';
import { laid, makeStyles, outlined, useColours, usePressed } from '../lib/theme/index';
import { useSheetOpen } from '../lib/theme/Veil';
import { usePlayerUp } from '../lib/player/playerUp';
import { FLOATING_MARGIN } from '../lib/ui/miniPlayer';
import { useFloats, useMiniFloats } from '../lib/ui/floatingBars';
import { useSteadyShown } from '../lib/ui/steadyShown';
import { downloadsLookedAt, setDownloadsButtonPlace, useDownloadsButtonPlace, useDownloadsButtonWanted } from '../lib/ui/downloadsButton';
import { landing } from '../lib/ui/buttonPlace';
import { announce } from '../lib/ui/announce';
import { haptic } from '../lib/ui/haptics';
import { useLandscape } from '../lib/ui/layout';
import { motionReduced, useMotionReduced } from '../lib/ui/motion';
import { useDownloads } from '../lib/youtube/DownloadsProvider';
import { namesOf, type Batch } from '../lib/youtube/queueView';
import { statusLabel } from '../lib/youtube/types';
import { useBack } from '../lib/ui/back';
import { Chevron } from './settings/rows';

/** Across the button, which is a finger's width and no more. */
const SIZE = 48;
/** How thick the ring round it is, that fills as the download goes. */
const RING = 3;
/** How far it keeps from an edge of the screen, and from whatever it sits above. */
/** How far what floats along the foot keeps from the edges: this button, and what lies beside it (`Snack`). */
export const FLOAT_MARGIN = 14;
const MARGIN = FLOAT_MARGIN;
/** How far above the bars along the foot it stands: as far as the bar of what is playing floats above the tab bar. */
const ABOVE = FLOATING_MARGIN;
/** How long it is held before it can be moved. */
const HOLD_MS = 350;
/** How long it takes to go to its side once let go. */
const SETTLE_MS = 180;

/**
 * Where the button would be in the way: the game, which is the whole screen
 * and played with both thumbs, and the downloads' own screen, which says
 * everything the button does.
 */
const NOT_HERE = new Set(['/tiles', '/dj', '/downloads']);

/**
 * A round button that floats over the app while something is being
 * downloaded, for somebody who would like to see how it is going without
 * leaving what they are doing.
 *
 * On unless switched off in Settings, and there at all only while there is
 * something to say: a download under way or waiting, or a run of them that
 * ended in the last few minutes. With nothing to say it is not drawn dimmed
 * or small. It is not drawn.
 *
 * In two parts so that, switched off, it is the first part and nothing
 * else: nothing here then listens to the downloads, the player or the
 * keyboard.
 */
export function DownloadsButton() {
  return useDownloadsButtonWanted() ? <Watching /> : null;
}

function Watching() {
  const batch = useBatch();
  const pathname = usePathname();
  const typing = useKeyboardUp();
  /*
    A sheet a screen lays over itself is under this, which is over the whole
    navigator, and a button floating on a dialog is a button in the wrong
    place. So it steps aside for any sheet at all.
  */
  const sheet = useSheetOpen();

  /*
    Said aloud when a run of downloads comes to an end, with how it went. The
    button's ring and its tick say so to the eye, wherever it is; a screen
    reader's user would otherwise only find out by going to look. Here and not
    in the button itself, which is made afresh on each screen and steps aside
    for the keyboard, and would miss the moment or say it twice.
  */
  const t = useT();
  const left = batch.underWay + batch.waiting;
  const hadLeft = useRef(left);
  useEffect(() => {
    if (hadLeft.current > 0 && left === 0 && batch.total > 0) {
      const said = t.downloads.button;
      announce(
        [said.allDone, said.done(batch.done), batch.failed > 0 ? said.failed(batch.failed) : null]
          .filter(Boolean)
          .join(', ')
      );
      // Felt only with the app in front: a phone buzzing in a pocket for a
      // download nobody is watching is not an answer to anything.
      // Nor for a run that only ended because it was cancelled, which was felt as it was cancelled.
      if (AppState.currentState === 'active' && batch.done + batch.failed > 0) {
        haptic('results', batch.failed > 0 ? 'reject' : 'confirm');
      }
    }
    hadLeft.current = left;
  }, [left, batch.done, batch.failed, batch.total, t]);

  /*
    Kept from blinking (`useSteadyShown`): a download over in a moment, as
    Discover's own often are, is never shown, and the button once there
    stays a few seconds; drawn meanwhile with the last downloads it had.
  */
  const { drawn, opacity } = useSteadyShown(batch.total > 0);
  const [kept, setKept] = useState(batch);
  if (batch.total > 0 && batch !== kept) setKept(batch);
  if (!drawn || typing || sheet || NOT_HERE.has(pathname)) return null;
  // Made afresh for each screen, so that a bubble left open on one is not
  // found open on the next.
  return <Floating key={pathname} batch={batch.total > 0 ? batch : kept} pathname={pathname} opacity={opacity} />;
}

function Floating({ batch, pathname, opacity }: { batch: Batch; pathname: string; opacity: Animated.Value }) {
  const { paused } = useDownloads();
  const t = useT();
  const c = useColours();
  const styles = useStyles();
  const pressed = usePressed();
  const router = useRouter();
  const foot = useSpot(pathname);
  const place = useDownloadsButtonPlace();
  const insets = useSafeAreaInsets();
  const landscape = useLandscape();
  const { width, height } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  /*
    Where it stands: against the side it was put at, as high over its place
    at the foot as it was put, and never higher than under the clock with the
    whole of it in sight, whatever the screen has been turned to since.
  */
  const railFloats = useFloats().tabs;
  const leftEdge = (landscape ? railWidth(insets.left, railFloats) : insets.left) + MARGIN;
  const rightEdge = width - foot.right - SIZE;
  const highest = Math.max(0, height - insets.top - MARGIN - SIZE - foot.bottom);
  const up = Math.min(place.up, highest);
  const spot = place.side === 'right' ? { right: foot.right, bottom: foot.bottom + up } : { left: leftEdge, bottom: foot.bottom + up };
  // The bubble on its side, and over it while there is room above, under it once it stands high.
  const over = foot.bottom + up + SIZE / 2 < height / 2;

  /*
    Held, it comes up off the screen and goes where the finger takes it; let
    go, it goes to the nearer side, at that height (`landing`), and is kept
    there. A touch is still a touch, and a finger moving off it before it is
    held is not taken.
  */
  const [drag] = useState(() => new Animated.ValueXY());
  const [held, setHeld] = useState(false);
  const move = Gesture.Pan()
    .runOnJS(true)
    .activateAfterLongPress(HOLD_MS)
    .onStart(() => {
      // Lifted to be dragged, as a row is.
      haptic('holds', 'lift');
      setOpen(false);
      setHeld(true);
    })
    .onUpdate((event) => drag.setValue({ x: event.translationX, y: event.translationY }))
    .onEnd((event) => {
      const to = landing({ from: { side: place.side, up }, leftEdge, rightEdge, size: SIZE, width, dx: event.translationX, dy: event.translationY, highest, catchAt: SIZE / 2 });
      const startX = place.side === 'right' ? rightEdge : leftEdge;
      const endX = to.side === 'right' ? rightEdge : leftEdge;
      haptic('choices', 'tick');
      Animated.timing(drag, {
        toValue: { x: endX - startX, y: up - to.up },
        duration: motionReduced() ? 0 : SETTLE_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        if (to.side === place.side && to.up === up) drag.setValue({ x: 0, y: 0 });
        else setDownloadsButtonPlace(to);
      });
    })
    .onFinalize(() => setHeld(false));
  // Drawn at its new place, it is no longer moved from the old one.
  useLayoutEffect(() => {
    drag.setValue({ x: 0, y: 0 });
  }, [drag, place.side, up]);
  const said = t.downloads.button;

  const left = batch.underWay + batch.waiting;
  const finished = left === 0;
  const moving = batch.underWay > 0 && !paused;
  // Not under the player, which covers it: a frame drawn under the player for each of its own, and blurred again in glass.
  const playerUp = usePlayerUp();
  const drift = useDrift(moving && !playerUp);

  useBack(open, () => setOpen(false));

  const current = batch.current;
  const state = t.downloads.short(batch.underWay, batch.waiting, paused) || (finished ? said.finished : '');
  // Full once there is nothing left, which is the ring's way of saying so.
  const progress = finished ? 100 : (current?.progress ?? 0);
  /*
    One small mark on its shoulder: a tick when the run is over, an
    exclamation mark where any of it failed, and otherwise how many are left
    — said only when that is more than the one the ring is already showing.
    The exclamation mark is for a failure nobody has looked at. Once the
    bubble or the queue's screen has been opened it has said what it had to,
    and a run with a failure in it gets no tick either.
  */
  const alarmed = batch.unseen > 0;
  const badge = finished
    ? alarmed ? '!' : batch.failed > 0 ? null : '✓'
    : left > 1 ? (left > 99 ? '99+' : String(left)) : null;

  /*
    Looked at when the bubble is shut again, and not when it is opened: a run
    that has ended and been looked at is no longer spoken of, and saying so
    as the bubble opened would take the button away from under it.
  */
  useEffect(() => {
    if (!open) return;
    return downloadsLookedAt;
  }, [open]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {open ? (
        <>
          {/*
            Clear, and the whole screen: a touch anywhere else closes the
            bubble. Not a veil. This is a glance at a number, and the app
            behind it should look exactly as it did.
          */}
          <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={() => setOpen(false)} />
          <View
            style={[
              styles.bubble,
              place.side === 'right' ? { right: foot.right } : { left: leftEdge },
              over ? { bottom: spot.bottom + SIZE + 10 } : { top: height - spot.bottom + 10 },
              { width: Math.min(288, width - (place.side === 'right' ? foot.right : leftEdge) - 16) },
            ]}>
            <Text style={styles.heading}>{t.format.upper(said.heading)}</Text>
            {current ? (
              <View style={styles.current}>
                <Text style={styles.title} numberOfLines={2}>
                  {namesOf(current).title}
                </Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {statusLabel(current, t)}
                </Text>
                <ProgressBar value={current.progress / 100} style={styles.track} />
              </View>
            ) : (
              <Text style={styles.title}>{paused ? said.paused : finished ? said.allDone : said.idle}</Text>
            )}
            {/* Of this run only: how many it has left, and how the rest of it went. */}
            <View style={styles.counts}>
              {batch.waiting > 0 ? <Text style={styles.count}>{said.waiting(batch.waiting)}</Text> : null}
              <Text style={styles.count}>{said.done(batch.done)}</Text>
              {batch.failed > 0 ? <Text style={styles.countBad}>{said.failed(batch.failed)}</Text> : null}
            </View>
            <Pressable
              android_ripple={pressed}
              accessibilityRole="link"
              style={styles.open}
              onPress={() => {
                setOpen(false);
                router.push('/downloads');
              }}>
              <Text style={styles.openLabel}>{said.open}</Text>
              <Chevron />
            </Pressable>
          </View>
        </>
      ) : null}

      <GestureDetector gesture={move}>
      <Animated.View
        style={[
          styles.spot,
          spot,
          { opacity },
          held && styles.held,
          { transform: [...drag.getTranslateTransform(), { scale: held ? 1.12 : 1 }] },
        ]}>
        <Pressable
          android_ripple={pressed}
          accessibilityRole="button"
          // With what failed, where anything did: the badge's exclamation mark
          // is the only other place that says so.
          accessibilityLabel={said.label(
            [state, batch.failed > 0 ? said.failed(batch.failed) : null].filter(Boolean).join(', ')
          )}
          accessibilityState={{ expanded: open }}
          style={styles.button}
          onPress={() => setOpen(!open)}>
          <Ring progress={progress} colour={c.accent} track={c.borderStrong} />
          <DownloadIcon size={22} color={c.text} arrow={drift} />
        </Pressable>
        {badge ? (
          // Already in what the button is called, for a screen reader.
          <View style={styles.badge} pointerEvents="none" importantForAccessibility="no-hide-descendants">
            <Text
              allowFontScaling={false}
              style={finished ? (alarmed ? styles.badgeBad : styles.badgeGood) : styles.badgeText}>
              {badge}
            </Text>
          </View>
        ) : null}
      </Animated.View>
      </GestureDetector>
    </View>
  );
}

/**
 * Where the button goes: the bottom right, in a part of the screen nothing
 * else has, which depends on which screen it is and which way up.
 *
 * Upright it sits above whatever is along the bottom there — the tab bar
 * under the five tabs, and the bar of what is playing on the screens that
 * have one, while anything is playing — and above the strip the phone keeps
 * for its own gestures. Sideways both of those have moved to the sides: the
 * tabs are a rail down the left, nowhere near, and the player is a panel
 * down the right that the button stays to the left of.
 *
 * Worked out from the sizes those two say they are and not measured from
 * them, because this is drawn over the navigator and they inside its
 * screens, and neither can see the other.
 */
export function useSpot(pathname: string): { right: number; bottom: number } {
  const insets = useSafeAreaInsets();
  const laid = useTabBarLaid();
  const landscape = useLandscape();
  const { fontScale } = useWindowDimensions();
  // A preview has the bar too, with nothing in the player: see `useHeardPreview`.
  const previewing = useHeardPreview() != null;
  const floating = useMiniFloats();
  // Every page of every tab has the bar beside it (see the tabs' layout); the game is not in a tab.
  const playing = (usePlayerState().current != null || previewing) && pathname !== '/tiles';
  if (landscape) {
    return {
      // The panel reaches the edge of the glass itself, cutout and all.
      right: (playing ? NOW_PLAYING_WIDTH + (floating ? FLOATING_MARGIN * 2 : 0) : insets.right) + MARGIN,
      bottom: insets.bottom + MARGIN,
    };
  }
  /*
    The tab bar as it was laid out, the bar of what is playing on it and all,
    once it has been: a sum of their parts was a finger's width more than
    they are, and the button stood that far above the bar (24 Nov, Kayra).
    Before then, that sum. The tab bar is along the foot of every page it is
    shown over: each is opened inside a tab.
  */
  const worked =
    insets.bottom +
    tabBarHeight(fontScale) +
    // Floating, the bar stands that much clear of the tab bar (`ui/miniPlayer.ts`).
    (playing ? nowPlayingHeight(fontScale) + (floating ? FLOATING_MARGIN : 0) : 0);
  return {
    right: insets.right + MARGIN,
    bottom: (laid > 0 ? laid : worked) + ABOVE,
  };
}

/** Whether the keyboard is up, when the bottom of the screen is the last place for anything else. */
function useKeyboardUp(): boolean {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setUp(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setUp(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return up;
}

/** One trip of the arrow towards the tray, in milliseconds. Slow: it is to be noticed, not watched. */
const DRIFT_MS = 1500;

/**
 * The arrow's small movement while something is being fetched: it comes
 * down a few points towards the tray, fades as it gets there, and starts
 * again from the top.
 *
 * Run by the phone and not from here — nothing on this side is done a frame
 * at a time — and not run at all when it is paused, when everything has
 * finished, or when Settings has asked for the decoration to hold still.
 * The ring says the same thing without moving.
 *
 * The setting is watched: the button stands over every screen, and is
 * drawn afresh for none of them.
 */
function useDrift(moving: boolean) {
  // Watched, so that holding the decoration still stops a drift already going: a batch can run for hours.
  const still = useMotionReduced();
  const [along] = useState(() => new Animated.Value(0));
  const [style] = useState(() => ({
    opacity: along.interpolate({ inputRange: [0, 0.2, 0.7, 1], outputRange: [0, 1, 1, 0] }),
    transform: [{ translateY: along.interpolate({ inputRange: [0, 1], outputRange: [-3, 3] }) }],
  }));
  useEffect(() => {
    if (!moving || still) {
      // At rest in the middle of its travel, where it is fully drawn.
      along.setValue(0.5);
      return;
    }
    along.setValue(0);
    const loop = Animated.loop(
      Animated.timing(along, { toValue: 1, duration: DRIFT_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [moving, still, along]);
  return style;
}

/**
 * A ring that fills clockwise from the top, drawn from plain views.
 *
 * Two half-rings, each turning behind a window the shape of the other half
 * of the circle: the first swings into the right-hand window over the first
 * half of the download and the second into the left-hand one over the rest.
 * It is turned once a second, when the download is read, so the turning is
 * a style and not an animation.
 */
function Ring({ progress, colour, track }: { progress: number; colour: string; track: string }) {
  const angle = Math.min(Math.max(progress, 0), 100) * 3.6;
  const half = SIZE / 2;
  const ring = { width: SIZE, height: SIZE, borderRadius: half, borderWidth: RING };
  return (
    <View pointerEvents="none" style={ringStyles.frame}>
      <View style={[ring, { borderColor: track }]} />
      {/* Not drawn at all at nought: an edge exactly on the window's own is a hairline of colour. */}
      {angle > 0 ? (
        <View style={[ringStyles.window, { left: half }]}>
          <View style={[ringStyles.turning, { left: -half, transform: [{ rotate: `${Math.min(angle, 180)}deg` }] }]}>
            <View style={ringStyles.half}>
              <View style={[ring, { borderColor: colour }]} />
            </View>
          </View>
        </View>
      ) : null}
      {angle > 180 ? (
        <View style={[ringStyles.window, { left: 0 }]}>
          <View style={[ringStyles.turning, { left: 0, transform: [{ rotate: `${angle - 180}deg` }] }]}>
            <View style={[ringStyles.half, { marginLeft: half }]}>
              <View style={[ring, { borderColor: colour, marginLeft: -half }]} />
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const ringStyles = StyleSheet.create({
  frame: { position: 'absolute', top: 0, left: 0, width: SIZE, height: SIZE },
  window: { position: 'absolute', top: 0, width: SIZE / 2, height: SIZE, overflow: 'hidden' },
  turning: { position: 'absolute', top: 0, width: SIZE, height: SIZE },
  half: { width: SIZE / 2, height: SIZE, overflow: 'hidden' },
});

const useStyles = makeStyles((c) => {
  /*
    Flat colours, whatever the theme writes its surfaces in. Both of these
    lie over a list that goes on scrolling underneath, and through a fill of
    glass the list would be read through the button and the bubble's words.
  */
  const ground = laid(c.surface, c.bg);
  const raised = laid(c.surfaceRaised, c.bg);
  return StyleSheet.create({
    spot: { position: 'absolute', width: SIZE, height: SIZE },
    // Lifted off the screen while it is held.
    held: { elevation: 8 },
    button: {
      width: SIZE,
      height: SIZE,
      borderRadius: SIZE / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: raised,
    },
    badge: {
      position: 'absolute',
      top: -4,
      right: -4,
      minWidth: 20,
      height: 20,
      paddingHorizontal: SPACE.xs,
      borderRadius: c.radius.control,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: ground,
      borderWidth: 1,
      borderColor: c.borderStrong,
    },
    badgeText: { color: c.text, fontSize: TYPE.label, fontWeight: '700', fontVariant: ['tabular-nums'] },
    badgeGood: { color: c.success, fontSize: TYPE.label, fontWeight: '700' },
    badgeBad: { color: c.danger, fontSize: TYPE.hint, fontWeight: '700' },

    bubble: {
      position: 'absolute',
      backgroundColor: ground,
      borderRadius: c.radius.card,
      paddingTop: SPACE.m,
      paddingHorizontal: SPACE.l,
      paddingBottom: SPACE.xs,
      gap: SPACE.s,
      ...outlined(c),
    },
    heading: { color: c.textFaint, fontSize: TYPE.label, fontWeight: '600', letterSpacing: 0.8 },
    current: { gap: SPACE.xxs },
    title: { color: c.text, fontSize: TYPE.body, lineHeight: LEADING.body },
    muted: { color: c.textMuted, fontSize: TYPE.hint, lineHeight: LEADING.hint },
    track: { marginTop: SPACE.xs },
    counts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACE.m, rowGap: SPACE.xxs },
    count: { color: c.textSecondary, fontSize: TYPE.small, fontVariant: ['tabular-nums'] },
    countBad: { color: c.danger, fontSize: TYPE.small, fontVariant: ['tabular-nums'] },
    open: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: TOUCH.normal,
      marginHorizontal: -SPACE.s,
      paddingHorizontal: SPACE.s,
      borderRadius: c.radius.control,
    },
    openLabel: { color: c.text, fontSize: TYPE.small, fontWeight: '500' },
  });
});
