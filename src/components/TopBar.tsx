import { Children, useCallback, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { Animated, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ControlBar, OnPane } from './ControlBar';
import { BarGlass, LensScope, PANE_ROOM, PaneLight, paneEdge, paneRadius, useOwnScene } from './Frosted';
import { usePageSides } from './NowPlayingBar';
import { TopFade, topGlass, useLaidOver } from './UnderBars';
import { CONTROL, PAGE, SPACE } from '../lib/theme/measures';
import { edgesAt } from '../lib/theme/effects';
import { makeStyles, outlineWidth, useColours, withAlpha } from '../lib/theme/index';
import { useFloats } from '../lib/ui/floatingBars';
import { useLandscape } from '../lib/ui/layout';
import { barOut, bringBarBack, noteBarRoom, topAutoHide, topHidden } from '../lib/ui/topHide';

/**
 * The bar along the top of a tab's own page, held there while the page
 * scrolls under it: the lists', the stats', Settings'. Its rows are a
 * [ControlBar], every control on it one height and the rows one distance
 * apart, and it runs on up behind the phone's clock. In a theme of glass it
 * is laid over the page, which is seen out of focus through it; in any other
 * it takes its own room above it. The library's and Search's bars are the
 * same thing (24 November 2026, Kayra); the library's has lines under its
 * controls that are not controls ([after]: how much there is, what is ticked),
 * is laid tighter over the rack ([tight]), and is in a screen that keeps its
 * own sides ([sided] false).
 *
 *     const bar = useTopBar();
 *     <GlassScene scene={bar.scene}>
 *       <TopBar bar={bar}>{rows}</TopBar>
 *       <BlurArea>… a scroller whose top is `bar.room` …</BlurArea>
 *     </GlassScene>
 */
export function useTopBar() {
  // Laid over the list where glass, and wherever it floats, in any theme (`useTopLaidOver`).
  const top = useLaidOver({ floats: 'top' });
  // What scrolls under it, out of focus behind it: see `Frosted`.
  const scene = useOwnScene();
  return {
    top,
    scene,
    /** Where what scrolls under it begins: under the bar where it is laid over the page, a little room in either case. */
    room: (top.laid ? top.height : 0) + SPACE.m,
  };
}

/**
 * The bar going out of the way as the list under it is scrolled down, and
 * back when it is pulled back quickly or comes back to its top, where that
 * is turned on (`topHide.ts`): slid up with the list, point for point, with
 * no fading (2 Dec, Kayra), on the phone's own thread, nothing laid out
 * again for it. While it
 * is out of the way a faint fade of the page's colour stands behind the
 * clock, so that the clock is read over what scrolls up under it; sideways
 * the clock has a strip of its own. All there again whenever its tab or
 * page is come back to.
 */
function useHiding(height: number) {
  const c = useColours();
  const on = topAutoHide.useOn();
  const gone = useSyncExternalStore(topHidden.subscribe, topHidden.get) && on;
  const landscape = useLandscape();
  const clock = useSafeAreaInsets().top;
  /*
    The height the lists go by is the open tab's bar's alone: every tab's bar
    is laid out, and each wrote its own, so that a tab with a short bar
    (Settings', one pane) left the library's, two panes, only part of the way
    out of the way and stuck there (2 Dec, Kayra).
  */
  const focused = useIsFocused();
  useEffect(() => {
    if (on && focused) noteBarRoom(height);
  }, [on, focused, height]);
  useFocusEffect(
    useCallback(() => {
      bringBarBack();
    }, [])
  );
  if (!on) return { style: null, veil: null, gone: false };
  const room = Math.max(height, 1);
  return {
    gone,
    style: {
      transform: [{ translateY: barOut.interpolate({ inputRange: [0, room], outputRange: [0, -room], extrapolate: 'clamp' as const }) }],
    },
    veil: landscape ? null : (
      <Animated.View
        pointerEvents="none"
        style={[
          clockVeil.veil,
          {
            height: clock + SPACE.s,
            opacity: barOut.interpolate({ inputRange: [0, room], outputRange: [0, 1], extrapolate: 'clamp' }),
            experimental_backgroundImage: `linear-gradient(180deg, ${withAlpha(c.bg, 0.5)} 0%, ${withAlpha(c.bg, 0)} 100%)`,
            ...edgesAt(0),
          },
        ]}
      />
    ),
  };
}

const clockVeil = StyleSheet.create({ veil: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 } });

export function TopBar({
  bar,
  after,
  tight = false,
  sided = true,
  onLayout,
  children,
}: {
  bar: ReturnType<typeof useTopBar>;
  /** Lines under the controls that are not controls, a little further apart. */
  after?: ReactNode;
  /** Less room under it. */
  tight?: boolean;
  /** Whether it keeps clear of the phone's sides itself: not where the screen it is in does. */
  sided?: boolean;
  /** In place of its own measuring, for a screen that wants the height as well (which then measures for it). */
  onLayout?: (event: LayoutChangeEvent) => void;
  children: ReactNode;
}) {
  const styles = useStyles();
  // Behind the clock upright; sideways the strip across the top keeps it, and this is the little room under it.
  const clock = useSafeAreaInsets().top;
  const pageSides = usePageSides();
  const sides = sided ? pageSides : NO_SIDES;
  // All the bars or none, or as set apart: see `useFloats`.
  const { top: floating, topMerged: merged } = useFloats();
  const rows = Children.toArray(children);
  // Sideways, rows side by side, and two panes side by side too.
  const landscape = useLandscape();
  // Sideways, the shares of the one row: each row, and the lines under them as one more, in the middle of theirs.
  const shares = after != null ? [...rows, <View key="after" style={styles.afterShare}>{after}</View>] : rows;
  const hiding = useHiding(bar.top.height);
  const hidingOn = topAutoHide.useOn();
  if (floating) {
    /*
      One pane of glass clear of the edges, under the clock, with all of the
      bar on it -- its controls, and the lines under them that are not
      controls -- rather than each control a bead of its own and those lines
      on a pane apart (26 Nov, Kayra: "everything on the top bar one"). The
      controls on it are no glass of their own, a light fill each
      (`OnPane`). Behind it the top of the screen fades out, so that what
      scrolls up past it goes from sight under the clock (`TopFade`).
    */
    return (
      <>
      {hiding.veil}
      <Animated.View
        pointerEvents={hiding.gone ? 'none' : 'auto'}
        style={[
          styles.bar,
          { paddingTop: clock + SPACE.s, paddingLeft: PAGE.side + sides.left, paddingRight: PAGE.side + sides.right },
          tight && styles.tight,
          bar.top.laid && styles.floatingOver,
          hiding.style,
        ]}
        onLayout={onLayout ?? bar.top.onLayout}>
        <TopFade />
        {landscape ? (
          /*
            Sideways, one row: each of its rows and the lines under them a
            share of it side by side, on one pane or each on its own, every one
            as tall as the others (26 Nov, Kayra: "all the bars the same
            height"); under one another, the share with the lines under it
            stood taller than the rest.
          */
          merged ? (
            <Pane bar={bar} style={styles.paneAcross}>
              {shares}
            </Pane>
          ) : (
            <View style={[styles.panes, styles.panesAcross]}>
              {shares.map((share, at) => (
                <Pane key={at} bar={bar} style={[styles.paneShare, styles.paneAcross]}>
                  {share}
                </Pane>
              ))}
            </View>
          )
        ) : merged ? (
          <Pane bar={bar} after={after}>
            {children}
          </Pane>
        ) : (
          /*
            Set apart, two panes a row apart: the first row, the tabs, on one,
            and the rest with the lines under them on another (26 Nov, Kayra).
          */
          <View style={styles.panes}>
            <Pane bar={bar}>{rows[0]}</Pane>
            {rows.length > 1 || after != null ? (
              <Pane bar={bar} after={after}>
                {rows.slice(1)}
              </Pane>
            ) : null}
          </View>
        )}
      </Animated.View>
      </>
    );
  }
  return (
    <>
    {hiding.veil}
    <Animated.View
      pointerEvents={hiding.gone ? 'none' : 'auto'}
      style={[
        styles.bar,
        { paddingTop: clock + SPACE.s, paddingLeft: PAGE.side + sides.left, paddingRight: PAGE.side + sides.right },
        after != null && styles.withAfter,
        tight && styles.tight,
        bar.top.laid && styles.over,
        hiding.style,
      ]}
      onLayout={onLayout ?? bar.top.onLayout}>
      {/*
        Its back, every bar's (`BarGlass`): the page's own top where bars are
        not glass. Sideways a frame, as the rail and the column of what is
        playing beside it are, edged along its foot as they are along their
        sides (`useTopLaidOver`).
      */}
      {/*
        Going out of the way, it is laid over the page in every theme (`useTopLaidOver`), and in a theme
        that is not glass it has the frame's colour then, the page's own top having nothing of it.
      */}
      <BarGlass
        over={!landscape}
        target={bar.top.laid ? bar.scene.target : null}
        edge="bottom"
        plain={landscape || hidingOn ? 'frame' : 'page'}
      />
      {landscape ? <View pointerEvents="none" style={styles.frameEdge} /> : null}
      {landscape ? (
        <ControlBar across>{shares}</ControlBar>
      ) : (
        <>
          <ControlBar>{children}</ControlBar>
          {after}
        </>
      )}
    </Animated.View>
    </>
  );
}

const NO_SIDES = { left: 0, right: 0 };

/**
 * A pane of the floating top bar: glass round [children], its rows of
 * controls, and [after], the lines under them, the controls on it no glass
 * of their own (`OnPane`).
 */
function Pane({ bar, after, children, style }: { bar: ReturnType<typeof useTopBar>; after?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  // Sideways its rows side by side (`ControlBar` `across`).
  const across = useLandscape();
  return (
    <View style={[styles.pane, after != null && styles.withAfter, style]}>
      {/* Its back, every bar's, bending what is under it where the theme's glass does: see `BarGlass`. */}
      <BarGlass target={bar.scene.target} lens={styles.pane.borderRadius} />
      {/* The light of the theme's glass, over the blur: see `PaneLight`. */}
      <PaneLight radius={styles.pane.borderRadius} />
      {/* The pane's lens, for the glow its writing takes over it (`useControlHalo`). */}
      <LensScope target={bar.scene.target}>
        <OnPane value>
          {/* No rows at all, the second of two panes holding only the lines under them: no room kept for any. */}
          {Children.count(children) > 0 ? <ControlBar across={across}>{children}</ControlBar> : null}
          {/* In from the pane's edge as far as the writing in its controls is. */}
          {after != null ? <View style={styles.after}>{after}</View> : null}
        </OnPane>
      </LensScope>
    </View>
  );
}


const useStyles = makeStyles((c) =>
  StyleSheet.create({
    bar: { paddingBottom: SPACE.m },
    withAfter: { gap: SPACE.m },
    tight: { paddingBottom: SPACE.s },
    over: topGlass(c),
    frameEdge: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      height: Math.max(StyleSheet.hairlineWidth, outlineWidth(c)),
      backgroundColor: c.border,
    },
    // Floating, laid over the list where bars are glass, in no colour of its own.
    floatingOver: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1 },
    /*
      The pane, floating: round its controls by as much as the room inside it
      and its edge, the one curve inside the other at one distance, at every
      step of roundness; its edge the theme's glass's, all round.
    */
    after: { paddingHorizontal: SPACE.s, gap: SPACE.s },
    // Two panes, a row's distance apart.
    panes: { gap: CONTROL.gap },
    panesAcross: { flexDirection: 'row', alignItems: 'stretch' },
    paneShare: { flex: 1, minWidth: 0 },
    // Sideways, as tall as a row of controls and the room round it, whatever it holds.
    paneAcross: { minHeight: CONTROL.height + 2 * PANE_ROOM + 2 * Math.max(StyleSheet.hairlineWidth, outlineWidth(c)), justifyContent: 'center' },
    afterShare: { paddingHorizontal: SPACE.s, gap: SPACE.xs, justifyContent: 'center' },
    pane: {
      borderRadius: paneRadius(c),
      borderWidth: Math.max(StyleSheet.hairlineWidth, outlineWidth(c)),
      borderColor: paneEdge(c),
      borderTopColor: paneEdge(c),
      padding: PANE_ROOM,
      overflow: 'hidden',
    },
  })
);
