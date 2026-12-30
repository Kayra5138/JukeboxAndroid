import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { SPACE, TYPE } from '../lib/theme/measures';
import { FittedText } from './FittedText';
import { Pressable } from './Pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, outlineWidth, useColours } from '../lib/theme/index';
import type { Colours } from '../lib/theme/tokens';
import { controlMark } from './ControlBar';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { SlidingMark, type MarkPlace } from './SlidingMark';
import { useLandscape } from '../lib/ui/layout';
import { useHiddenTabs } from '../lib/ui/tabs';
import { tabOrder } from '../lib/ui/tabOrder';
import { useTabLabelsShown } from '../lib/ui/tabLabels';
import { haptic } from '../lib/ui/haptics';
import { ACROSS_BEFORE, FLICK, PAUSE_TO_TAKE_MS, SLIDE_AFTER, SlideAlong, tabSlide } from '../lib/ui/slideAlong';
import { BarGlass, GlassScene, lensHalo, PaneLight, paneRadius, paneRim, readyTab, useLensed, useTabTarget } from './Frosted';
import { NowPlayingBar } from './NowPlayingBar';
import { useSheetOpen } from '../lib/theme/Veil';
import { FootFade, noteTabBar, useFootLaidOver } from './UnderBars';
import { FLOATING_MARGIN } from '../lib/ui/miniPlayer';
import { useFloats } from '../lib/ui/floatingBars';

/** Wide enough for an icon and a short word under it, and no wider. */
const RAIL_WIDTH = 92;

/**
 * How wide the rail of tabs is sideways: the cutout's room at its side
 * included, unless it [floats], when it keeps clear of the edge and not of
 * the cutout. For what keeps to it: the strip across the top that joins it,
 * the downloads button beside it.
 */
export function railWidth(insetLeft: number, floats = false): number {
  return floats ? RAIL_WIDTH : RAIL_WIDTH + insetLeft;
}

/** Worked out with the rest of what the bars cover; see there. */
export { tabBarHeight } from '../lib/ui/bars';

/**
 * What a tab bar is handed.
 *
 * Described here rather than imported: the navigator is bundled inside
 * expo-router rather than installed beside it, so its types are not on a path
 * anything can name. This is the whole of what is read.
 */
type TabBarProps = {
  state: { index: number; routes: { key: string; name: string; params?: object }[] };
  descriptors: Record<
    string,
    {
      options: {
        title?: string;
        /** What a screen reader says for the tab where that is more than its name: Settings with an update waiting. */
        tabBarAccessibilityLabel?: string;
        tabBarIcon?: (props: { focused: boolean; color: string; size: number }) => React.ReactNode;
      };
    }
  >;
  navigation: {
    emit: (event: {
      type: 'tabPress';
      target: string;
      canPreventDefault: true;
    }) => { defaultPrevented: boolean };
    navigate: (name: string, params?: object) => void;
    preload?: (name: string) => void;
  };
};

/** How long the mark waits on a tab pressed to open before it goes back, should it not. */
const REACH_HELD_MS = 700;

/** How long after the app is up the tabs not yet opened begin to be made, and how far apart. */
const PRELOAD_AFTER_MS = 4000;
const PRELOAD_APART_MS = 1500;
/** The tabs made or opened already: each is made once for the life of the app. */
const made = new Set<string>();

/**
 * The navigation, along the bottom or down the left.
 *
 * Drawn here rather than configured, because the side bar the navigator
 * offers takes its width from its own reckoning and will not be told
 * otherwise — it came out a third of a landscape screen wide, which is the
 * opposite of what moving it there was for. Everything it does is state,
 * descriptors and a navigate call, all of which arrive in the props.
 *
 * Sideways the labels go. The width of a rail is what its widest item needs,
 * a word beside an icon is what makes that wide, and five destinations with
 * distinct icons do not need naming twice.
 */
/** The open tab is this bar's to blur, and nobody's to claim: see `GlassScene`. */
const noClaim = () => {};

export function TabBar({ state, descriptors, navigation }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const landscape = useLandscape();
  const c = useColours();
  const styles = useStyles();
  /*
    Where each tab lies in the bar, by its key, and how tall the patch round
    an icon and its word is: what the one mark of the open tab is moved by.
  */
  const [cells, setCells] = useState<Record<string, MarkPlace>>({});
  /*
    The tab a finger came down on, which the mark goes to at once rather
    than when the tab has been opened: that is a little later, the app having
    the opening to do first, and on a slow phone a good deal later. Let go of
    once that tab is open, or a while after the finger left without opening it.
  */
  const [reaching, setReaching] = useState<string | null>(null);
  const openKey = state.routes[state.index]?.key ?? '';
  // What a finger sliding along the bar is over: see `slide` below.
  const [slid] = useState(() => new SlideAlong<string>());
  useEffect(() => {
    if (reaching == null) return;
    if (reaching === openKey) {
      setReaching(null);
      return;
    }
    // Not while a finger is still sliding along the bar and has only stopped on it.
    const gone = setTimeout(() => {
      if (slid.hovering() == null) setReaching(null);
    }, REACH_HELD_MS);
    return () => clearTimeout(gone);
  }, [openKey, reaching, slid]);
  const [patchHeight, setPatchHeight] = useState(0);
  /*
    In a theme of glass, laid over the foot of the screens rather than under
    them, so that a list runs on beneath it and is seen through it; see
    `UnderBars`. Sideways it is a rail beside them as ever: a list passes
    under nothing down its side.
  */
  // Laid over the pages where glass, or where it or the bar of what is playing floats, in any theme (`useFootLaidOver`).
  const over = useFootLaidOver() && !landscape;
  // A capsule clear of the edges, upright, where the bars float (Settings → Screen layout): see `useFloats`.
  const { tabs: floats, bottomMerged: merged } = useFloats();
  const floating = floats && !landscape;
  // Sideways, floating, the rail a capsule of glass clear of the edges, as the bar is at the foot upright (26 Nov, Kayra).
  const railFloats = floats && landscape;
  /*
    The tabs somebody took off under Settings → Look. Left out of the bar
    and nothing more: the screens are still there for whatever opens one by
    name, Discover's link on the Lists tab among them.
  */
  const hidden = useHiddenTabs() as ReadonlySet<string>;
  // And in the order chosen there: only the bar is put in it, the tabs staying where they are.
  const order = tabOrder.useOrder() as readonly string[];
  // Each tab is the group its stack is in, `(lists)`; the choice of which are shown says `lists`.
  const nameOf = (route: string) => route.replace(/^\((.*)\)$/, '$1');
  // Names under the icons, unless switched off under Settings → Look.
  const named = useTabLabelsShown();
  const open = nameOf(state.routes[state.index]?.name ?? '');
  // The open tab, out of focus behind the bar: see `Frosted`.
  const target = useTabTarget(state.routes[state.index]?.key);
  const lensed = useLensed(over ? target : null);
  // Floating over a lens: the names glow in the page's colour, see `lensHalo`.
  const halo = lensed && floating ? lensHalo(c) : null;
  /*
    The tabs not opened yet, made a while after the app is up, one at a time
    and while it is idle, and kept standing out of sight (`TabArea`). Made
    the first time each was opened, as they were, Settings took a sixth of a
    second to come on a fast phone, and a slow one some three times that.
  */
  const routeNames = state.routes.map((route) => route.name).join('|');
  const openName = state.routes[state.index]?.name ?? '';
  useEffect(() => {
    // Begun again from the start at every change of tab, so that it waits for the app to be left alone.
    made.add(openName);
    // Not those taken off the bar, which nobody can open from it.
    const names = routeNames.split('|').filter((name) => !made.has(name) && !hidden.has(name.replace(/^\((.*)\)$/, '$1')));
    const timers: ReturnType<typeof setTimeout>[] = [];
    let idle: number | null = null;
    names.forEach((name, at) => {
      timers.push(
        setTimeout(() => {
          idle = requestIdleCallback(() => {
            made.add(name);
            navigation.preload?.(name);
          });
        }, PRELOAD_AFTER_MS + at * PRELOAD_APART_MS)
      );
    });
    return () => {
      timers.forEach(clearTimeout);
      if (idle != null) cancelIdleCallback(idle);
    };
  }, [hidden, navigation, openName, routeNames]);

  // Taken off while it was open: the library, rather than a tab nobody can see is on.
  useEffect(() => {
    if (open && hidden.has(open)) navigation.navigate('(library)');
  }, [hidden, navigation, open]);

  /*
    The bar of what is playing, upright, along the top of this one and part
    of it: one for every tab, as the tabs are, so that neither a page coming
    in from the side nor a change of tab draws it again. Sideways it is a
    panel down the right of all the tabs instead (`MainTabs`).

    Blurring what this one blurs, the open tab, in a theme of glass; and out
    of focus and out of reach with the page while a sheet the page laid over
    itself is up (`useSheetOpen`).
  */
  const sheet = useSheetOpen();
  const scene = useMemo(() => ({ target, claim: noClaim }), [target]);

  // The tabs on the bar, in the order they stand.
  const shown = state.routes
    .map((route, index) => ({ route, index }))
    .sort((a, b) => order.indexOf(nameOf(a.route.name)) - order.indexOf(nameOf(b.route.name)))
    .filter(({ route }) => !hidden.has(nameOf(route.name)));

  // Each tab shown as a finger sliding along the bar comes to it, or stops on it, where that is chosen (`tabSlide`).
  const sliding = tabSlide.useChoice();

  /** A tab opened, by a tap or by a finger slid to it and let go: as the navigator would have it, once and only where it is not open already. [quiet] where it has been felt already. */
  const goTo = (key: string, quiet = false) => {
    const found = shown.find(({ route }) => route.key === key);
    if (!found) return;
    const { route, index } = found;
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    // The navigator's own guard: a tab that is already open should
    // not be navigated to again, and a listener may say no.
    if (state.index !== index && !event.defaultPrevented) {
      // The lightest of clicks, and only for a tab actually changed to.
      if (!quiet) haptic('choices', 'tick');
      navigation.navigate(route.name, route.params);
    }
  };

  /*
    A finger slid along the bar, or down the rail (4 Dec, Kayra): the mark
    goes to the tab under it, made ready as a tap's is, a tick felt at each;
    let go, that one is opened, and a flick opens the next one that way.
    The bar of what is playing over it is a bar of its own, and its own
    pulls sideways are its own.
  */
  const along = (event: { x: number; y: number }) => (landscape ? event.y : event.x);
  const under = (at: number): string | null => {
    let nearest: string | null = null;
    let distance = Infinity;
    for (const { route } of shown) {
      const cell = cells[route.key];
      if (!cell) continue;
      const from = landscape ? cell.y : cell.x;
      const size = landscape ? cell.height : cell.width;
      if (at >= from && at < from + size) return route.key;
      const off = Math.abs(at - (from + size / 2));
      if (off < distance) {
        distance = off;
        nearest = route.key;
      }
    }
    return nearest;
  };
  const reachFor = (key: string | null) => {
    if (key == null || key === slid.hovering()) return;
    slid.hover(key);
    haptic('choices', 'tick');
    // Shown there and then, where chosen; else the mark goes to it and it is made ready, to be opened when the finger stops on it or is let go.
    if (sliding === 'live') {
      goTo(key, true);
      return;
    }
    setReaching(key);
    readyTab(key === openKey ? null : key);
    if (sliding === 'pause') slid.after(PAUSE_TO_TAKE_MS, () => {
      if (slid.hovering() === key) goTo(key, true);
    });
  };
  const slide = Gesture.Pan().runOnJS(true).enabled(!sheet);
  // Along the bar upright, down the rail sideways; gone the other way, it is not a slide.
  if (landscape) slide.activeOffsetY([-SLIDE_AFTER, SLIDE_AFTER]).failOffsetX([-ACROSS_BEFORE, ACROSS_BEFORE]);
  else slide.activeOffsetX([-SLIDE_AFTER, SLIDE_AFTER]).failOffsetY([-ACROSS_BEFORE, ACROSS_BEFORE]);
  slide
    .onStart((event) => {
      const at = under(along(event));
      slid.begin(at);
      setReaching(at);
      readyTab(at === openKey ? null : at);
    })
    .onUpdate((event) => reachFor(under(along(event))))
    .onEnd((event) => {
      let to = slid.hovering();
      const speed = landscape ? event.velocityY : event.velocityX;
      // A flick that has not left the tab it began on opens the next one, the way it was flicked.
      if (Math.abs(speed) > FLICK && to === slid.startedOn()) {
        const keys = shown.map(({ route }) => route.key);
        const index = to == null ? -1 : keys.indexOf(to);
        if (index >= 0) to = keys[Math.max(0, Math.min(keys.length - 1, index + Math.sign(speed)))] ?? to;
        setReaching(to);
      }
      if (to != null && to !== openKey) goTo(to, sliding !== 'off');
    })
    .onFinalize(() => {
      slid.stopWaiting();
      /*
        A tap, which never became a slide, is the tap's to answer: brought
        back to the open tab here, the mark turned back half way to the tab
        tapped before that tab had opened (4 Dec, Kayra).
      */
      if (slid.startedOn() == null) return;
      // Let go on the open tab, or called off: the mark back where it belongs.
      if (slid.hovering() === openKey) setReaching(null);
      slid.begin(null);
      readyTab(null);
    });

  const tabs = (
    <GestureDetector gesture={slide}>
    <View
      style={[
        landscape ? styles.rail : floating ? styles.paneRow : over ? styles.glassRow : styles.bar,
        railFloats
          ? styles.railOnPane
          : landscape
          ? { width: RAIL_WIDTH + insets.left, paddingLeft: insets.left, paddingTop: insets.top }
          : floating
            ? null
            : [styles.stripSides, { paddingBottom: insets.bottom }],
      ]}
      // Tabs to a screen reader, which then says which of five each one is.
      accessibilityRole="tablist">
      {/* Across the foot, the strip's glass; floating, the pane's, round the bar of what is playing as well (below). */}
      {/* Across the foot or down the side, the bar's back, every bar's (`BarGlass`): over the pages in a theme of glass, the frame's colour sideways. */}
      {floating || railFloats ? null : <BarGlass over={over} target={target} edge="top" />}
      {/*
        Sideways, its edge against the pages: a line over its back, drawn as
        the panel's down the other side is (`NowPlayingBar`). As the rail's
        own border it lay outside its back, and the page showed through it
        unblurred, a strip of another glass where it met the bar along the
        top (28 Nov, Kayra).
      */}
      {landscape && !railFloats ? <View pointerEvents="none" style={styles.railEdge} /> : null}
      {/*
        The mark of the open tab, one for the bar and moved to whichever is
        opened: see `SlidingMark`. Upright it is the patch round the icon and
        its word, a fixed width centred in the cell; sideways, the whole
        rail item.
      */}
      <SlidingMark
        place={markOf(cells[reaching ?? openKey], landscape, patchHeight, floating)}
        style={landscape ? styles.railMark : floating ? styles.floatingMark : styles.slidingMark}
      />
      {shown.map(({ route, index }) => {
        const { options } = descriptors[route.key];
        const focused = state.index === index;
        // On the mark of the open tab, which a theme may have made a fill to be
        // written on in something other than the colour of words.
        const colour = focused ? c.onSelected : c.textMuted;

        return (
          <Pressable
            // No wash under the finger: the mark moving to the tab says it was pressed.
            key={route.key}
            onLayout={(event) => {
              const { x, y, width, height } = event.nativeEvent.layout;
              setCells((before) => {
                const was = before[route.key];
                return was && was.x === x && was.y === y && was.width === width && was.height === height
                  ? before
                  : { ...before, [route.key]: { x, y, width, height } };
              });
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={options.tabBarAccessibilityLabel ?? options.title ?? route.name}
            style={landscape ? [styles.railItem, railFloats && styles.railItemOnPane] : styles.item}
            // Made ready while the finger is down: see `TabArea`.
            onPressIn={
              focused
                ? undefined
                : () => {
                    readyTab(route.key);
                    setReaching(route.key);
                  }
            }
            onPressOut={focused ? undefined : () => readyTab(null)}
            onPress={() => goTo(route.key)}>
            {/*
              Upright, the mark of the open tab is drawn around the icon and
              its word rather than around the whole cell. The cell is as wide
              as a fifth of the screen and filling it made a grey slab with a
              tab in the middle of it; what is wanted is the same rounded patch
              the rail already uses, which reads as a mark on the tab instead
              of as a panel behind it. The cell still takes the tap — the patch
              is not the target, only what is seen.
            */}
            {landscape ? (
              <View style={styles.icon}>
                {options.tabBarIcon?.({ focused, color: colour, size: 22 })}
              </View>
            ) : (
              <View
                style={[styles.patch, !named && styles.patchBare]}
                onLayout={(event) => {
                  const height = event.nativeEvent.layout.height;
                  setPatchHeight((before) => (before === height ? before : height));
                }}>
                {/*
                  The mark is its own layer, and only its opacity changes.

                  Toggling a background colour on the rounded view itself lost
                  the rounding: the corners were right on the first draw and
                  square from the next tab press on, because giving an Android
                  view a colour replaces the very drawable that was carrying
                  the radius. Something drawn rounded once and then only shown
                  or hidden cannot come back square.
                */}
                <View style={styles.icon}>
                  {options.tabBarIcon?.({ focused, color: colour, size: 22 })}
                </View>
                {/*
                  Made smaller to fit, where it has to be, rather than cut:
                  at a large size of writing a long name — İstatistikler —
                  came out as its first few letters and a dot.
                */}
                {named ? (
                  <FittedText
                    // No glow round the open tab's name, which is on its mark's fill (5 Dec, Kayra): see `Segmented`.
                    style={[styles.label, { color: colour }, focused ? null : halo]}
                    numberOfLines={1}
                    minimumFontScale={0.7}>
                    {options.title ?? route.name}
                  </FittedText>
                ) : null}
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
    </GestureDetector>
  );
  if (railFloats) {
    return (
      /*
        As wide as the rail, the capsule clear of the edges inside that, and
        not of the camera's cutout down that side, which it floats over as
        the page's picture runs under it (26 Nov, Kayra: "ignore the camera");
        as far from the foot as from the top, as the panel across is and the
        top bar (26 Nov, Kayra: "the room above and below not the same").
      */
      <View style={{ width: railWidth(insets.left, true), paddingLeft: FLOATING_MARGIN, paddingVertical: FLOATING_MARGIN }}>
        <View style={[styles.pane, styles.railPane]}>
          {/* The pane's back, every bar's, bending what is under it where the theme's glass does: see `BarGlass`. */}
          <BarGlass target={target} lens={paneRadius(c)} />
          {/* The light of the theme's glass, over the blur: see `PaneLight`. */}
          <PaneLight radius={paneRadius(c)} />
          {tabs}
        </View>
      </View>
    );
  }
  if (landscape) return tabs;
  // Floating, a pane of glass clear of the edges round [inner], over the phone's own strip at the foot.
  const pane = (inner: ReactNode) => (
    <View style={[styles.pane, { marginBottom: Math.max(insets.bottom, FLOATING_MARGIN) }]}>
      {/* The pane's back, every bar's, bending what is under it where the theme's glass does: see `BarGlass`. */}
      <BarGlass target={target} lens={paneRadius(c)} />
      {/* The light of the theme's glass, over the blur: see `PaneLight`. */}
      <PaneLight radius={paneRadius(c)} />
      {inner}
    </View>
  );
  return (
    <View
      style={over ? styles.glassBar : null}
      /*
        Measured, with the bar of what is playing on it: where it is laid over
        the screens, they keep clear of it by as much; in every theme, the
        downloads button stands just above it (`DownloadsButton`).
      */
      onLayout={noteTabBar}>
      {floating ? (
        <>
          {/* Behind it, the foot of the screen fading out, as the top does behind the top bar: see `FootFade`. */}
          <FootFade />
          {merged ? (
            /*
              The tabs and the bar of what is playing one pane of glass, the
              bar a row of it over the tabs: one edge, one glass and one light
              round both, rather than two capsules one over the other (26 Nov,
              Kayra), unless set apart (`bottomMerged`).
            */
            pane(
              <>
                <GlassScene scene={scene}>
                  <NowPlayingBar docked={false} veiled={sheet} pane />
                </GlassScene>
                {tabs}
              </>
            )
          ) : (
            // Set apart, the bar of what is playing its own capsule over the tabs' own.
            <>
              <GlassScene scene={scene}>
                <NowPlayingBar docked={false} veiled={sheet} />
              </GlassScene>
              {pane(tabs)}
            </>
          )}
        </>
      ) : (
        <>
          <GlassScene scene={scene}>
            <NowPlayingBar docked={false} veiled={sheet} />
          </GlassScene>
          {tabs}
        </>
      )}
    </View>
  );
}

/** How far the mark of the open tab stands in from its cell, and the cells from the capsule's edge, floating. */
const MARK_ROOM = SPACE.xs;

/** The patch's width upright: see `patch` below. */
const PATCH_WIDTH = 72;
/** The cell's own room above its patch upright: `item`'s paddingVertical. */
const CELL_PAD = 5;

/** Where the mark of a tab lying at [cell] goes. */
function markOf(cell: MarkPlace | undefined, landscape: boolean, patchHeight: number, floating: boolean): MarkPlace | null {
  if (!cell) return null;
  if (landscape) return cell;
  /*
    In the capsule, the whole cell less the same room on every side: the
    patch round the icon and its word sat close against the capsule's foot
    and sides and clear of its top, a mark not in the middle of anything
    (25 Nov, Kayra).
  */
  if (floating) {
    return { x: cell.x + MARK_ROOM, y: cell.y + MARK_ROOM, width: cell.width - 2 * MARK_ROOM, height: cell.height - 2 * MARK_ROOM };
  }
  if (!patchHeight) return null;
  return { x: cell.x + (cell.width - PATCH_WIDTH) / 2, y: cell.y + CELL_PAD, width: PATCH_WIDTH, height: patchHeight };
}

const useStyles = makeStyles((c) => StyleSheet.create({
  // Its back is `BarGlass`'s, as every bar's is.
  bar: {
    flexDirection: 'row',
    // A hairline, or the width of an outline in a theme that draws those: the
    // bar is then the colour of the page, and this is all that parts them.
    borderTopWidth: Math.max(StyleSheet.hairlineWidth, outlineWidth(c)),
    borderTopColor: c.border,
  },
  /*
    The same bar laid over the foot of the screens, in a theme of glass: a
    wash of the page dense enough to read the tabs over anything scrolled
    under it, and the same edge.
  */
  glassBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  glassRow: {
    flexDirection: 'row',
    borderTopWidth: Math.max(StyleSheet.hairlineWidth, outlineWidth(c)),
    borderTopColor: c.border,
  },
  rail: {
    // The tabs down the middle of it, as much room above the first as below the last, as on the floating pane (28 Nov, Kayra):
    // each tab keeps a step above itself, and the last one the same below.
    justifyContent: 'center',
    paddingBottom: SPACE.s,
  },
  railEdge: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: Math.max(StyleSheet.hairlineWidth, outlineWidth(c)),
    backgroundColor: c.border,
  },
  // The cell is what is pressed; the mark that moves to it is drawn apart (`SlidingMark`).
  item: { flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: SPACE.xs, borderRadius: c.radius.card },
  /*
    One width for all five, declared rather than taken from the writing. Sized
    to the label it holds, the mark was a different shape under every tab —
    wide under Settings, narrow under Stats — which reads as five marks rather
    than one moving between them.
  */
  patch: { width: 72, alignItems: 'center', justifyContent: 'center', gap: SPACE.xs, paddingVertical: SPACE.xs },
  // The icon alone, in a patch as round as the one with its name is wide: a little more room above and below it.
  patchBare: { paddingVertical: SPACE.s },
  /*
    The mark of the open tab, every way the bar stands, is the chosen one of a
    tray (`controlMark`): its fill, its edge and, where the theme lights its
    chosen one, its light. Down the side and across the foot it was the fill
    alone, which in a theme that marks with light is all but nothing, the
    open tab hardly told sideways (28 Nov, Kayra).
  */
  slidingMark: { ...controlMark(c), borderRadius: c.radius.card },
  /*
    Clear of the edges and as round as a capsule, as the bar of what is
    playing is when it floats (`NowPlayingBar`), its edge all the way round
    in place of the line along its top; and the mark of the open tab a
    capsule in it.
  */
  pane: {
    marginHorizontal: FLOATING_MARGIN,
    // Round by the step chosen, as the mark in it is, and the one round the other: see `paneRadius`.
    borderRadius: paneRadius(c),
    // Each side said, the top's over the strip's own: a side a style stops giving is not a number in React Native 0.86 (see `edgesAt`).
    borderTopWidth: Math.max(StyleSheet.hairlineWidth, outlineWidth(c)),
    borderRightWidth: Math.max(StyleSheet.hairlineWidth, outlineWidth(c)),
    borderBottomWidth: Math.max(StyleSheet.hairlineWidth, outlineWidth(c)),
    borderLeftWidth: Math.max(StyleSheet.hairlineWidth, outlineWidth(c)),
    // The rim of the theme's glass where it has one, in place of the line: its top said apart, as the strip's own is (see `NowPlayingBar`'s floating).
    ...paneRim(c),
    overflow: 'hidden',
  },
  // The tabs' row on it, with the room round them that their mark stands in by.
  paneRow: { flexDirection: 'row', padding: MARK_ROOM },
  // Sideways, the pane down the side: no room kept beside it, which is the edge's, and as long as the room it has.
  railPane: { flex: 1, marginHorizontal: 0 },
  // The tabs down the middle of it, as much room above the first as below the last.
  railOnPane: { flex: 1, justifyContent: 'center', paddingVertical: SPACE.xs },
  railItemOnPane: { marginTop: SPACE.xs, marginBottom: SPACE.xs },
  // The strip's other sides, said as none, so that going back from the capsule leaves none of them not a number.
  stripSides: { borderRightWidth: 0, borderBottomWidth: 0, borderLeftWidth: 0 },
  // A control's own glass, as the mark in a tray has: a bead in Aero.
  floatingMark: { ...controlMark(c), borderRadius: c.radius.control },
  railMark: { ...controlMark(c), borderRadius: c.radius.control },
  icon: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  railItem: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    marginHorizontal: SPACE.s,
    marginTop: SPACE.s,
    borderRadius: c.radius.control,
  },
  label: { fontSize: TYPE.label, lineHeight: 16, includeFontPadding: false, textAlign: 'center' },
}));
