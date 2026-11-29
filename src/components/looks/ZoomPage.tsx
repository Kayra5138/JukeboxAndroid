import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import {
  Animated as Native,
  PixelRatio,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { WallLine, type PictureRect } from './CoverGrid';
import { WALL_COLUMNS } from './shared';
import { FastScroller, keptHere, type FastScroll } from '../FastScroller';
import type { EnrichedTrack } from '../../lib/media/merge';
import { SPACE } from '../../lib/theme/measures';
import { haptic } from '../../lib/ui/haptics';
import { CLIP_SUBVIEWS } from '../../lib/ui/lists';
import { followsScrolling } from '../../lib/ui/moving';
import { laidAt, nextSpan, sameSpan, spanBetween, type Laid, type Span } from '../../lib/ui/rowWindow';
import { useScreenReader } from '../../lib/ui/screenReader';
import { createStore, type Store } from '../../lib/ui/store';
import { wallCellAt, wallMeasure, wallRows, WALL_PAD } from '../../lib/ui/wall';

/**
 * One page that scrolls a heading and, under it, a long run of rows: the
 * shelves over the tracks, and the tracks.
 *
 * The page is the phone's own scroller and nothing else scrolls up and
 * down in it. The heading is ordinary content at its top, drawn once and
 * left alone. The rows are not a list of React Native's: each is put where
 * arithmetic says it goes ({@link Laid}), and which of them are up is worked
 * out here from how far down the page is (`rowWindow.ts`). So the rows can
 * be changed for others, and the page put elsewhere, without the heading
 * being touched, measured or drawn again, and with every row's place known
 * to the point before and after.
 *
 * As a list's header the shelves were part of whatever list was up, drawn
 * again with each list that took its place and moved with it; a list beside
 * the list, laid over them, was two things scrolling that had to be kept
 * together. Here there is one thing scrolling.
 *
 * The rows pinch out into a wall of covers and back, as a list's do
 * (`ZoomStack`), and only the rows: the list and its walls are levels laid
 * one over another in the rows' place, under the heading, and a pinch is
 * heard there and nowhere else. A step is the one level fading out and the
 * next coming in, each carried by the picture of one entry going from where
 * it is in the one to where it is in the other.
 *
 * Which entry, and where the page is afterwards: while any of the heading is
 * in sight the page stays where it is and the rows change under it, from
 * their top. Once the heading is off the screen, whatever was at the middle
 * of the screen before is at the middle after, as near as the ends of the
 * page allow, and never by bringing the heading back into sight.
 *
 * The level coming is put, before its step, where it will be seen once the
 * page has gone to its new place: moved up or down by as much as the page
 * will go (`tops`). As the step ends the page goes there and the level back
 * to its own place in one drawing of the phone's, so that nothing is seen to
 * move: see `land`.
 */

/** Where the page is: how far down, how far down it the rows begin, and how tall the screen it is seen through. */
type Where = { y: number; top: number; tall: number };

/** Where a level's entries are, for a pinch to carry one from a level to the next. */
export type PagePlaces = {
  /** The row an entry is in, by its place in the list. */
  rowOf: (entry: number) => number;
  /** The entry of a row at a point across it. */
  entryAt: (row: number, x: number) => number;
  /** Where an entry's picture is, from the top left of the rows. */
  pictureOf: (entry: number) => PictureRect | null;
};

/** The rows under the heading: where each is, and how each is drawn and named. */
export type PageRows = {
  laid: Laid;
  keyOf: (row: number) => string;
  render: (row: number) => ReactNode;
  /** What the scroll bar says beside the finger at a row, and the cover it shows there. */
  labelOf: (row: number) => string;
  coverOf?: (row: number) => EnrichedTrack | null | undefined;
  /** Without them the rows are not pinched. */
  places?: PagePlaces;
};

/** What the walls the rows pinch out into are drawn from: the same entries in the same order, as `CoverGrid` is told of them. */
export type PageWall<T> = {
  items: readonly T[];
  keyOf: (item: T) => string;
  titleOf: (item: T) => string;
  detailOf?: (item: T) => string | null | undefined;
  sectionOf?: (item: T) => string;
  renderCover: (item: T, size: number) => ReactNode;
  /**
   * Where an entry's picture is, as far as it is known now, for a close wall to draw its rows as one each
   * (`CoverRow`); without it a close wall's covers are drawn by [renderCover] one by one.
   */
  pictureNow?: (item: T, size: number) => string | null;
  /** Sets finding an entry's picture going, where [pictureNow] does not know it yet. */
  pictureAsk?: (item: T) => void;
  /** Drawn over an entry's picture in a close wall drawn as one (`CoverRow`), [left] and [top] where the picture is in its row. */
  markOf?: (item: T, size: number, left: number, top: number) => ReactNode;
  sleeveOf?: (item: T) => EnrichedTrack | null | undefined;
  onPress: (item: T, index: number) => void;
  onLongPress?: (item: T, index: number) => void;
  holdLabel?: string;
};

/** What a screen asks of the page: the same as of a list. */
export type PageApi = { scrollToOffset: (to: { offset: number; animated: boolean }) => void };

/** How many screens of rows are kept up past the one in sight, either way. */
const KEPT = 1.5;
/** How many rows more are put up at one step: see `nextSpan`. */
const MOST = 4;

/** The furthest level a pinch goes out to: the last of a list's walls. */
const DEEPEST = WALL_COLUMNS.length - 1;
// As a list's walls step: see `ZoomStack`.
const STEP_AT = 1.12;
const STEP_ON = 1.25;
const SWITCH_MS = 230;
/** How long after a step the rows keep the taller of the two levels' heights: see `land`. */
const HELD_MS = 160;

/** Which child of the page the mark is, that the phone keeps in place: the heading, the rows and the foot before it. */
const MARK_AT = 3;
const KEEPS_MARK = { minIndexForVisible: MARK_AT };

const NO_LEVELS: ReadonlySet<number> = new Set();
const NO_TOPS: Readonly<Record<number, number>> = {};

/** Where an entry's picture is in a level, how far the level is moved and how tall it is: what a step is drawn from. */
type Carried = PictureRect & { t: number; h: number };

/** The level at rest, where each of the others stands meanwhile, where the mark is, how tall the rows are held, and which of two ways the page is told to draw itself again (see `land`). */
type Stand = { level: number; tops: Readonly<Record<number, number>>; mark: number; held: number; turn: boolean };

const within = (level: number) => Math.max(0, Math.min(DEEPEST, level));

export function ZoomPage<T>({
  rows,
  wall,
  zoom = 0,
  onZoom,
  enabled = true,
  header,
  headed = 0,
  onHeaded,
  footer,
  empty,
  top = 0,
  bottom = 0,
  fast,
  onScrolled,
  onLayout,
  startAt,
  register,
}: {
  rows: PageRows;
  /** The walls the rows pinch out into; without it there is no pinch. */
  wall?: PageWall<T>;
  /** The level the rows rest at: 0, the rows given, or one of {@link WALL_COLUMNS} after it. */
  zoom?: number;
  /** Told the level a pinch has come to. */
  onZoom?: (level: number) => void;
  /** Whether the rows can be pinched now. */
  enabled?: boolean;
  /** Over the rows, scrolling away with them. */
  header?: ReactNode;
  /** How tall the heading was when last measured, for the first rows put up to be the right ones. */
  headed?: number;
  /** Told how tall the heading is, as it is laid out. */
  onHeaded?: (height: number) => void;
  footer?: ReactNode;
  /** In the rows' place where there are none. */
  empty?: ReactNode;
  /** Room at the top and the foot of the page, under the bars laid over it. */
  top?: number;
  bottom?: number;
  /** The page's scroll bar, held by the screen: what else there asks where the page is reads it there. */
  fast: FastScroll;
  /** Told of each step the page scrolls. */
  onScrolled?: (y: number) => void;
  onLayout?: (event: LayoutChangeEvent) => void;
  /** Where the page starts: a list's `contentOffset`, and to be kept the same object as that is (`useStartingOffset`). */
  startAt?: { x: number; y: number };
  register?: (api: PageApi | null) => void;
}) {
  const screen = useWindowDimensions();
  const reader = useScreenReader();
  const scroller = useRef<ScrollView>(null);
  const [head, setHead] = useState(headed);
  const [wide, setWide] = useState(screen.width);
  const [stand, setStand] = useState<Stand>(() => ({ level: within(zoom), tops: NO_TOPS, mark: 0, held: 0, turn: false }));
  // The levels up besides the one at rest: none, until two fingers are down, and then those a step could go to.
  const [awake, setAwake] = useState<ReadonlySet<number>>(NO_LEVELS);
  const pinched = enabled && wall != null && rows.places != null;
  /*
    Where the page is, as each level sees it: the one at rest where the page
    is, and one about to come where the page will be once it has, so that
    the rows it has up are those that will be in sight.
  */
  const [views] = useState<Store<Where>[]>(() => WALL_COLUMNS.map(() => createStore({ y: startAt?.y ?? 0, top: top + headed, tall: screen.height })));
  // The level at rest, for what is made once and asks later: the same as `stand.level`, read outside a drawing.
  const [resting] = useState(() => keptHere(within(zoom)));
  useEffect(() => {
    for (const view of views) {
      const at = view.get();
      if (at.top !== top + head) view.set({ ...at, top: top + head });
    }
  }, [head, top, views]);

  /*
    The levels worked out: the one at rest, any that is up, and those a
    pinch could step to from here, for a step to know where its entry goes
    before anything of that level is drawn. One memo to a level, a hook not
    being called in a loop.
  */
  const on = (level: number) => level === stand.level || awake.has(level) || (pinched && level <= DEEPEST && Math.abs(level - stand.level) <= 1);
  const sheet1 = useWallSheet(wall, 1, on(1), wide, screen.fontScale, reader);
  const sheet2 = useWallSheet(wall, 2, on(2), wide, screen.fontScale, reader);
  const sheet3 = useWallSheet(wall, 3, on(3), wide, screen.fontScale, reader);
  const sheet4 = useWallSheet(wall, 4, on(4), wide, screen.fontScale, reader);
  const sheet5 = useWallSheet(wall, 5, on(5), wide, screen.fontScale, reader);
  const sheets = [rows, sheet1, sheet2, sheet3, sheet4, sheet5];
  const sheet = sheets[stand.level] ?? rows;
  const { laid } = sheet;

  // What a pinch asks about when it comes, as it was last drawn: read outside a drawing, as `resting` is.
  const [known] = useState(() => keptHere({ sheets, top, wide, foot: 0 }));
  useEffect(() => {
    known.set({ sheets, top, wide, foot: known.get().foot });
  });

  // The newest of what the screen wants told, for the scroll's own handler, which is made once.
  const [heard] = useState(() => keptHere(onScrolled));
  const [told] = useState(() => keptHere(onZoom));
  useEffect(() => {
    heard.set(onScrolled);
    told.set(onZoom);
  });
  // The bar is moved by the phone itself from the scrolling, and the rest told from here: see `FastScroller`.
  const onScroll = useMemo(
    () =>
      Native.event([{ nativeEvent: { contentOffset: { y: fast.scrollY } } }], {
        useNativeDriver: true,
        listener: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
          const y = event.nativeEvent.contentOffset.y;
          fast.onScroll(y);
          const view = views[resting.get()];
          const at = view?.get();
          if (view && at && at.y !== y) view.set({ ...at, y });
          heard.get()?.(y);
        },
      }),
    [fast, heard, resting, views]
  );

  const go = useCallback(
    (offset: number, animated: boolean) => {
      /*
        Taken somewhere in one go, the rows there are asked for now rather
        than when the phone says it has arrived, a frame or two of nothing
        later. Never past the end: the phone stops there and says nothing
        more, and the rows asked for would be none.
      */
      if (!animated) {
        const room = fast.content.get() - fast.viewport.get();
        const y = Math.max(0, room > 0 ? Math.min(offset, room) : offset);
        const view = views[resting.get()];
        const at = view?.get();
        if (view && at && at.y !== y) view.set({ ...at, y });
      }
      scroller.current?.scrollTo({ y: offset, animated });
    },
    [fast, resting, views]
  );
  useEffect(() => {
    register?.({ scrollToOffset: ({ offset, animated }) => go(offset, animated) });
    return () => register?.(null);
  }, [go, register]);

  // The level being left and the one being gone to, and how far between: at rest the two are one.
  const leaving = useSharedValue(stand.level);
  const coming = useSharedValue(stand.level);
  const progress = useSharedValue(1);
  /*
    Where the entry carried is in each level a step could go between, found
    as the fingers come down and again after each step; null until then,
    and no step is taken without it, a level's place on the page being part
    of it.
  */
  const carried = useSharedValue<(Carried | null)[] | null>(null);
  // Where the entry's picture is in each of the two, as the step begins, and how far the one coming is moved.
  const fromX = useSharedValue(0);
  const fromY = useSharedValue(0);
  const fromW = useSharedValue(0);
  const fromH = useSharedValue(0);
  const toX = useSharedValue(0);
  const toY = useSharedValue(0);
  const toW = useSharedValue(0);
  const toH = useSharedValue(0);
  const toT = useSharedValue(0);
  const width = useSharedValue(wide);
  // The pinch's own measure when the last step was taken, and whether this pinch has taken one yet.
  const base = useSharedValue(1);
  const stepped = useSharedValue(false);
  // How far the page will go for each level a step could go to, and where across the rows the fingers last were.
  const [moves] = useState(() => keptHere<Readonly<Record<number, number>>>({}));
  const [fingers] = useState(() => keptHere(screen.width / 2));
  const [sleeper] = useState(() => keptHere<ReturnType<typeof setTimeout> | null>(null));
  // How much taller the rows are held than they are: see `land`.
  const [spare] = useState(() => keptHere(0));

  /*
    A step from the level at rest to another worked out: the entry carried,
    how far the page goes, and where the entry's picture is in each.

    With any of the heading in sight nothing goes anywhere: the rows change
    in their place, carried by their first entry, at their top. Otherwise
    the entry is the one at the middle of the screen, under the fingers
    across, and the page goes as far as puts its row in the other level
    where its row is in this one -- but not back up to where the heading
    shows, nor past the end the page will have.
  */
  const aim = (to: number, x: number): { move: number; was: Carried; will: Carried } | null => {
    const { sheets: all, top: room, foot } = known.get();
    const from = resting.get();
    const here = all[from];
    const there = all[to];
    const at = views[from]?.get();
    if (!here?.places || !there?.places || !at || here.laid.count === 0) return null;
    const heading = at.top - room;
    let entry = 0;
    let move = 0;
    if (at.y >= heading) {
      entry = here.places.entryAt(here.laid.at(at.y + at.tall / 2 - at.top), x);
      const middle = (of: Laid, row: number) => (of.topOf(row) + of.topOf(row + 1)) / 2;
      const wanted = at.y + middle(there.laid, there.places.rowOf(entry)) - middle(here.laid, here.places.rowOf(entry));
      const end = at.top + there.laid.height + foot - at.tall;
      move = PixelRatio.roundToNearestPixel(Math.max(0, Math.min(Math.max(wanted, heading), end)) - at.y);
    }
    const was = here.places.pictureOf(entry);
    const will = there.places.pictureOf(entry);
    if (!was || !will) return null;
    return { move, was: { ...was, t: 0, h: here.laid.height }, will: { ...will, t: -move, h: there.laid.height } };
  };
  /*
    As the fingers come down, and again once a step has landed: the levels
    either side of the one at rest put up, each where it will be seen, its
    rows those that will be in sight, and the steps to them handed to the
    thread that draws, for one to begin the moment it is taken.
  */
  const line = (x: number) => {
    fingers.set(x);
    const from = resting.get();
    const at = views[from]?.get();
    const around = [from - 1, from + 1].filter((level) => level >= 0 && level <= DEEPEST);
    const places: (Carried | null)[] = WALL_COLUMNS.map(() => null);
    const tops: Record<number, number> = {};
    const going: Record<number, number> = {};
    for (const to of around) {
      const aimed = aim(to, x);
      if (!aimed || !at) continue;
      views[to]?.set({ ...at, y: at.y + aimed.move });
      tops[to] = -aimed.move;
      going[to] = aimed.move;
      places[from] = aimed.was;
      places[to] = aimed.will;
    }
    moves.set(going);
    setAwake((now) => (around.every((level) => now.has(level)) && now.size === around.length ? now : new Set(around)));
    setStand((now) => (around.every((level) => (now.tops[level] ?? 0) === (tops[level] ?? 0)) ? now : { ...now, tops }));
    carried.set(places);
  };
  // The fingers down: whatever was about to take the levels down is called off.
  const wake = (x: number) => {
    if (sleeper.get()) clearTimeout(sleeper.get() ?? undefined);
    sleeper.set(null);
    line(x);
  };
  // Once the fingers are off and any step has run its course, the levels put up for them are taken down again.
  const sleepSoon = () => {
    if (sleeper.get()) clearTimeout(sleeper.get() ?? undefined);
    sleeper.set(
      setTimeout(() => {
        sleeper.set(null);
        carried.set(null);
        setAwake((now) => (now.size === 0 ? now : NO_LEVELS));
      }, SWITCH_MS + HELD_MS + 250)
    );
  };
  useEffect(
    () => () => {
      if (sleeper.get()) clearTimeout(sleeper.get() ?? undefined);
    },
    [sleeper]
  );
  /*
    A level come to rest: the level it is, the page taken to its new place
    and the level back to its own, all in one drawing.

    The page is moved by the phone itself as it puts that drawing up: the
    mark, a point of the page that holds nothing, is moved as far as the page
    is to go, and the phone, told to keep the mark where it is on the screen
    (`maintainVisibleContentPosition`), scrolls by as much in the same
    breath. Scrolled from here it would be a frame early or late, and the
    rows seen to jump there and back.

    Scrolled so, the phone draws the page where it now is only a frame
    later (a view scrolled asks to be drawn again with the next frame, and
    this is done as a frame is begun), while the level is back at its own
    place in this one: for a frame the rows were as far off as the page had
    to go. Not where the rows grew taller in the same drawing, which had it
    drawn again at once. So the page is given something of its own that
    changes with every landing (`turn`: one of two fills, both nothing to
    see), for which it is drawn again in the frame it is scrolled in.

    A level shorter than the one before it would have the phone pull the
    page up to its new end first and then go on from there by the same
    distance, too far: the rows keep the taller of the two heights until
    the page is where it is going (`held`). The scroll bar is told how
    long the page will be rather than how long it is held (`spare`): told
    the held length, its thumb came up in one place and went to another as
    the rows were let go, and looked like the page shaking.
  */
  const land = (level: number, move: number) => {
    const from = resting.get();
    const all = known.get().sheets;
    const at = views[from]?.get();
    if (at) views[level]?.set({ ...at, y: at.y + move });
    resting.set(level);
    const lost = Math.max(0, (all[from]?.laid.height ?? 0) - (all[level]?.laid.height ?? 0));
    fast.onContentSizeChange(0, fast.content.get() + spare.get() - lost);
    spare.set(lost);
    setStand((now) => ({
      level,
      tops: NO_TOPS,
      mark: now.mark + move,
      turn: !now.turn,
      held: Math.max(all[from]?.laid.height ?? 0, all[level]?.laid.height ?? 0),
    }));
  };
  const arrive = (level: number) => {
    if (resting.get() === level) return;
    // A step of the pinch, felt as a slider's stop is (28 Nov).
    haptic('notches', 'tick');
    land(level, moves.get()[level] ?? 0);
    told.get()?.(level);
  };
  useEffect(() => {
    if (stand.held <= 0) return;
    const later = setTimeout(() => {
      spare.set(0);
      setStand((now) => (now.held > 0 ? { ...now, held: 0 } : now));
    }, HELD_MS);
    return () => clearTimeout(later);
  }, [stand.held, stand.level]);
  // Come to a level with the fingers still down, or only just off: lined up again from there, for the step after.
  useEffect(() => {
    if (awake.size > 0) line(fingers.get());
    // Only as the level changes: what is lined up is as the level was drawn then.
  }, [stand.level]);
  /*
    Told of a level from outside -- tracks being chosen, which are chosen
    from the list -- it is put there at once, by the same rule for where
    the page is afterwards. One it has come to itself it has already.
  */
  const wanted = within(zoom);
  useEffect(() => {
    if (wanted === resting.get()) return;
    cancelAnimation(progress);
    carried.set(null);
    land(wanted, aim(wanted, known.get().wide / 2)?.move ?? 0);
    leaving.set(wanted);
    coming.set(wanted);
    progress.set(1);
  }, [wanted]);

  const pinch = Gesture.Pinch()
    .enabled(pinched)
    // Lined up as the second finger comes down, a frame or two before the pinch is sure enough to begin.
    .onTouchesDown((event) => {
      'worklet';
      const first = event.allTouches[0];
      const second = event.allTouches[1];
      if (first && second) runOnJS(wake)((first.x + second.x) / 2);
    })
    .onFinalize(() => {
      'worklet';
      runOnJS(sleepSoon)();
    })
    .onStart((event) => {
      'worklet';
      base.set(event.scale);
      stepped.set(false);
      runOnJS(wake)(event.focalX);
    })
    .onUpdate((event) => {
      'worklet';
      // One step at a time: the next waits for this one to have landed and the levels round it to be lined up.
      const now = coming.get();
      if (leaving.get() !== now) return;
      const ratio = event.scale / base.get();
      const at = stepped.get() ? STEP_ON : STEP_AT;
      let next = now;
      if (ratio <= 1 / at && now < DEEPEST) next = now + 1;
      else if (ratio >= at && now > 0) next = now - 1;
      if (next === now) return;
      const all = carried.get();
      const was = all?.[now];
      const will = all?.[next];
      if (!was || !will) return;
      base.set(event.scale);
      stepped.set(true);
      carried.set(null);
      fromX.set(was.x);
      fromY.set(was.y);
      fromW.set(was.w);
      fromH.set(was.h);
      toX.set(will.x);
      toY.set(will.y);
      toW.set(will.w);
      toH.set(will.h);
      toT.set(will.t);
      leaving.set(now);
      coming.set(next);
      progress.set(0);
      progress.set(
        withTiming(1, { duration: SWITCH_MS, easing: Easing.out(Easing.cubic) }, (finished) => {
          'worklet';
          if (finished) {
            leaving.set(next);
            runOnJS(arrive)(next);
          }
        })
      );
    });

  /*
    Each level drawn as if carried by the entry's picture: at rest, the one
    at rest as it is and the rest not at all; between two, the picture where
    it has got to on its way and how big, and each of the two moved and
    grown about it to have its own picture there, the one fading as the
    other comes. The one coming stands `toT` from its own place meanwhile
    (see `tops`), and its picture is to be that much further on.
  */
  const levelStyle = (level: number, from: number, to: number, p: number) => {
    'worklet';
    if (from === to || p >= 1) {
      return { opacity: level === to ? 1 : 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] };
    }
    if (level !== from && level !== to) return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] };
    const going = level === from;
    const ownX = going ? fromX.get() : toX.get();
    const ownY = going ? fromY.get() : toY.get();
    const ownW = going ? fromW.get() : toW.get();
    const ownH = going ? fromH.get() : toH.get();
    const ownT = going ? 0 : toT.get();
    const fade = going ? 1 - p : p;
    if (ownW <= 0 || fromW.get() <= 0 || toW.get() <= 0) {
      return { opacity: fade, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] };
    }
    const nowX = fromX.get() + (toX.get() - fromX.get()) * p;
    const nowY = fromY.get() + (toY.get() + toT.get() - fromY.get()) * p;
    const nowW = fromW.get() + (toW.get() - fromW.get()) * p;
    const scale = nowW / ownW;
    // A level grows about its middle, which for a long list is a long way down it.
    const middleX = width.get() / 2;
    const middleY = ownH / 2;
    return {
      opacity: fade,
      transform: [
        { translateX: nowX - middleX - scale * (ownX - middleX) },
        { translateY: nowY - ownT - middleY - scale * (ownY - middleY) },
        { scale },
      ],
    };
  };
  // The three it turns on read here and handed on, and one for each of WALL_COLUMNS: see `ZoomStack`.
  const style0 = useAnimatedStyle(() => levelStyle(0, leaving.get(), coming.get(), progress.get()));
  const style1 = useAnimatedStyle(() => levelStyle(1, leaving.get(), coming.get(), progress.get()));
  const style2 = useAnimatedStyle(() => levelStyle(2, leaving.get(), coming.get(), progress.get()));
  const style3 = useAnimatedStyle(() => levelStyle(3, leaving.get(), coming.get(), progress.get()));
  const style4 = useAnimatedStyle(() => levelStyle(4, leaving.get(), coming.get(), progress.get()));
  const style5 = useAnimatedStyle(() => levelStyle(5, leaving.get(), coming.get(), progress.get()));
  const moving = [style0, style1, style2, style3, style4, style5];

  const up = [...new Set([stand.level, ...awake])].sort((a, b) => a - b);

  return (
    <View style={styles.box}>
      <Native.ScrollView
        ref={scroller}
        style={stand.turn ? styles.turned : styles.unturned}
        removeClippedSubviews={CLIP_SUBVIEWS}
        {...followsScrolling}
        // The scroll bar beside it is the one: the page's own as well was two, never quite together.
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: top, paddingBottom: SPACE.s + bottom }}
        contentOffset={startAt}
        // The mark kept where it is on the screen as it is moved on the page: how the page goes to its place after a step (`land`).
        maintainVisibleContentPosition={KEEPS_MARK}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onContentSizeChange={(width: number, height: number) => fast.onContentSizeChange(width, height - spare.get())}
        onLayout={(event: LayoutChangeEvent) => {
          const { width: across, height: tall } = event.nativeEvent.layout;
          for (const view of views) {
            const at = view.get();
            if (at.tall !== tall) view.set({ ...at, tall });
          }
          setWide(across);
          width.set(across);
          fast.onLayout(event);
          onLayout?.(event);
        }}>
        {/* Four children and each a view of its own, whatever is in it: the mark is told of by its place among them (MARK_AT). */}
        <View
          collapsable={false}
          onLayout={(event) => {
            const height = event.nativeEvent.layout.height;
            setHead(height);
            onHeaded?.(height);
          }}>
          {header}
        </View>
        {laid.count === 0 ? (
          <View collapsable={false}>{empty}</View>
        ) : (
          <GestureDetector gesture={pinch}>
            <View collapsable={false} style={[styles.rows, { height: Math.max(laid.height, stand.held) }]}>
              {up.map((level) => {
                const drawn = sheets[level];
                if (!drawn) return null;
                const rests = level === stand.level;
                return (
                  <View
                    key={level}
                    collapsable={false}
                    pointerEvents={rests ? 'auto' : 'none'}
                    importantForAccessibility={rests ? 'auto' : 'no-hide-descendants'}
                    style={[styles.level, { top: rests ? 0 : (stand.tops[level] ?? 0), height: drawn.laid.height }]}>
                    <Animated.View style={[styles.fill, moving[level]]}>
                      <Rows where={views[level] ?? views[0]!} rows={drawn} />
                    </Animated.View>
                  </View>
                );
              })}
            </View>
          </GestureDetector>
        )}
        <View
          collapsable={false}
          onLayout={(event) => {
            // With the room under it, which the page ends with: how far the page goes past its rows.
            known.set({ ...known.get(), foot: event.nativeEvent.layout.height + SPACE.s + bottom });
          }}>
          {footer}
        </View>
        <View collapsable={false} pointerEvents="none" style={[styles.mark, { top: stand.mark }]} />
      </Native.ScrollView>
      <FastScroller
        fast={fast}
        count={laid.count}
        labelAt={sheet.labelOf}
        coverAt={sheet.coverOf}
        scrollTo={(offset) => go(offset, false)}
        indexAt={(offset) => laid.at(offset - head)}
        top={top}
        bottom={bottom}
      />
    </View>
  );
}

/**
 * The rows of the wall at a level, where it is wanted ([on]): worked out
 * with `wall.ts`, as a list's walls are, and drawn by the same row
 * (`WallLine`).
 */
function useWallSheet<T>(wall: PageWall<T> | undefined, level: number, on: boolean, width: number, fontScale: number, reader: boolean): PageRows | null {
  return useMemo(() => {
    const columns = WALL_COLUMNS[level];
    if (!wall || !on || !columns || width <= 0) return null;
    const { items, keyOf, titleOf, detailOf, sectionOf, renderCover, pictureNow, pictureAsk, markOf, sleeveOf, onPress, onLongPress, holdLabel } = wall;
    const measure = wallMeasure(columns, width, fontScale, detailOf != null, reader);
    const { rows, rowOf } = wallRows(items, columns, sectionOf);
    const tops = [0];
    for (const row of rows) tops.push((tops[tops.length - 1] ?? 0) + (row.kind === 'head' ? measure.headHeight : measure.rowHeight));
    // The covers of a row, or of the one under it where the row is a heading.
    const cellsAt = (index: number) => {
      const row = rows[index]?.kind === 'row' ? rows[index] : rows[index + 1];
      return row?.kind === 'row' ? row.cells : null;
    };
    return {
      laid: laidAt(tops),
      keyOf: (row) => rows[row]?.key ?? String(row),
      render: (row) => {
        const line = rows[row];
        return line ? (
          <WallLine
            row={line}
            measure={measure}
            keyOf={keyOf}
            titleOf={titleOf}
            detailOf={detailOf}
            renderCover={renderCover}
            pictureNow={pictureNow}
            pictureAsk={pictureAsk}
            markOf={markOf}
            onPress={onPress}
            onLongPress={onLongPress}
            holdLabel={holdLabel}
          />
        ) : null;
      },
      labelOf: (row) => rows[row]?.label ?? '',
      coverOf: sleeveOf
        ? (row) => {
            const first = cellsAt(row)?.[0];
            return first ? sleeveOf(first.item) : null;
          }
        : undefined,
      places: {
        rowOf: (entry) => rowOf[Math.max(0, Math.min(rowOf.length - 1, entry))] ?? 0,
        entryAt: (row, x) => {
          const cells = cellsAt(row);
          return cells?.[Math.min(cells.length - 1, wallCellAt(measure, x))]?.at ?? 0;
        },
        pictureOf: (entry) => {
          const index = rowOf[entry];
          const cells = index == null ? null : cellsAt(index);
          const first = cells?.[0];
          if (index == null || !first || measure.cell <= 0) return null;
          return { x: WALL_PAD + (entry - first.at) * (measure.cell + measure.gap), y: tops[index] ?? 0, w: measure.cell };
        },
      },
    };
  }, [fontScale, level, on, reader, wall, width]);
}

/*
  The rows that are up, each where it goes. By itself, and drawn again only
  for which rows those are: the page round it is not drawn for a row coming
  or going, nor its heading.
*/
const Rows = memo(function Rows({ where, rows }: { where: Store<Where>; rows: PageRows }) {
  const { laid, keyOf, render } = rows;
  const [span, setSpan] = useState<Span>(() => {
    const { y, top, tall } = where.get();
    return spanBetween(laid, y - top, y - top + tall);
  });
  // What is up, for the step below to go on from: the same as `span`, read outside a drawing.
  const [up] = useState(() => keptHere(span));
  useEffect(() => {
    let frame: number | null = null;
    let before = where.get().y;
    let down = true;
    const step = () => {
      if (frame != null) cancelAnimationFrame(frame);
      frame = null;
      const { y, top, tall } = where.get();
      if (y !== before) down = y > before;
      before = y;
      const from = y - top;
      const seen = spanBetween(laid, from, from + tall);
      const wanted = spanBetween(laid, from - tall * KEPT, from + tall * (1 + KEPT));
      const next = nextSpan(up.get(), seen, wanted, MOST, down);
      if (!sameSpan(next, up.get())) {
        up.set(next);
        setSpan(next);
      }
      // Not all that is wanted yet: the rest at the next frames, a few rows at each, whether the page moves or not.
      if (!sameSpan(next, wanted)) frame = requestAnimationFrame(step);
    };
    step();
    const stop = where.subscribe(step);
    return () => {
      stop();
      if (frame != null) cancelAnimationFrame(frame);
    };
  }, [laid, up, where]);

  // Within the rows there are now: fewer than when the run was worked out, until it is worked out again.
  const first = Math.max(0, span.first);
  const last = Math.min(laid.count - 1, span.last);
  const out: ReactElement[] = [];
  for (let row = first; row <= last; row += 1) {
    const at = laid.topOf(row);
    out.push(<Row key={keyOf(row)} row={row} top={at} height={laid.topOf(row + 1) - at} render={render} />);
  }
  return <>{out}</>;
});

/** A row at its place. Drawn again only where it, or how rows are drawn, is another. */
const Row = memo(function Row({
  row,
  top,
  height,
  render,
}: {
  row: number;
  top: number;
  height: number;
  render: (row: number) => ReactNode;
}) {
  return <View style={[styles.row, { top, height }]}>{render(row)}</View>;
});

const styles = StyleSheet.create({
  box: { flex: 1 },
  // A level grown past the rows' place as it goes is cut there, not drawn over the heading.
  rows: { overflow: 'hidden' },
  level: { position: 'absolute', left: 0, right: 0 },
  fill: { flex: 1 },
  // A point of the page that holds nothing: see `land`.
  mark: { position: 'absolute', left: 0, width: 0, height: 0 },
  // Two fills that are both nothing: see `land`.
  unturned: { backgroundColor: 'rgba(0, 0, 0, 0)' },
  turned: { backgroundColor: 'rgba(0, 0, 1, 0)' },
  row: { position: 'absolute', left: 0, right: 0 },
});
