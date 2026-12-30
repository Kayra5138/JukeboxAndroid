import { requireNativeViewManager } from 'expo-modules-core';
import { FloatLayer } from './Floating';
import { createContext, use, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { findNodeHandle, Image, PixelRatio, Platform, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { luminance } from '../lib/theme/colour';
import { barWashOf, finishOf, frostedWashOf, grainOf, magnifyOf, paneFinishOf } from '../lib/theme/effects';
import { withAlpha } from '../lib/theme/colour';
import { glassAgain, outlineWidth, useColours } from '../lib/theme/index';
import type { Colours, Palette } from '../lib/theme/tokens';
import { SPACE } from '../lib/theme/measures';
import { createStore } from '../lib/ui/store';
import { useMotionReduced } from '../lib/ui/motion';
import { useIsFocused } from 'expo-router';
import { Curtain } from './Curtain';
import { TabOpen } from '../lib/ui/tabOpen';
import { barsLaidOver } from './UnderBars';

/**
 * What scrolls under a bar of glass, out of focus behind it.
 *
 * A bar a list runs on under (see `UnderBars`) was washed over and nothing
 * more: the rows went under it sharp and dimmed, where everything else that
 * is glass in these themes — a screen under another, a sheet's backdrop —
 * is out of focus. React Native cannot blur what is behind a view, and the
 * veil's way, telling the screen to draw itself blurred, holds a still page
 * and not the strip of a moving list under a bar on every frame of a scroll.
 *
 * Android can, from version 12: a view can be recorded as it draws and that
 * record drawn again elsewhere through a blur, on the graphics processor,
 * without drawing the list a second time. Two views of the app's own do it
 * (`FrostTargetView.kt`, `FrostView.kt`): a target, which is the list, and a
 * blur, which is laid under the bar and draws only the strip of the target
 * behind it, small, through the blur. It was `expo-blur` once, which blurred
 * the whole of the list for every bar on every frame. So:
 *
 *  - a list that runs under bars is a {@link BlurArea};
 *  - a bar over it draws {@link Frost} under its contents, the blur and the
 *    bar's wash on top of it, where it would have drawn the wash alone;
 *  - and the two find each other through a {@link GlassScene} around both,
 *    or, for the tab bar, which is outside every tab, by the tab's route.
 *
 * A blur must never be inside the target it blurs: it would be drawing a
 * record of itself. Each area says so to what is inside it, and a bar inside
 * its own target is washed as before rather than blurred.
 *
 * In a theme that is not glass, or on Android 11 and older, the areas are
 * plain views and the bars draw what they always did.
 */

/** Whether this phone blurs what is behind a view. As the veil decides it. */
const CAN_FROST = Platform.OS === 'android' && Number(Platform.Version) >= 29;

type Target = RefObject<View | null>;

export type Scene = { target: Target | null; claim: (target: Target | null) => void };

const SceneContext = createContext<Scene | null>(null);

/** The areas a view is inside, which it must not blur. */
const InsideContext = createContext<readonly Target[]>([]);

/**
 * Where a list and the bars over it meet: the area the list is in says so
 * here, and the bars read it from here.
 */
export function GlassScene({ children, scene }: { children: ReactNode; scene?: Scene }) {
  const own = useOwnScene();
  return <SceneContext value={scene ?? own}>{children}</SceneContext>;
}

/**
 * A scene kept by the screen itself, for a screen that draws a bar of its own
 * beside the list: it hands this to the {@link GlassScene} around both, and
 * reads the target from it, since it cannot read what it provides.
 */
export function useOwnScene(): Scene {
  const [target, setTarget] = useState<Target | null>(null);
  return { target, claim: setTarget };
}

/**
 * What scrolls under the bars, as something they can blur. Takes [style] as
 * the view it stands in for would have. [onTarget] is told of it instead of
 * the scene around it, for a bar that is in no scene with it.
 */
export function BlurArea({
  children,
  style,
  onTarget,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onTarget?: (target: Target | null) => void;
}) {
  const ref = useRef<View>(null);
  const scene = use(SceneContext);
  const inside = use(InsideContext);
  const claim = onTarget ?? scene?.claim;

  useLayoutEffect(() => {
    if (!CAN_FROST || !claim) return;
    claim(ref);
    return () => claim(null);
  }, [claim]);

  if (!CAN_FROST) return <View collapsable={false} style={style}>{children}</View>;
  return (
    <InsideContext value={[...inside, ref]}>
      <NativeFrostTarget ref={ref} collapsable={false} style={style}>
        {children}
      </NativeFrostTarget>
    </InsideContext>
  );
}

/** The area of the scene a bar is in, or null where there is none to blur. */
export function useSceneTarget(): Target | null {
  return use(SceneContext)?.target ?? null;
}

/**
 * How far behind a bar is blurred, in pixels on the screen, and the tint over
 * it: what `expo-blur` made of an intensity of four, a reduction of 0.8 and
 * its own scale of four, kept as they were when the blur came to be drawn
 * here instead (`FrostView`). The tint is wanted thin and the radius wide,
 * since the bar's own wash goes over the blur and is what keeps its writing
 * readable: at twenty-four what passed under was a smear nobody could make
 * out, and at eight still too little of it, where the point of glass is
 * seeing what does.
 */
const RADIUS = 20;
const TINT_DARK = (7 << 24) + (25 << 16) + (25 << 8) + 25;
const TINT_LIGHT = (7 << 24) + (249 << 16) + (249 << 8) + 249;

/** What scrolls under the bars, kept as a record for them to blur: see `FrostTargetView.kt`. */
const NativeFrostTarget = requireNativeViewManager<{ children?: ReactNode; collapsable?: boolean; style?: StyleProp<ViewStyle>; ref?: Target }>(
  'JukeboxAudio',
  'FrostTargetView'
);

/** A bar's glass, drawn on the phone itself: see `FrostView.kt`. */
const NativeFrost = requireNativeViewManager<{
  targetId?: number;
  behindId?: number;
  radius: number;
  overlay: number;
  lens?: number[];
  /** A pane of its own, taking no part in the picture the bars near it share: a card (see `FrostView.kt`). */
  alone?: boolean;
  style?: StyleProp<ViewStyle>;
}>(
  'JukeboxAudio',
  'FrostView'
);

/**
 * The page under all the tabs, where the theme draws one there — its
 * picture, its light — for the glass of a bar to blur behind what the tab
 * drew: a tab draws over it and has nothing of it, so that a bar where no
 * row passes under it was its wash alone (26 Nov, Kayra: "blue over a green
 * field"). Marked by the view that draws it (`Pages`), read by every blur.
 */
const backdrop = createStore<Target | null>(null);

/** Says that [target] is the page under the tabs, or, with null, that there is none drawn now. */
export function markBackdrop(target: Target | null): void {
  backdrop.set(target);
}

/** The number the phone knows the page under the tabs by, for a blur to draw it behind what it blurs. */
export function useBehindId(): number | undefined {
  const target = useSyncExternalStore(backdrop.subscribe, backdrop.get);
  const [id, setId] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    setId(target?.current ? (findNodeHandle(target.current) ?? undefined) : undefined);
  }, [target]);
  return id;
}

/**
 * Whether a bar over [target] is drawn blurred, which is whether it should
 * leave its own fill off and draw {@link Frost} instead.
 */
export function useFrosted(target: Target | null): boolean {
  const c = useColours();
  const inside = use(InsideContext);
  /*
    Held still as well: then not blurred, which is the dearest thing glass
    does at every frame of a scroll, but under a film of one flat colour as
    thick as reads over anything (`Frost`), which costs nothing as it scrolls. Its own see-through fill
    left as it was, the bar was clear glass over a sharp page (26 Nov, Kayra).
  */
  return CAN_FROST && barsLaidOver(c) && target != null && !inside.includes(target);
}

/**
 * The back of a bar of glass: what is under it, out of focus, and the wash
 * over that. The first thing in the bar, filling it, so that its contents
 * are drawn over both. Draw it only where {@link useFrosted} says to.
 *
 * [edge] is the side the bar has its edge on — the top of the tabs and of
 * the bar of what is playing, the foot of a bar along the top — which the
 * bar leaves off and this draws. A view's children begin inside its
 * border, so a blur filling the bar stopped a hairline short of that side,
 * and the bar, its own fill left off, showed what was behind it through
 * the line: a gap between the bar of what is playing and the tabs. So the
 * blur reaches under where the edge is, and the edge is drawn over it.
 */
/** The grain's picture: fine noise, light and dark, that repeats without a seam. */
const GRAIN = require('../../assets/textures/grain.png');

/**
 * The theme's grain (`Effects.grain`), over whatever it is laid on, filling
 * it: a blurred back of glass. Nothing in a theme
 * without it. A small picture repeated, which costs no more than a picture.
 */
export function Grain() {
  const c = useColours();
  const grain = grainOf(c);
  if (grain == null) return null;
  return <Image source={GRAIN} resizeMode="repeat" style={[StyleSheet.absoluteFill, styles.grain, { opacity: grain }]} />;
}

/**
 * Whether glass can bend what is under it on this phone: Android 13 and
 * later, which run the lens (`Lens.kt`). Before that it blurs.
 */
export const CAN_LENS = Platform.OS === 'android' && Number(Platform.Version) >= 33;

/** The room the lens's rim is worked out over, in points: the strip is kept a quarter of it wider all round. */
const LENS_RIM = 36;

/** Whether glass over [target] is glass-magnify: blurred at all, on a phone that bends, in a theme whose glass does. */
export function useLensed(target: Target | null): boolean {
  const c = useColours();
  const still = useMotionReduced();
  return useFrosted(target) && !still && CAN_LENS && magnifyOf(c) != null;
}

/**
 * [lens] is the corner of a pane that is glass-magnify (`Effects.magnify`),
 * where the theme has it and the phone can: what is under it bent and under
 * its veil, in place of the blur and the wash. Left out, or where it cannot,
 * the bar's blur as ever. The light over it is {@link PaneLight}'s, drawn
 * where the bar wants it; {@link GlassMagnify} is the two together.
 */
export function Frost({ target, edge, lens, alone }: { target: Target | null; edge?: 'top' | 'bottom'; lens?: number; alone?: boolean }) {
  const c = useColours();
  // The list, by the number the phone knows its view by, once it is there to be found.
  const [targetId, setTargetId] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    setTargetId(target?.current ? (findNodeHandle(target.current) ?? undefined) : undefined);
  }, [target]);
  const behindId = useBehindId();
  const line = Math.max(StyleSheet.hairlineWidth, outlineWidth(c));
  const still = useMotionReduced();
  // Made again where the theme came from elsewhere: see `glassAgain`.
  const again = useSyncExternalStore(glassAgain.subscribe, glassAgain.get);
  if (lens != null && CAN_LENS && magnifyOf(c) && !still) return <Bent key={again} targetId={targetId} behindId={behindId} corner={lens} alone={alone} />;
  const reach = edge === 'top' ? { top: -line, bottom: -SEAM } : edge === 'bottom' ? { bottom: -line } : null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, reach]}>
      {/*
        Held still, no blur: the bar's own wash as thick as reads over anything
        under it (`barWashOf`, held to it by the tests), the page sharp behind
        it. Half a fill, as it was, was writing over sharp covers and pictures,
        hard to read (30 Nov, Kayra).
      */}
      {still ? null : (
        <NativeFrost key={again} targetId={targetId} behindId={behindId} radius={RADIUS} alone={alone} overlay={tintOf(c) === 'dark' ? TINT_DARK : TINT_LIGHT} style={StyleSheet.absoluteFill} />
      )}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: still ? barWashOf(c) : frostedWashOf(c) }]} />
      <Grain />
      {edge ? <View style={[styles.edge, edge === 'top' ? styles.atTop : styles.atBottom, { height: line, backgroundColor: c.border }]} /> : null}
    </View>
  );
}

/**
 * The back of every bar and every pane that stands over the pages: the tabs,
 * the bar of what is playing, the bars along the top, their panes when they
 * float, and what stands with them. The one thing that says what is behind
 * their writing, so that they are all one stuff whatever they are, wherever
 * they are and however the app is set (26 Nov, Kayra: the panel of what is
 * playing white beside tabs of blue glass, sideways with the decoration held
 * still). The first thing in the bar, filling it, its own fill left off.
 *
 * [over] is whether it is laid over the pages, as glass is and anything that
 * floats; not, a frame round them, the tabs and the panel of what is playing
 * sideways and across the screen, which is the frame's colour (`c.bar`).
 * Laid over in a theme of glass, [Frost]: what is under it out of focus with
 * its wash, or bent ([lens], its corner), or held still under a veil, and
 * where the phone cannot blur, the bar's wash alone. In any other theme, the
 * bar's colour, or nothing for a bar across the top that is the page's own
 * top ([plain] `page`), as those have always been. [target] is the list that passes under it, if any: with none,
 * the page behind. [edge] is the side it has a line along: over a blur, which
 * reaches under the bar's border there, drawn by this; otherwise the border's.
 *
 *     <View style={[styles.bar, styles.clear]}>
 *       <BarGlass over={floating} target={list} edge="top" />
 *       …
 *     </View>
 */
export function BarGlass({
  over = true,
  target = null,
  edge,
  lens,
  plain = 'frame',
  alone,
}: {
  over?: boolean;
  plain?: 'frame' | 'page';
  target?: Target | null;
  edge?: 'top' | 'bottom';
  lens?: number;
  /**
   * A bar that comes and goes (the strip of what the computer plays, a
   * preview's): its blur its own and not the picture the bars near it share,
   * which, made over as it went and came back, left it and the bar of what is
   * playing beside it clear glass over a sharp page (11 Dec, Kayra). See
   * `FrostView.kt` (`alone`).
   */
  alone?: boolean;
}) {
  const c = useColours();
  const inside = use(InsideContext);
  const glass = over && barsLaidOver(c);
  // Inside the very list it would blur, which it cannot draw into itself.
  if (glass && CAN_FROST && !(target != null && inside.includes(target))) return <Frost target={target} edge={edge} lens={lens} alone={alone} />;
  // With no blur the line along [edge] is the bar's own border, which this lies inside.
  if (!glass && plain === 'page') return null;
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, edge === 'top' ? { bottom: -SEAM } : null, { backgroundColor: glass ? barWashOf(c) : c.bar }]} />;
}

/*
  A bar along the foot (its line along its top) reaches one pixel under its
  own foot, into the bar below it, which is drawn over that. Bars stacked
  over the tabs, the computer's strip over the bar of what is playing, came
  to a height in part pixels, and the row between that bar and the tabs
  belonged to neither: the page showed through it sharp, under the line of
  how far the song had got (11 Dec, Kayra).
*/
const SEAM = 1 / PixelRatio.get();

/**
 * What is under a pane of glass-magnify, bent and under its veil: the list
 * [targetId] with the page behind it, or with no list the page behind alone.
 * Drawn only where the theme has glass-magnify and the phone can bend.
 */
function Bent({ targetId, behindId, corner, alone }: { targetId: number | undefined; behindId: number | undefined; corner: number; alone?: boolean }) {
  const c = useColours();
  const look = magnifyOf(c)!;
  // The pane's corner inside its edge, whose width is taken off it: the lens bends inside the rim.
  const inside = Math.max(0, corner - Math.max(StyleSheet.hairlineWidth, outlineWidth(c)));
  const { lens } = look;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <NativeFrost
        targetId={targetId}
        behindId={behindId}
        radius={lens.blur}
        alone={alone}
        overlay={0}
        lens={[inside, LENS_RIM, lens.strength, lens.zoom, lens.across, lens.fish]}
        style={StyleSheet.absoluteFill}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: look.veil }]} />
      <Grain />
    </View>
  );
}

const HALOES = new WeakMap<object, TextStyle>();

/**
 * The glow of the page's colour round writing on glass-magnify: through it
 * what is under is sharp and drawn larger, and a dark cover magnified under a
 * muted line took it away (26 Nov, Kayra). Wide and thin, a softening round
 * the words and not an edge. Nothing in a theme without glass-magnify.
 */
export function lensHalo(c: Palette): TextStyle | null {
  const look = magnifyOf(c);
  if (!look) return null;
  let made = HALOES.get(c);
  if (!made) {
    made = { textShadowColor: withAlpha(c.bg, look.halo.strength), textShadowOffset: { width: 0, height: 0 }, textShadowRadius: look.halo.radius };
    HALOES.set(c, made);
  }
  return made;
}

/*
  What the controls on a bar that floats bend: the list the bar is over,
  handed down by the bar (`TopBar`), so that each control is glass-magnify
  over it (`ControlLens`) without being told by every screen.
*/
const LensScopeContext = createContext<Target | null>(null);

/** The bar that floats over [target], for the controls on it to bend what passes under them. */
export function LensScope({ target, children }: { target: Target | null; children: ReactNode }) {
  return <LensScopeContext value={target}>{children}</LensScopeContext>;
}

/**
 * glass-magnify, whole, on anything: what is under it bent and under its
 * veil, and its light over that. The thing's first child, filling it, the
 * thing cutting it to its corner [radius] (`overflow: 'hidden'`) and given
 * its edge by {@link paneEdge}; writing on it takes {@link lensHalo}.
 *
 * Over [target], a list that passes under it, as a bar that floats is; with
 * none, the page behind alone, as a button among what scrolls is, which
 * cannot bend the list it is part of. Nothing where the theme's glass is not
 * glass-magnify, or the phone cannot bend (before Android 13), or the
 * decoration is held still.
 */
export function GlassMagnify({ radius, target = null }: { radius: number; target?: Target | null }) {
  const c = useColours();
  const still = useMotionReduced();
  const over = useLensed(target);
  const [targetId, setTargetId] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    setTargetId(target?.current ? (findNodeHandle(target.current) ?? undefined) : undefined);
  }, [target]);
  const behindId = useBehindId();
  // With no list, on the page itself: the page behind must be there to bend.
  const alone = target == null && CAN_LENS && !still && magnifyOf(c) != null && behindId != null;
  if (!over && !alone) return null;
  return (
    <>
      <Bent targetId={over ? targetId : undefined} behindId={behindId} corner={radius} />
      <PaneLight radius={radius} />
    </>
  );
}

/** glass-magnify on a control of a bar that floats, over the list the bar is over (`LensScope`). */
export function ControlLens({ radius }: { radius: number }) {
  // Only on such a bar: elsewhere a control is the glass it always was.
  const target = use(LensScopeContext);
  return target ? <GlassMagnify radius={radius} target={target} /> : null;
}

/** The glow for writing on a control that is glass-magnify (`ControlLens`), or nothing. */
export function useControlHalo(): TextStyle | null {
  const c = useColours();
  const lensed = useLensed(use(LensScopeContext));
  return lensed ? lensHalo(c) : null;
}

/**
 * The light of a pane of the theme's glass — the band across its top, the
 * light round the inside of its rim — laid over a bar that floats clear of
 * the edges, a capsule: the tab bar, the bar of what is playing. Such a bar
 * is filled by its blur and its wash (`Frost`), which would cover the light
 * were it drawn as the bar's own background as a card's is; so it is a view
 * of its own over them, under what is on the bar. Nothing, in a theme with
 * no finish; and the edge to go with it is {@link paneEdge}.
 *
 * [radius] is the bar's own corner. The light is inside the bar's edge and
 * its corner is that much less, so that the two curves run one inside the
 * other: given the bar's own, it bulged past the edge at every corner.
 */
export function PaneLight({ radius }: { radius: number }) {
  const c = useColours();
  const finish = paneFinishOf(c);
  if (!finish) return null;
  const inside = Math.max(0, radius - Math.max(StyleSheet.hairlineWidth, outlineWidth(c)));
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: inside }, finish]} />;
}

/** The room inside a floating pane round what is on it: the top bar's controls, the tabs' marks. */
export const PANE_ROOM = SPACE.s;

/**
 * The corner of everything that floats over the pages: the panes of the bars
 * along the top and the foot and down the side, the bar of what is playing,
 * and the cards laid over a page, menus and questions and the notice along
 * the foot. One corner for all of them, so that they answer the step of
 * roundness alike (28 Nov, Kayra: "all the like things the same way"): the
 * corner of a control and the room round it and the pane's edge, the one
 * curve inside the other, and none at the sharpest step. What is round at
 * every step stays round (`ROUND`).
 */
export function paneRadius(c: Colours): number {
  return c.radius.control > 0 ? c.radius.control + PANE_ROOM + Math.max(StyleSheet.hairlineWidth, outlineWidth(c)) : 0;
}

/** The edge of glass that floats: glass-magnify's where the theme has it, the rim of its glass where it has one, a line where it has not. */
export function paneEdge(c: Palette): string {
  return magnifyOf(c)?.edge ?? (finishOf(c, 0) ? c.outline : c.border);
}

/**
 * The edge of a pane that floats, as a style: its colour, the top said apart
 * (a side said alone is kept over the colour said for all of them: see
 * `NowPlayingBar`'s floating), and under it whatever light the theme's glass
 * catches along its rim (`Magnify.rim`), seen through the edge alone, since
 * what is in the pane covers the rest of it.
 */
export function paneRim(c: Palette): ViewStyle {
  const edge = paneEdge(c);
  const rim = magnifyOf(c)?.rim;
  return rim ? { borderColor: edge, borderTopColor: edge, experimental_backgroundImage: rim } : { borderColor: edge, borderTopColor: edge };
}

/** A tint that leans the way the page does, so the little of it there is does not grey a dark page or darken a light one. */
function tintOf(c: Palette): 'dark' | 'light' {
  return luminance(c.bg) < 0.18 ? 'dark' : 'light';
}

/**
 * The area of each tab, by its route, for the tab bar: it is outside every
 * tab, and blurs whichever is open.
 */
const tabTargets = createStore<Readonly<Record<string, Target>>>({});

/**
 * The tab a finger is on in the tab bar, not yet opened: made ready to be
 * shown while the finger is still down (see `Curtain`). Let go of a little
 * after the finger is lifted, by when the tab has been opened or was not.
 */
const warmTab = createStore<string | null>(null);
/** The tab in front, for what floats over every tab and blurs whichever is open (`UndoNotice`). */
const frontTab = createStore<string | null>(null);
let coolLater: ReturnType<typeof setTimeout> | null = null;

/** A finger came down on [routeKey]'s tab in the bar; null, it was lifted. */
export function readyTab(routeKey: string | null) {
  if (coolLater) clearTimeout(coolLater);
  coolLater = null;
  if (routeKey) warmTab.set(routeKey);
  else coolLater = setTimeout(() => warmTab.set(null), 600);
}

/**
 * A tab's screen, as an area the tab bar can blur. For the tab navigator's
 * `screenLayout`, around each tab.
 *
 * Every tab once opened is kept standing, laid out and drawn into the
 * phone's records, and only those not open are left out of the drawing (a
 * `Curtain` shut). Left to the navigator, a tab not open was taken off the
 * screen altogether, and opened again everything in it was put back and
 * drawn afresh: some tenths of a second, from the library to Settings, on a
 * fast phone.
 */
export function TabArea({ routeKey, children }: { routeKey: string; children: ReactNode }) {
  const open = useIsFocused();
  // Asked as whether it is this tab, so that the others are not drawn again for it.
  const warm = useSyncExternalStore(warmTab.subscribe, () => warmTab.get() === routeKey);
  const onTarget = useCallback(
    (target: Target | null) => {
      const next = { ...tabTargets.get() };
      if (target) next[routeKey] = target;
      else delete next[routeKey];
      tabTargets.set(next);
    },
    [routeKey]
  );
  const target = useTabTarget(routeKey);
  useEffect(() => {
    if (open) frontTab.set(routeKey);
  }, [open, routeKey]);
  return (
    <Curtain shut={!open} warm={warm && !open} style={styles.fill}>
      {/* And the tab's small questions over its pages, short of the bars: see `Floating`. */}
      <FloatLayer active={open} target={target}>
        <BlurArea style={styles.fill} onTarget={onTarget}>
          <TabOpen value={open}>{children}</TabOpen>
        </BlurArea>
      </FloatLayer>
    </Curtain>
  );
}

/** The area of the tab open now, for the tab bar. */
/** The area of the player, while it is drawn: for a card over the player as well as the tabs (`UndoNotice`). */
const playerTarget = createStore<Target | null>(null);

/** Said by the player of the area its own cards blur, and taken back as it goes. */
export function usePublishPlayerTarget(target: Target | null) {
  useEffect(() => {
    playerTarget.set(target);
    return () => {
      if (playerTarget.get() === target) playerTarget.set(null);
    };
  }, [target]);
}

export function usePlayerTarget(): Target | null {
  return useSyncExternalStore(playerTarget.subscribe, playerTarget.get);
}

/** The area of the tab in front: for a card over every tab, whose glass is whichever is open. */
export function useFrontTabTarget(): Target | null {
  const front = useSyncExternalStore(frontTab.subscribe, frontTab.get);
  return useTabTarget(front ?? undefined);
}

export function useTabTarget(routeKey: string | undefined): Target | null {
  const targets = useSyncExternalStore(tabTargets.subscribe, tabTargets.get);
  return routeKey ? (targets[routeKey] ?? null) : null;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // As wide and tall as it is laid over, whatever the picture's own size, which `repeat` tiles it to.
  grain: { width: undefined, height: undefined },
  edge: { position: 'absolute', left: 0, right: 0 },
  atTop: { top: 0 },
  atBottom: { bottom: 0 },
});
