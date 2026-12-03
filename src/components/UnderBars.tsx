import { createContext, use, useCallback, useState, useSyncExternalStore, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { withAlpha } from '../lib/theme/colour';
import { edgesAt, effectsOf } from '../lib/theme/effects';
import { outlineWidth, useColours } from '../lib/theme/index';
import { SPACE } from '../lib/theme/measures';
import type { Palette } from '../lib/theme/tokens';
import { glassOf } from '../lib/theme/Veil';
import { dockOf, overOf, tabBarOver, type Over } from '../lib/ui/bars';
import { useLandscape } from '../lib/ui/layout';
import { useFloats, useTopFloats } from '../lib/ui/floatingBars';
import { createStore } from '../lib/ui/store';
import { topAutoHide } from '../lib/ui/topHide';

/**
 * Lists that run on under the bars, in a theme of glass.
 *
 * A bar of glass that a list stops short of is a bar over nothing: what it
 * was for, seeing what is scrolled pass under it, never happens. So in a
 * theme of glass the bars across the screen — the one over a pushed screen,
 * the tabs, the bar of what is playing — are laid over the screen rather
 * than beside it, and the screen's list runs the whole height. What it is
 * told by `useUnderBars` is how far in its first and last rows must start
 * for none of them to be under a bar at rest; it adds that to its own room
 * at the two ends of what it scrolls, and nowhere else, so that the bar it
 * scrolls with still reaches the edges and the last row can still be
 * brought up clear of the tabs.
 *
 * In any other theme every part of this is nothing: the bars keep their
 * room, the numbers are nought, and a screen looks as it always has.
 *
 * What is under a bar is not blurred, only washed over (see `barWashOf`).
 * The veil blurs a screen by telling it to draw itself out of focus, which
 * is a filter on a view that holds still; a bar would need the strip of a
 * moving list beneath it blurred afresh on every frame of a scroll, which
 * React Native cannot be asked for, and which a library could only do by
 * drawing the list a second time into the blur each frame. That is the one
 * thing a scroll cannot be made to pay for.
 */

/** What is around a screen that a bar of its own could be laid over. */
type Around = { top: number; tabs: boolean };

const Context = createContext<Around>({ top: 0, tabs: false });

/**
 * Says what bars are over the screens inside: [top], the bar over a pushed
 * screen where the screen lets its list run under it; [tabs], that the tab
 * bar is along their foot. What is not said is kept from further out.
 */
export function BarsOver({ top, tabs, children }: { top?: number; tabs?: boolean; children: ReactNode }) {
  const around = use(Context);
  const value = { top: top ?? around.top, tabs: tabs ?? around.tabs };
  return <Context value={value}>{children}</Context>;
}

/**
 * How tall the bars at the foot were last seen to be, as drawn.
 *
 * Measured rather than only worked out. Both grow with the size of writing,
 * the bar of what is playing becomes a preview's bar with no warning, and
 * either may be a hairline more or less than any sum; a list kept clear by
 * a guess shows its last row's edge under the bar, or a gap above it. One
 * for the whole app, since the bars are one shape on every screen they are
 * on: the bar of what is playing is drawn afresh by each, and is the same.
 */
const sizes = createStore<{ tabBar: number; player: number }>({ tabBar: 0, player: 0 });

function noteSize(key: 'tabBar' | 'player', height: number) {
  const now = sizes.get();
  const rounded = Math.round(height * 10) / 10;
  if (now[key] !== rounded) sizes.set({ ...now, [key]: rounded });
}

/** The tab bar's height, as laid out, for what keeps clear of it. */
export function noteTabBar(event: LayoutChangeEvent) {
  noteSize('tabBar', event.nativeEvent.layout.height);
}

function notePlayer(event: LayoutChangeEvent) {
  noteSize('player', event.nativeEvent.layout.height);
}

function useSizes() {
  return useSyncExternalStore(sizes.subscribe, sizes.get);
}

/**
 * How tall the tab bar was laid out upright, the phone's inset under it and
 * the bar of what is playing on it, while there is one; nought until it has
 * been. For what floats just above it (`DownloadsButton`), which a sum worked
 * out from the parts put a finger's width too high.
 */
export function useTabBarLaid(): number {
  return useSizes().tabBar;
}

/** How tall the tab bar is reckoned to be, inset and all, where it is laid over the screens. */
function useTabBarOver(): number {
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return tabBarOver(useSizes().tabBar, fontScale, insets.bottom);
}

/**
 * How far a page opened inside a tab stops short of the foot, to keep clear
 * of the tab bar: as tall as the bar where it is laid over the page, glass
 * along the foot upright; nought beside a rail, or where the bar is not laid
 * over anything.
 */
export function useTabBarRoom(): number {
  const laid = useFootLaidOver();
  const landscape = useLandscape();
  const tabBar = useTabBarOver();
  return laid && !landscape ? tabBar : 0;
}

/**
 * How much of this screen is under a bar of glass at either end, to be added
 * to the room at the top and the foot of what it scrolls:
 *
 *     const under = useUnderBars();
 *     contentContainerStyle={[styles.content, { paddingBottom: 32 + under.bottom }]}
 *
 * Nought at both ends in any theme not of glass. [player] is the bar of
 * what is playing along the foot, which is laid over every page of a tab as
 * well (see the tabs' layout); it counts only while there is something in
 * that bar, and is left out only by what is not under it.
 */
export function useUnderBars({ player = true }: { player?: boolean } = {}): Over {
  const c = useColours();
  const footLaid = useFootLaidOver();
  const landscape = useLandscape();
  const around = use(Context);
  const measured = useSizes();
  const tabBar = useTabBarOver();
  return overOf({
    // The bar over a pushed screen is laid over it in a theme of glass alone: floating, it is no bar but a bead and a name.
    topLaid: barsLaidOver(c),
    footLaid,
    landscape,
    top: around.top,
    tabs: around.tabs,
    tabBar,
    player: player ? measured.player : 0,
  });
}

/**
 * Whether the bars across the screen are laid over it: a theme of glass, on
 * a phone that blurs. For the bars themselves, which take their place and
 * their wash from it.
 */
export function barsLaidOver(c: Palette): boolean {
  return glassOf(c) > 0;
}

/**
 * Whether the bars along the top are laid over the pages, so that what
 * scrolls goes on under them: in a theme of glass, and wherever they float,
 * in any theme. Whether they are glass is [barsLaidOver]'s to say; this is
 * where they stand. Floating in a theme not of glass, the page stopped short
 * of them and what scrolled went from sight there rather than under them
 * (28 Nov, Kayra).
 */
export function useTopLaidOver(): boolean {
  const glass = barsLaidOver(useColours());
  // All the bars or none, or as set apart: see `useFloats`.
  const floating = useTopFloats();
  /*
    Sideways and not floating, the bar along the top is a frame as the rail
    and the column of what is playing beside it are, the page under it and
    not laid over it: a bar of glass between two frames was another style
    from theirs (29 Nov, Kayra).
  */
  const landscape = useLandscape();
  // Going out of the way as the list is scrolled, it is over the list in any theme, so that nothing is left in its room (`topHide.ts`).
  const hides = topAutoHide.useOn();
  return floating || hides || (glass && !landscape);
}

/** The same for the bars along the foot, the tabs and the bar of what is playing: laid over where glass, or where either floats. */
export function useFootLaidOver(): boolean {
  const glass = barsLaidOver(useColours());
  const { tabs, mini } = useFloats();
  return glass || tabs || mini;
}

/**
 * The bar of what is playing, along the foot of a screen: laid over the
 * screen on top of the tab bar, in a theme of glass, and measured, so that
 * what scrolls under it knows how far to keep clear. In any other theme it
 * is its children where they were, and nothing more.
 */
export function FootDock({ children }: { children: ReactNode }) {
  const footLaid = useFootLaidOver();
  const landscape = useLandscape();
  const around = use(Context);
  const tabBar = useTabBarOver();
  const bottom = dockOf({ footLaid, landscape, tabs: around.tabs, tabBar });
  if (bottom == null) return children;
  return (
    <View style={[styles.dock, { bottom }]} onLayout={notePlayer}>
      {children}
    </View>
  );
}

/**
 * The top of a screen that its list scrolls under, in a theme of glass: the
 * search and the switches over the library, the counts and the buttons over
 * the tags. Laid over the list, and measured, since what is in it comes and
 * goes — a row of buttons while tracks are chosen, a note, a tip:
 *
 *     const top = useLaidOver();
 *     <View style={[styles.header, top.laid && styles.headerOver]} onLayout={top.onLayout}>…
 *     <FlatList contentContainerStyle={{ paddingTop: top.height }} …
 *
 * where `headerOver` is `topGlass(c)`. In any other theme it is not laid
 * over anything, takes its room as it always did, and is not measured.
 *
 * A screen's own top, upright, as the library's is, asks for the [clock]:
 * the glass then runs on up behind the phone's clock to the top of the
 * screen, as the bar over a page opened does, and the list under it with
 * it. Kept clear of the clock by the screen, the strip behind it was a band
 * of the screen's flat colour over glass, and looked like another thing.
 * The screen then keeps clear of the clock by `clock`, the room the top
 * pads itself with, and not by a safe area of its own.
 *
 * [floats] is which end's bars, floating, lay it over the list in any theme
 * as well: the bar along the top of a tab's page goes with the top's
 * (`useTopLaidOver`), a bar of actions along the foot with the foot's
 * (`useFootLaidOver`). Left out, a theme of glass alone does.
 */
export function useLaidOver({ clock: underClock = false, floats }: { clock?: boolean; floats?: 'top' | 'foot' } = {}): {
  laid: boolean;
  height: number;
  onLayout: ((event: LayoutChangeEvent) => void) | undefined;
  /** How far the top reaches up behind the clock: none where it is not glass, or sideways, where the strip across the top keeps the clock. */
  clock: number;
} {
  const glass = barsLaidOver(useColours());
  const topLaid = useTopLaidOver();
  const footLaid = useFootLaidOver();
  const landscape = useLandscape();
  // A page's own top, sideways, goes as the bar along the top goes: a frame where that is (`useTopLaidOver`).
  const laid = floats === 'top' ? topLaid : floats === 'foot' ? footLaid : landscape ? topLaid : glass;
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    setHeight(Math.round(event.nativeEvent.layout.height * 10) / 10);
  }, []);
  return {
    laid,
    height: laid ? height : 0,
    onLayout: laid ? onLayout : undefined,
    clock: laid && underClock && !landscape ? insets.top : 0,
  };
}

/**
 * The style that lays a screen's top over its list, as glass: across the
 * top, drawn over the list though it comes before it in the page — so that a
 * screen reader still reads it first — its back a `BarGlass`, and edged along its foot as
 * the bar over a pushed screen is. Given where it is laid over (`useLaidOver`).
 */
export function topGlass(c: Palette, top = 0) {
  return {
    position: 'absolute' as const,
    top,
    left: 0,
    right: 0,
    zIndex: 1,
    // Its back `BarGlass`'s, as every bar's is.
    borderBottomWidth: Math.max(StyleSheet.hairlineWidth, outlineWidth(c)),
    borderBottomColor: c.border,
  };
}

/**
 * Behind a top that floats — the bar along the top of a tab's page, the bar
 * over a page opened in it — where there is no bar to be seen, only its
 * controls, each a bead of glass of its own: the page's colour from the top
 * of the screen, going to nothing a little below the controls. What scrolls
 * up under them goes from sight, and the clock and anything written there
 * are read over the page rather than over whatever the list has brought up
 * (25 Nov, Kayra: the whole of the top, not the clock alone). Nothing where
 * bars are not glass, since nothing scrolls under them.
 */
// Half as strong as it was, at both ends (26 Nov, Kayra): what scrolls under the bars dimmed, not hidden.
export function TopFade() {
  const c = useColours();
  const laid = useTopLaidOver();
  const landscape = useLandscape();
  /*
    Not sideways, where the pages stop under the clock's strip and nothing
    scrolls up behind it: there it only lit the top of the page's column,
    edged against the frame round it (26 Nov, Kayra: "landscape is not right").
  */
  if (!laid || landscape) return null;
  return (
    <View
      pointerEvents="none"
      style={[
        styles.fade,
        {
          experimental_backgroundImage: `linear-gradient(180deg, ${withAlpha(c.bg, 0.46)} 0%, ${withAlpha(c.bg, 0.4)} 55%, ${withAlpha(c.bg, 0)} 100%)`,
          ...edgesAt(0),
        },
      ]}
    />
  );
}

/**
 * The same at the foot, behind the pane of the tabs and the bar of what is
 * playing when they float: the page's colour from the foot of the screen,
 * going to nothing a little above the pane, so that what scrolls down under
 * it goes from sight as it does under the top (26 Nov, Kayra: "the fade at
 * the top of lists, at the foot as well").
 */
export function FootFade() {
  const c = useColours();
  const laid = useFootLaidOver();
  if (!laid) return null;
  // The colour the page is at its foot: the picture's there, where it has one, rather than its flat colour.
  const foot = effectsOf(c)?.picture?.foot ?? c.bg;
  return (
    <View
      pointerEvents="none"
      style={[
        styles.footFade,
        {
          experimental_backgroundImage: `linear-gradient(0deg, ${withAlpha(foot, 0.46)} 0%, ${withAlpha(foot, 0.4)} 55%, ${withAlpha(foot, 0)} 100%)`,
          ...edgesAt(0),
        },
      ]}
    />
  );
}

/**
 * The same along the foot of a screen, for a bar of actions on what has been
 * chosen that a list scrolls under. Measured with `useLaidOver` as well, and
 * the list kept clear of it at its foot.
 */
export function footGlass(c: Palette) {
  return {
    position: 'absolute' as const,
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 1,
    // Its back `BarGlass`'s, as every bar's is.
    borderTopWidth: Math.max(StyleSheet.hairlineWidth, outlineWidth(c)),
    borderTopColor: c.border,
  };
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0 },
  // Over the whole of the top it is behind, and a little below it.
  fade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: -SPACE.l },
  footFade: { position: 'absolute', top: -SPACE.l, left: 0, right: 0, bottom: 0 },
});
