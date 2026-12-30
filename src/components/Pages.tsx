import { createContext, Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BACKDROP_PICTURES, RAIN_STILL } from './backdropPictures';
import { ChangingSky } from './ChangingSky';
import { ErrorBoundary } from './ErrorBoundary';
import { BlurArea, GlassScene, markBackdrop } from './Frosted';
import { GlassHeader } from './GlassHeader';
import { Image } from './Picture';
import { CAN_RAIN, RainPane } from './RainPane';
import { BarsOver } from './UnderBars';
import { HEADER_BAR } from '../lib/ui/bars';
import { backdropOf, effectsOf, makeStyles, useColours, usePreviewing } from '../lib/theme/index';
import { useCoverSky } from '../lib/theme/useCoverSky';
import { glassOf, glassPage, setBack, Veiled } from '../lib/theme/Veil';
import { useMotionReduced } from '../lib/ui/motion';

/*
  How every page is drawn, in whichever stack it is in: the root one, which
  holds the tabs and the game, and each tab's own, which holds the page the
  tab opens on and every page opened from there (see `app/_layout.tsx` and
  `app/(tabs)/(library,lists,search,stats,settings)/_layout.tsx`).
*/

/**
 * The page each tab opens on, by the name it has in its tab's stack: drawn on
 * the page under the tabs rather than on one of its own, and never glass.
 */
const TAB_ROOTS = new Set(['index', 'lists', 'search', 'stats', 'settings']);

/**
 * Screens that are not glass in any theme: the tabs and the page each opens
 * on, which everything else is opened over, and the game, whose board is the
 * whole screen.
 *
 * In a theme of glass every other screen is opened as glass over the one it
 * was opened from. That one stays drawn, out of focus, and shows through a
 * wash of the page's colour. It began as a trial on one screen, to find out
 * whether a whole screen held out of focus cost too much; it did not.
 */
const NEVER_GLASS = new Set(['(tabs)', 'tiles', 'dj', ...TAB_ROOTS]);

/**
 * The pages Settings opens, and those they open in turn: opened in place of
 * the page below in a theme of glass as in any other, and not over it.
 *
 * Over it, each was a sheet of glass with the page below drawn again under
 * it, out of focus, at every frame, a menu of a page looking like something
 * that had popped up over the last one; and with nothing of what was playing
 * on it, the bar at the foot of Settings under it out of reach. In place of
 * it, the page below is not drawn at all once the new one is in, the new one
 * has the whole of the screen and the sky of its own, and the bar of what is
 * playing is at its foot as it is at the foot of Settings.
 *
 * So too a page that is writing to be read and filled in (a song's details,
 * its tags, a smart list's rules, adding a tape): over the page below, a dark
 * cover of the library showed through behind its small grey lines and made
 * them tiring to read. A page to look through (an album, a list, a tape)
 * stays glass over the one it came from.
 */
export const IN_PLACE = new Set([
  'settings-language',
  'settings-sync',
  'settings-sync-songs',
  'settings-look',
  'settings-layout',
  'settings-rows',
  'settings-queue',
  'settings-lists',
  'settings-storage',
  'settings-about',
  'settings-haptics',
  'settings-sound',
  'settings-player',
  'settings-miniplayer',
  'settings-tapes',
  'settings-library',
  'settings-downloads',
  'settings-data',
  'settings-history',
  'missing-songs',
  'settings-credits',
  'report',
  'folders',
  'left-out',
  'set-aside',
  'samesongs',
  'duplicates',
  'wrong-downloads',
  'free-space',
  'equalizer',
  'transitions',
  'effects',
  'themes',
  'player-look',
  'theme',
  'discover-settings',
  'shown',
  // Pages of writing to be read and filled in, wherever they are opened from.
  'details',
  'metadata',
  'smart-list',
  'tapes-add',
]);

type Routes = { index: number; routes: readonly { key: string; name: string; state?: unknown }[] };

/** What a screen is told of the navigator it is in: enough to know where in it the screen stands, and to hear when that changes. */
type Navigator = {
  canGoBack: () => boolean;
  goBack: () => void;
  getState: () => unknown;
  addListener: (event: 'state', listener: (event: { data: { state: unknown } }) => void) => () => void;
};

/**
 * The navigator [navigation] belongs to, as it is now, kept up to date.
 *
 * Asked of the navigator and listened to, not read off the root's account as
 * the screen is drawn: a link that opens the app on a page puts the library
 * under it from the start, and the account the first drawing reads is then
 * one with no keys in it yet, and nothing draws the screen again to read the
 * finished one. The library would never know it was under the page.
 */
function useStack(navigation: Navigator): Routes | null {
  const [stack, setStack] = useState(() => routesOf(navigation.getState()));
  useEffect(() => {
    setStack(routesOf(navigation.getState()));
    return navigation.addListener('state', (event) => setStack(routesOf(event.data.state)));
  }, [navigation]);
  return stack;
}

function routesOf(state: unknown): Routes | null {
  const routes = state as Routes | undefined;
  return routes && Array.isArray(routes.routes) ? routes : null;
}

/**
 * A screen, on the page of the theme in use; or in a theme of glass, as
 * whichever of four things it is just now.
 *
 * On top and glass: a wash, with the screen below showing through. On top
 * and not glass: its page, as in any theme. Directly under a glass screen:
 * what it was, out of focus. Further down than that: there, and not drawn.
 * Each sheet of glass over another is a whole screen drawn again, and three
 * deep nobody can tell what the third is showing; so only the one directly
 * below is ever seen, through the one on top.
 */
/** Where an upright picture is cut sideways: its horizon, as a share of the way down it that the cut is placed at. */
const SIDEWAYS_AT = { top: '72%' } as const;
/** The same, as a share, for what is drawn over the picture to cut it alike (`RainPane`). */
const SIDEWAYS_DOWN = 0.72;

/** Where an upright screen cuts a picture: by its top, and across where the theme says (`picture.upright`), else the middle. */
const uprightAt = (across: number | undefined) =>
  across == null ? ('top' as const) : { top: 0, left: `${Math.round(across * 100)}%` as const };

/** How long after a page is put up its picture is placed again: by when one coming in from the side has come in. */
const PLACED_AFTER_MS = 500;

function Paged({
  children,
  name,
  routeKey,
  title,
  navigation,
}: {
  children: ReactNode;
  name: string;
  routeKey: string;
  title: string;
  navigation: Navigator;
}) {
  const c = useColours();
  const styles = usePage();
  const insets = useSafeAreaInsets();
  /*
    A page opened inside a tab runs on under the tab bar and the bar of what
    is playing, as the page a tab opens on does, and keeps clear of them at
    the end of what it scrolls (`useUnderBars`, told of the tab bar by the
    tabs' layout). It stopped short of them once, and the bars' glass was
    then the backdrop alone, the page cut off along the top of the bar of
    what is playing (25 Nov, Kayra).
  */
  // The navigator's own account of what is open: an address would not do, since a screen can be opened over
  // another of the same address.
  const stack = useStack(navigation);
  const still = useMotionReduced();
  const onBack = navigation.canGoBack() ? navigation.goBack : null;
  const glass = glassOf(c);
  /*
    Whether what is on the page is made for glass or for flat, which it is
    made afresh to go between (below); held as it was while a theme is only
    being shown, by a finger on its tile in Look & feel (28 Nov): made afresh
    then, the tile under the finger went with it, and letting go was never
    heard, the theme left shown. Let go of, the theme is the one it was, and
    nothing has had to be made again.
  */
  const previewing = usePreviewing();
  const kindNow = glass > 0 ? 'glass' : 'flat';
  const [kind, setKind] = useState(kindNow);
  if (!previewing && kind !== kindNow) setKind(kindNow);
  const mine = !NEVER_GLASS.has(name);
  const backdrop = backdropOf(c);
  // The backdrop on a view of its own, kept as a picture by the graphics chip: see `backdropOf`.
  // Over the theme's photograph, where it has one: the backdrop is then the wash over it (`Effects.picture`).
  const picture = effectsOf(c)?.picture;
  const fadesOver = effectsOf(c)?.fadesOver === true;
  // The sky of what is playing, where the theme's sky is the cover's: see `useCoverSky`.
  // Plain, where the plain background of glass is on (`withPlainSky`).
  const coverSky = useCoverSky(effectsOf(c)?.coverSky, effectsOf(c)?.plainSky === true);
  const skyRef = useRef<View>(null);
  /*
    The page's picture as the screen's, wherever on the screen the page is:
    drawn the size of the window and moved back by as far as the page is
    from its corner, and cut to the page. Drawn to the page's own size, a page
    beside the rail and the panel sideways had the picture cut differently
    from the one round it, and a seam down its sides (26 Nov, Kayra).
  */
  const window = useWindowDimensions();
  /*
    An upright picture on a screen on its side shows a fifth of its height:
    from its top, all sky (26 Nov, Kayra: "mostly flat blue"). Sideways the
    part shown is where the sky meets the field, a little over two thirds of
    the way down.
  */
  const sideways = window.width > window.height;
  const [placedAt, setPlacedAt] = useState({ x: 0, y: 0 });
  const placeSky = () =>
    skyRef.current?.measureInWindow((x, y) => setPlacedAt((was) => (Math.abs(was.x - x) < 0.5 && Math.abs(was.y - y) < 0.5 ? was : { x, y })));
  // Once more after a page has come in from the side, where it was first measured on its way.
  useEffect(() => {
    if (!backdrop) return;
    const later = setTimeout(placeSky, PLACED_AFTER_MS);
    return () => clearTimeout(later);
  }, [backdrop, window.width, window.height]);
  const whole = { position: 'absolute' as const, left: -placedAt.x, top: -placedAt.y, width: window.width, height: window.height };
  const sky = !backdrop ? null : picture ? (
    <View ref={skyRef} collapsable={false} pointerEvents="none" renderToHardwareTextureAndroid style={[StyleSheet.absoluteFill, styles.cut]} onLayout={placeSky}>
      <View style={whole}>
      {/* By its top, which is the sky that meets the bar over the page, whatever the shape of the screen. */}
      {/*
        Kept in memory and never on the disk: a picture in the app is named
        alike in every build, and the copy kept on the disk from the first was
        the one drawn after it had been changed (25 Nov, Kayra: "the
        background never changes").
      */}
      {/* Where the rain cannot run, the picture with drops on it (`RAIN_STILL`). */}
      <Image source={effectsOf(c)?.rain && !CAN_RAIN ? RAIN_STILL : BACKDROP_PICTURES[picture.name]} cachePolicy="memory" contentFit="cover" contentPosition={sideways ? SIDEWAYS_AT : uprightAt(picture.upright)} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, backdrop]} />
      </View>
    </View>
  ) : (
    <View ref={skyRef} collapsable={false} pointerEvents="none" renderToHardwareTextureAndroid style={[StyleSheet.absoluteFill, styles.cut]} onLayout={placeSky}>
      {fadesOver ? (
        // A sky a new one comes in over: see `ChangingSky`.
        <View style={whole}>
          <ChangingSky backdrop={coverSky?.backdrop ?? backdrop} pattern={coverSky?.pattern ?? effectsOf(c)?.pattern} />
        </View>
      ) : (
        <View style={[whole, backdrop]} />
      )}
    </View>
  );

  const { index, routes } = stack ?? { index: 0, routes: [] };
  // Not found, it is taken to be on top: drawn as itself, which is never wrong for long.
  const at = routes.findIndex((route) => route.key === routeKey);
  const under = at < 0 ? 0 : index - at;
  // Whether everything from here up to the top is glass, which is whether this can be seen through at all.
  // A page opened in place of this one is not seen through: see `IN_PLACE`.
  // Nor is anything while the decoration is held still, when every page is opened in place (`inPlaceGlass`):
  // the one below drawn again under each frame of this one, out of focus, is the dearest thing glass does.
  const seenThrough =
    !still &&
    under > 0 &&
    routes.slice(at + 1, index + 1).every((route) => !NEVER_GLASS.has(route.name) && !IN_PLACE.has(route.name));
  // A page opened in place of the one below: the sky of its own and the bar of what is playing at its foot.
  const placed = IN_PLACE.has(name);
  /*
    The page under all the tabs: nothing of its own, the window under it
    being the page's colour already (see the root layout) and every tab's
    screen painting its own, and in glass the backdrop over it, which hides
    it. Painted as well, it was the whole screen painted once more than it
    had to be at every frame, and twice in glass, under the backdrop.
  */
  const tabsPage = name === '(tabs)';
  const ground = mine ? styles.over : TAB_ROOTS.has(name) || tabsPage ? styles.below : styles.page;
  // Its bar drawn in the page, so that it goes back with the page: see `GlassHeader`.
  const barred = glass > 0 && mine && !HEADERLESS.has(name);
  // And laid over the page, where the screen's list runs on under it: see `UnderBars`.
  const beneath = barred && SCROLLS_UNDER.has(name);
  /*
    How it is drawn, glass or not: the page a tab opens on on the page under
    all the tabs, which is drawn once; any other on its own page; and in
    glass, as whichever of the four things above it is just now.
  */
  const plain = TAB_ROOTS.has(name) || tabsPage ? styles.below : styles.page;
  const seen = glass <= 0 ? plain : under === 0 ? ground : !seenThrough ? ground : under === 1 ? ground : [ground, styles.unseen];
  const showSky = glass <= 0 ? !TAB_ROOTS.has(name) : ground === styles.page || tabsPage || placed || (still && mine);
  /*
    The sky under all the tabs is what their bars' glass blurs behind the
    tab, which is drawn over it and has none of it (`markBackdrop`).
  */
  const marksSky = tabsPage && showSky && backdrop != null;
  useEffect(() => {
    if (!marksSky) return;
    markBackdrop(skyRef);
    return () => markBackdrop(null);
  }, [marksSky]);
  /*
    The same views round the screen in every theme, only told differently:
    a theme of glass and one without each had their own, and going from one
    to the other put the screen into others, which is a screen made anew --
    the tabs among them, which came back on the first of them, the library,
    whatever tab the theme had been chosen from.
  */
  // Never folded away, for the reason `Behind` is not: see there.
  return (
    <Veiled {...(glass > 0 && under === 1 && seenThrough ? setBack(c) : null)} style={seen}>
      {/* It does not move, and drawn by the page under everything it was worked out again on every frame of a scroll. */}
      {showSky ? sky : null}
      {/* Rain on the window in front of the picture, beside it and not in it: see `RainPane`. */}
      {showSky && picture && effectsOf(c)?.rain ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.cut]}>
          <View style={whole}>
            <RainPane picture={BACKDROP_PICTURES[picture.name]} across={sideways ? 0.5 : (picture.upright ?? 0.5)} down={sideways ? SIDEWAYS_DOWN : 0} top={under === 0} />
          </View>
        </View>
      ) : null}
      {/* Where the bar blurs what scrolls under it: see `Frosted`. */}
      <GlassScene>
        {barred ? <GlassHeader title={title} onBack={onBack} over={beneath} /> : null}
        <BlurArea style={styles.below}>
          <BarsOver top={beneath ? HEADER_BAR + insets.top : undefined}>
            {/*
              What is on the page made afresh going between glass and a
              theme without it, as it always was, and not the navigator
              round it: a screen
              left standing from one theme to the next was drawn with
              parts of itself missing, a card with nothing in it, where
              the way it is drawn changes; and the tabs made afresh were
              the tabs back on the library. Not the tabs, which are a
              navigator and not a page.
            */}
            <Fragment key={name === '(tabs)' ? undefined : kind}>
              <Covered value={under > 0}>{children}</Covered>
            </Fragment>
          </BarsOver>
        </BlurArea>
      </GlassScene>
    </Veiled>
  );
}

/**
 * Whether a page is open over this one, in the tab it is in: for what is
 * worth letting go of while it cannot be seen for a page drawn over it (the
 * artists' map). Not whether its tab is open, which a tab not open is kept
 * standing for and only not drawn (`TabArea`): going to another tab and back
 * is no reason to let go of anything, and asked about the tab as well, as
 * `useIsFocused` is, everything that did was put up again at every return.
 */
export const Covered = createContext(false);

/** Made once, so that the navigator is handed the same thing each time it asks. */
export const paged = ({
  children,
  route,
  navigation,
  options,
}: {
  children: ReactNode;
  route: { key: string; name: string };
  navigation: Navigator;
  options: { title?: string };
}) => (
  <Paged name={route.name} routeKey={route.key} title={options.title ?? ''} navigation={navigation}>
    {/*
      Each page catches its own fall, so that one which cannot be drawn is
      the only thing lost: the tabs and the bar beside it stay, and the rest
      of the app can still be gone to -- Settings, and its report, among it.
      The one round everything (`app/_layout.tsx`) is for what is outside
      any page.
    */}
    <ErrorBoundary>{children}</ErrorBoundary>
  </Paged>
);

/**
 * Screens of glass that have no bar at all, and draw their own heading: the
 * game, and a list, whose name is over its tracks.
 */
const HEADERLESS = new Set(['(tabs)', 'tiles', 'dj', ...TAB_ROOTS]);

/**
 * Screens of glass whose list runs on under their bar, and is seen through
 * it: each keeps the room at the top of what it scrolls that `useUnderBars`
 * tells it to. Named here and not found out, because a screen that has not
 * been made to keep that room would begin under its own bar; any other is
 * laid out below the bar, as it always was.
 */
const SCROLLS_UNDER = new Set([
  'shown',
  'settings-look',
  'settings-haptics',
  'settings-sound',
  'settings-player',
  'settings-miniplayer',
  'settings-tapes',
  'settings-library',
  'settings-downloads',
  'settings-data',
  'settings-history',
  'missing-songs',
  'settings-credits',
  'report',
  'left-out',
  'set-aside',
  'equalizer',
  'transitions',
  'effects',
  'album-rest',
  'themes',
  'player-look',
  'discover-settings',
  'samesongs',
  'duplicates',
  'wrong-downloads',
]);

/**
 * How a screen of glass is opened: over the one below and not in place of
 * it, and in from the side as one thing. It faded up at first, and a thing
 * that fades up is not seen to arrive; what is under it is set back as it
 * comes, darker as well as out of focus, which is the rest of what makes
 * the new screen stand in front and not merely lie over.
 */
/**
 * How a page of [IN_PLACE] is opened in a theme of glass: in from the side
 * as any other, in place of the one below rather than over it, its bar
 * drawn in the page as the others' are (`Paged`).
 */
export const inPlaceGlass = {
  animation: 'slide_from_right',
  contentStyle: { backgroundColor: 'transparent' },
  headerShown: false,
} as const;

export const overGlass = {
  presentation: 'transparentModal',
  animation: 'slide_from_right',
  contentStyle: { backgroundColor: 'transparent' },
  // Drawn in the page instead, by `Paged`: the navigator's bar is a layer of
  // its own, and stayed sharp over a screen that had been set back.
  headerShown: false,
} as const;

const usePage = makeStyles((c) =>
  StyleSheet.create({
    // The page's picture cut to the page: see `placeSky`.
    cut: { overflow: 'hidden' },
    // The colour alone: the backdrop over it is a view of its own, in `Paged`.
    page: { flex: 1, backgroundColor: c.bg },
    over: { flex: 1, ...glassPage(c) },
    unseen: { opacity: 0 },
    below: { flex: 1 },
  })
);
