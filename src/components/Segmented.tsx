import { use, useEffect, useRef, useState, type ReactNode } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { controlFace, controlMark, InControlBar, usePaneFace } from './ControlBar';
import { CONTROL, LEADING, SPACE, TYPE, TOUCH, controlInner, lineFor } from '../lib/theme/measures';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { FadingScroll, MoreSigns } from './FadingScroll';
import { FittedText } from './FittedText';
import { Pressable } from './Pressable';
import { SlidingMark } from './SlidingMark';
import { makeStyles, outlined, outlineWidth } from '../lib/theme/index';
import { ControlLens, useControlHalo } from './Frosted';
import { haptic } from '../lib/ui/haptics';
import { motionReduced } from '../lib/ui/motion';
import { insideBorder, withPlace, type Place } from '../lib/ui/segmented';
import { ACROSS_BEFORE, FLICK, HOLD_TO_SLIDE_MS, PAUSE_TO_TAKE_MS, SLIDE_AFTER, SlideAlong, tabSlide } from '../lib/ui/slideAlong';

/** One of the choices: what it says, and what it is. */
/** How far a sign at a sliding tray's end moves it, as a share of what is in sight. */
const SLIDE_SHARE = 0.65;


export type SegmentedOption<Value extends string | number> = {
  value: Value;
  label: string;
  /** A line under the label, for choices that need saying more of: laid out one under another (`stack`). */
  hint?: string;
  /** What a screen reader says in place of the label, where the label alone is not enough. */
  accessibilityLabel?: string;
  /**
   * A sign drawn in place of the label, in [ink], the colour the label would
   * be: for choices a picture says better than a word (the corners, 26 Nov,
   * Kayra). The label is still what a screen reader says.
   */
  mark?: (ink: string) => ReactNode;
  accessibilityHint?: string;
  disabled?: boolean;
};

/**
 * One of a row of choices, of which one is the answer: a segmented switch,
 * a row of chips, a few tabs.
 *
 * There were a dozen of these, each drawn by its own screen, and each told
 * which was chosen by filling that one in: the fill vanished under one choice
 * and appeared under the next, and a wash spread under the finger on the way.
 * Here the fill is one mark, drawn once and moved to whichever is chosen (see
 * `SlidingMark`), as the tab bar's is; the eye follows it from where the
 * answer was to where it went. With the mark saying what was pressed, the
 * choices take no wash. Only the chosen label changes, heavier as well as in
 * the colour written on the mark, so that it is not colour alone that says
 * which.
 *
 * Three looks, and two sizes of each, which are the looks the screens already
 * had with their small differences settled:
 *
 * - `tray`: the choices share a tray that is a step off what it lies on, and
 *   the mark is the chosen one's fill (`selected`). For the few ways of
 *   looking at one thing: views, periods, tabs, the kind of list to make.
 * - `chips`: each choice a plate of its own, and the mark a fill over the
 *   chosen one. `strong`, on a card or a sheet, fills in the primary colour,
 *   since a plate there is already the fill a tray's mark would be; `quiet`,
 *   on the page itself, is a tray's choice set loose.
 * - `outline`: each choice an edge with nothing in it, and the mark the accent
 *   held back, for the controls about sound that draw in the accent.
 *
 * Choices take what their words need (`fit`), share the width evenly
 * (`fill`), or stand one under another (`stack`); fitted ones may run on to
 * more lines, and the mark follows them down as well as along. A tray that
 * [scrolls] keeps its words at their size whatever their number, sharing the
 * width while they fit and running on past its end, which fades, once they do
 * not; the chosen one is brought into sight (24 Nov, Kayra: the library's
 * views, whose words grew smaller with each view put on the switch).
 *
 * To a screen reader the row is tabs (`tab`), a group of which one is checked
 * (`radio`), or buttons of which one is selected (`button`: where pressing the
 * chosen one again does something, such as starting the timer afresh).
 *
 * The styles at the end are for a screen with a palette of its own rather than
 * the theme's — the game, which is always dark — and for laying the row out
 * among its neighbours; the looks themselves are not meant to be redrawn
 * place by place.
 */
export function Segmented<Value extends string | number>({
  options,
  value,
  onChange,
  onPressIn,
  onPressOut,
  role = 'radio',
  variant = 'tray',
  size: sized,
  tone = 'strong',
  layout: laid,
  wrap: wraps,
  scrolls = false,
  slides = true,
  disabled = false,
  accessibilityLabel,
  hitSlop,
  onLayout,
  style,
  optionStyle,
  plateStyle,
  markStyle,
  labelStyle,
  chosenLabelStyle,
}: {
  options: readonly SegmentedOption<Value>[];
  /** The one chosen; none, or one not among them, where nothing here is the answer (a curve changed by hand). */
  value: Value | null;
  onChange: (value: Value) => void;
  /** A finger come down on a choice, before it is let go: for what it opens to be made ready. */
  onPressIn?: (value: Value) => void;
  /** And lifted, or gone off it. */
  onPressOut?: () => void;
  role?: 'tab' | 'radio' | 'button';
  variant?: 'tray' | 'chips' | 'outline';
  /** `compact` unless told otherwise for a tray, which reads as a row of tabs and was taller than it needed to be (23 Nov, Kayra); `regular` for the rest. */
  size?: 'compact' | 'regular';
  /** Chips only: on a card or sheet (`strong`), or on the page (`quiet`). */
  tone?: 'strong' | 'quiet';
  layout?: 'fit' | 'fill' | 'stack';
  wrap?: boolean;
  /** A tray only: on one line, its words at their size, scrolled sideways where there are more than fit. */
  scrolls?: boolean;
  /**
   * Chosen by sliding a finger along the row as well as by tapping (4 Dec,
   * Kayra): the mark follows the finger from choice to choice, a tick felt
   * at each, and the one under it is chosen as it is lifted; a flick goes one
   * on that way. A row that [scrolls], or chips kept to one line ([wrap]
   * false), is held a moment first, so that a drag still scrolls it. Not for
   * a row laid one under another or run on to more lines, where along is no
   * one way. Every row's unless it says otherwise
   * (4 Dec, Kayra, after trying it on the library's and Search's).
   */
  slides?: boolean;
  /** The whole row: shown, and not live. */
  disabled?: boolean;
  accessibilityLabel?: string;
  hitSlop?: PressableProps['hitSlop'];
  onLayout?: (event: LayoutChangeEvent) => void;
  style?: StyleProp<ViewStyle>;
  optionStyle?: StyleProp<ViewStyle>;
  /** In place of the look's plate under each choice, and of its mark: for a screen with a palette of its own. */
  plateStyle?: StyleProp<ViewStyle>;
  markStyle?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
  chosenLabelStyle?: StyleProp<TextStyle>;
}) {
  const styles = useStyles();
  /** Where each choice lies in the row, by its value: what the mark and the plates are laid by. */
  const [places, setPlaces] = useState<Record<string, Place>>({});

  // Trays share their width and keep to one line; chips take what their words need and run on.
  const layout = laid ?? (variant === 'tray' ? 'fill' : 'fit');
  const size = sized ?? (variant === 'tray' ? 'compact' : 'regular');
  const wrap = wraps ?? variant !== 'tray';
  const compact = size === 'compact';
  // On the bar along the top of a tab, the face every control there has (`controlFace`): a tray whole, chips each.
  const onBar = use(InControlBar);
  // Its words glowing on the page's colour where it is a lens: see `lensHalo`.
  // The glow round writing on glass, not round the chosen one's, which is on its own fill: a dark glow round dark words on amber was a smudge (5 Dec, Kayra).
  const halo = useControlHalo();
  // On the top bar's pane, no glass of its own: a light fill, and a fuller one for the chosen (`OnPane`).
  const pane = usePaneFace();
  const look =
    onBar && variant === 'tray'
      ? {
          row: [compact ? styles.trayCompact : styles.tray, styles.barTray, pane?.face],
          cell: [layout === 'stack' ? styles.trayStackCell : compact ? styles.trayCompactCell : styles.trayCell, styles.barInner],
          plate: null,
          // The chosen one's mark on the bar, as a chip's there (`controlMark`): its fill alone was hardly told from the face off the pane (1 Dec, Kayra).
          mark: [styles.barMark, pane?.mark],
          label: compact ? styles.trayCompactLabel : styles.trayLabel,
          chosen: styles.trayLabelOn,
        }
      : onBar && variant === 'chips'
        ? {
            row: compact ? styles.looseCompact : styles.loose,
            cell: [compact ? styles.chipCompactCell : styles.chipCell, styles.barChip],
            plate: [styles.barPlate, pane?.face],
            mark: [styles.barMark, pane?.mark],
            label: styles.trayLabel,
            chosen: styles.trayLabelOn,
          }
    : variant === 'tray'
      ? {
          row: compact ? styles.trayCompact : styles.tray,
          cell: layout === 'stack' ? styles.trayStackCell : compact ? styles.trayCompactCell : styles.trayCell,
          plate: null,
          mark: styles.trayMark,
          label: compact ? styles.trayCompactLabel : styles.trayLabel,
          chosen: styles.trayLabelOn,
        }
      : variant === 'chips'
        ? {
            row: compact ? styles.looseCompact : styles.loose,
            cell: compact ? styles.chipCompactCell : styles.chipCell,
            plate: tone === 'quiet' ? styles.chipQuietPlate : styles.chipPlate,
            mark: tone === 'quiet' ? styles.chipQuietMark : styles.chipMark,
            label: tone === 'quiet' ? styles.chipQuietLabel : styles.chipLabel,
            chosen: tone === 'quiet' ? styles.chipQuietLabelOn : styles.chipLabelOn,
          }
        : {
            row: compact ? styles.looseCompact : styles.loose,
            cell: compact ? styles.outlineCompactCell : styles.outlineCell,
            plate: styles.outlinePlate,
            mark: styles.outlineMark,
            label: styles.outlineLabel,
            chosen: styles.outlineLabelOn,
          };

  // A palette of its own, where a screen has one, in place of the theme's.
  const plate = plateStyle ?? look.plate;
  const mark = markStyle ?? look.mark;
  const sliding = scrolls && variant === 'tray';
  // Whether there is more of the tray to slide to, either way: for its signs (`MoreSigns`).
  const [more, setMore] = useState({ before: false, after: false });
  const rowStyle: StyleProp<ViewStyle> = [look.row, layout === 'stack' ? styles.stack : wrap && !sliding ? styles.wrap : null, style, disabled && styles.dim];
  const barCell = onBar && variant === 'outline' ? styles.barTall : null;
  /*
    The mark and the plates are laid inside the row's border and a choice is
    measured from outside it, so they are taken back by its width; and they
    are rounded as the choices are, whatever a place has made of those.
  */
  // Scrolled, they are measured inside what scrolls, which is inside the border already.
  const border = sliding ? 0 : (StyleSheet.flatten(rowStyle).borderWidth ?? 0);
  const corner = StyleSheet.flatten<ViewStyle>([look.cell, optionStyle]).borderRadius;
  /*
    Slid along (`slides`): the choice under the finger, which the mark goes
    to for as long as the finger is down, and the one it came down on.
  */
  const [hover, setHover] = useState<Value | null>(null);
  const [slid] = useState(() => new SlideAlong<Value>());
  const shown = hover ?? value;
  const chosenPlace = shown == null ? null : insideBorder(places[String(shown)], border);

  /*
    The chosen one brought to the middle, as far as the tray goes either way:
    as it is chosen, and as the tray is first laid out with it somewhere past
    the end. Only brought into sight, one chosen at the edge stood there half
    seen (26 Nov, Kayra: "what is pressed comes towards the middle").
  */
  const scroller = useRef<ScrollView | null>(null);
  const along = useRef(0);
  const wide = useRef(0);
  const [seen, setSeen] = useState(0);
  const chosenX = chosenPlace?.x ?? null;
  const chosenWidth = chosenPlace?.width ?? 0;
  const slideTo = (x: number) => {
    const to = Math.max(0, Math.min(x, wide.current - seen));
    if (Math.abs(to - along.current) > 1) scroller.current?.scrollTo({ x: to, animated: !motionReduced() });
  };
  useEffect(() => {
    if (!sliding || chosenX == null || seen === 0) return;
    slideTo(chosenX + chosenWidth / 2 - seen / 2);
  }, [sliding, chosenX, chosenWidth, seen]);
  // A sign at an end pressed: on that way by most of what is in sight, as a page is turned.
  const slideBy = (way: -1 | 1) => slideTo(along.current + way * seen * SLIDE_SHARE);

  /*
    The finger's place along the row, as the choices' places are measured: in
    a tray that scrolls, from the start of what scrolls rather than of what is
    in sight.
  */
  const live = options.filter((option) => !option.disabled);
  const under = (x: number): Value | null => {
    const at = sliding ? slid.inScroll(x) : x;
    let nearest: Value | null = null;
    let distance = Infinity;
    for (const option of live) {
      const place = places[String(option.value)];
      if (!place) continue;
      if (at >= place.x && at < place.x + place.width) return option.value;
      const off = Math.abs(at - (place.x + place.width / 2));
      if (off < distance) {
        distance = off;
        nearest = option.value;
      }
    }
    return nearest;
  };
  const besideOf = (from: Value | null, way: number): Value | null => {
    const index = live.findIndex((option) => option.value === from);
    if (index < 0) return null;
    return live[Math.max(0, Math.min(live.length - 1, index + way))]?.value ?? null;
  };
  /*
    Each choice taken as the finger comes to it, or stops on it, where that
    is chosen for the bars (`tabSlide`); not a row whose press does
    something, which would be done at every choice passed.
  */
  const chosenSlide = tabSlide.useChoice();
  const takesAsItGoes = role === 'button' ? 'off' : chosenSlide;
  const hoverTo = (next: Value | null) => {
    if (next == null || next === slid.hovering()) return;
    slid.hover(next);
    setHover(next);
    haptic('choices', 'tick');
    if (next === value) return;
    if (takesAsItGoes === 'live') onChange(next);
    else if (takesAsItGoes === 'pause') slid.after(PAUSE_TO_TAKE_MS, () => {
      if (slid.hovering() === next) onChange(next);
    });
  };
  const canSlide = slides && !disabled && layout !== 'stack' && (sliding || !wrap);
  const slide = Gesture.Pan()
    .enabled(canSlide)
    .runOnJS(true)
    .failOffsetY([-ACROSS_BEFORE, ACROSS_BEFORE])
    .onStart((event) => {
      const at = under(event.x);
      slid.begin(at);
      setHover(at);
    })
    .onUpdate((event) => hoverTo(under(event.x)))
    .onEnd((event) => {
      let to = slid.hovering();
      // A flick that has not left the choice it began on goes one on, the way it was flicked.
      if (Math.abs(event.velocityX) > FLICK && to === slid.startedOn()) to = besideOf(to, Math.sign(event.velocityX));
      if (to != null && to !== value) {
        if (to !== slid.hovering()) haptic('choices', 'tick');
        onChange(to);
      }
    })
    .onFinalize(() => {
      slid.stopWaiting();
      slid.begin(null);
      setHover(null);
    });
  /*
    Chips or outlines kept to one line run on past the screen's edge, in a
    scroll laid round them by the page (the equalizer's curves, a podcast's
    years, the books' languages): held first as well, as a tray that scrolls
    is, or the slide took every sideways drag and the ones past the edge could
    not be scrolled to (21 Dec, Kayra: the equalizer's curves stayed off at
    the right).
  */
  const runsOn = sliding || (variant !== 'tray' && !wrap);
  if (runsOn) slide.activateAfterLongPress(HOLD_TO_SLIDE_MS);
  else slide.activeOffsetX([-SLIDE_AFTER, SLIDE_AFTER]);

  const choices = (
    <>
      {/*
        The plates under the mark, laid where the choices were measured: the
        mark has to pass over the others on its way, and a plate drawn by the
        choice itself would be over it, as the choice's words have to be.
      */}
      {plate
        ? options.map((option) => {
            const place = insideBorder(places[String(option.value)], border);
            if (!place) return null;
            return (
              <View
                key={String(option.value)}
                pointerEvents="none"
                style={[
                  styles.plate,
                  plate,
                  { left: place.x, top: place.y, width: place.width, height: place.height, borderRadius: corner },
                  option.disabled && styles.dim,
                ]}>
                {/* Each chip on a bar that floats a lens of its own: see `ControlLens`. */}
                {onBar && !pane ? <ControlLens radius={typeof corner === 'number' ? corner : 0} /> : null}
              </View>
            );
          })
        : null}
      <SlidingMark place={chosenPlace} style={[mark, { borderRadius: corner }]} />
      {options.map((option) => {
        const key = String(option.value);
        const on = option.value === value;
        const off = disabled || option.disabled === true;
        /*
          Until a choice has been measured there is no mark or plate for it,
          and it is drawn as it would look, so that the first frame is not a
          row of bare words; from then on it is only its words.
        */
        const own = places[key] ? styles.bare : on ? mark : plate;
        return (
          <Pressable
            // No wash under the finger: the mark moving to the choice says it was pressed.
            key={key}
            onLayout={(event) => {
              const place = event.nativeEvent.layout;
              setPlaces((before) => withPlace(before, key, place));
            }}
            accessibilityRole={role}
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            accessibilityHint={option.accessibilityHint}
            accessibilityState={role === 'radio' ? { checked: on, disabled: off } : { selected: on, disabled: off }}
            disabled={off}
            hitSlop={hitSlop}
            style={[look.cell, barCell, sliding ? styles.sliding : layout === 'fill' && styles.fill, optionStyle, own, option.disabled && styles.dim]}
            onPressIn={onPressIn ? () => onPressIn(option.value) : undefined}
            onPressOut={onPressOut}
            onPress={() => {
              // Felt only where something changes, or where pressing the chosen one again does something.
              if (!on || role === 'button') haptic('choices', 'tick');
              onChange(option.value);
            }}>
            {/*
              On one line, made smaller to fit where it has to be rather than cut; laid one
              under another there is the width for as many lines as it takes.
            */}
            {option.mark ? (
              option.mark(StyleSheet.flatten([look.label, on && look.chosen]).color as string)
            ) : layout === 'stack' ? (
              <Text style={[look.label, labelStyle, on && look.chosen, on && chosenLabelStyle, on ? null : halo]}>{option.label}</Text>
            ) : (
              // In the middle of its choice: words made to fit take the whole of the room they are given, and stood at its start.
              <FittedText style={[look.label, styles.centredWords, labelStyle, on && look.chosen, on && chosenLabelStyle, on ? null : halo]} numberOfLines={1} minimumFontScale={0.85}>
                {option.label}
              </FittedText>
            )}
            {option.hint ? <Text style={styles.hint}>{option.hint}</Text> : null}
          </Pressable>
        );
      })}
    </>
  );

  return (
    <GestureDetector gesture={slide}>
    <View
      accessibilityRole={role === 'tab' ? 'tablist' : role === 'radio' ? 'radiogroup' : undefined}
      accessibilityLabel={accessibilityLabel}
      style={rowStyle}
      onLayout={onLayout}>
      {/* The tray on a bar that floats a lens: see `ControlLens`. */}
      {onBar && variant === 'tray' && !pane ? <ControlLens radius={StyleSheet.flatten(styles.barTray).borderRadius as number} /> : null}
      {sliding ? (
        <FadingScroll
          ref={scroller}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.scroll}
          contentContainerStyle={styles.scrolled}
          onLayout={(event) => {
            setSeen(event.nativeEvent.layout.width);
            slid.scrollIsAt(event.nativeEvent.layout.x);
          }}
          onScroll={(event) => {
            along.current = event.nativeEvent.contentOffset.x;
            slid.scrolledTo(event.nativeEvent.contentOffset.x);
          }}
          onContentSizeChange={(width) => {
            wide.current = width;
          }}
          onMore={setMore}>
          {choices}
        </FadingScroll>
      ) : (
        choices
      )}
      {/* Where there is more of it either way, a faint sign at that end (`MoreSigns`). */}
      {sliding ? <MoreSigns before={more.before} after={more.after} onBefore={() => slideBy(-1)} onAfter={() => slideBy(1)} textStyle={[look.label, labelStyle]} /> : null}
    </View>
    </GestureDetector>
  );
}

/**
 * One chip by itself, in the look of the chips above (`Segmented` `chips`):
 * for a row of them where each is not one of a set, but on or off by itself
 * ([role] `togglebutton`), or where some of the row are one of a set and the
 * rest each its own (the player's effects). [on] is filled.
 */
export function Chip({
  label,
  on,
  onPress,
  role = 'togglebutton',
  expanded,
  disabled = false,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  /** `button` for one among them that is not a choice but does something: shows more of them, [expanded] saying whether it has. */
  role?: 'radio' | 'togglebutton' | 'button';
  expanded?: boolean;
  disabled?: boolean;
}) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={role === 'button' ? { expanded, disabled } : { checked: on, disabled }}
      disabled={disabled}
      style={[styles.chipCell, on ? styles.chipMark : styles.chipPlate, disabled && styles.dim]}
      onPress={onPress}>
      <Text style={[styles.chipLabel, on && styles.chipLabelOn]}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((c) => {
  // An edge that is the whole of an outlined chip: drawn in every theme, and as wide as an outline where there are those.
  const edge = Math.max(StyleSheet.hairlineWidth, outlineWidth(c));
  const centred = { alignItems: 'center', justifyContent: 'center' } as const;
  return StyleSheet.create({
    barTall: { height: CONTROL.height },
    // The tray on the bar is the face of a control, its choices inside it a corner to match.
    // Cut to its corner, for the lens it is on a bar that floats (`ControlLens`).
    /*
      Not cut to its corner: what cut it was for a lens of its own, which on
      the pane the bar floats on it has none of, and the cut under a sliding
      tray's faded end was a dark hair round its far corners (26 Nov, Kayra).
    */
    barTray: { ...controlFace(c), padding: CONTROL.inset },
    barInner: { borderRadius: controlInner(c.radius.control) },
    // A chip on the bar is one face of its own, marked as a tray's choice is.
    barChip: { height: CONTROL.height, borderRadius: c.radius.control },
    barPlate: { ...controlFace(c), overflow: 'hidden' },
    barMark: controlMark(c),
    /*
      The tray's inner corners are its own less the room round the choices,
      so that the mark sits in it as one rounded shape inside another.
    */
    tray: { flexDirection: 'row', backgroundColor: c.surface, borderRadius: c.radius.control, padding: SPACE.xxs, ...outlined(c) },
    trayCompact: { flexDirection: 'row', backgroundColor: c.surface, borderRadius: c.radius.control, padding: SPACE.xxs, ...outlined(c) },
    // A finger's height: drawn as a strip of words in a bar, they were some thirty points to aim at.
    trayCell: { ...centred, minHeight: TOUCH.normal, paddingHorizontal: SPACE.m, borderRadius: c.radius.control },
    // As small as a legible word, for a switch beside something that wants the room more.
    trayCompactCell: { ...centred, paddingVertical: SPACE.s, paddingHorizontal: SPACE.m, borderRadius: c.radius.check },
    trayStackCell: { padding: SPACE.m, gap: SPACE.xs, borderRadius: c.radius.control },
    trayMark: { backgroundColor: c.selected },
    trayLabel: { color: c.textMuted, fontSize: TYPE.small, lineHeight: lineFor(TYPE.small) },
    trayCompactLabel: { color: c.textMuted, fontSize: TYPE.hint, lineHeight: lineFor(TYPE.hint) },
    trayLabelOn: { color: c.onSelected, fontWeight: '600' },

    loose: { flexDirection: 'row', gap: SPACE.s },
    looseCompact: { flexDirection: 'row', gap: SPACE.xs },
    /*
      Room for an edge in every chip, on or off, coloured or not, so that the
      words do not move as the mark comes and goes.
    */
    centredWords: { textAlign: 'center' },
    chipCell: { ...centred, minWidth: 40, minHeight: TOUCH.row, paddingHorizontal: SPACE.s, borderRadius: c.radius.check, borderWidth: outlineWidth(c) },
    chipCompactCell: { ...centred, minWidth: 32, paddingHorizontal: SPACE.s, paddingVertical: SPACE.xs, borderRadius: c.radius.check, borderWidth: outlineWidth(c) },
    chipPlate: { backgroundColor: c.surfaceRaised, ...outlined(c) },
    chipMark: { backgroundColor: c.primary, ...outlined(c, c.primary) },
    chipLabel: { color: c.textSecondary, fontSize: TYPE.small, lineHeight: lineFor(TYPE.small), fontVariant: ['tabular-nums'] },
    chipLabelOn: { color: c.onPrimary, fontWeight: '600' },
    chipQuietPlate: { backgroundColor: c.surface, ...outlined(c) },
    chipQuietMark: { backgroundColor: c.selected, ...outlined(c, c.selected) },
    chipQuietLabel: { color: c.textMuted, fontSize: TYPE.small, lineHeight: lineFor(TYPE.small), fontVariant: ['tabular-nums'] },
    chipQuietLabelOn: { color: c.onSelected, fontWeight: '600' },

    outlineCell: { ...centred, paddingHorizontal: SPACE.l, paddingVertical: SPACE.s, borderRadius: c.radius.pill, borderWidth: edge },
    outlineCompactCell: { ...centred, paddingHorizontal: SPACE.m, paddingVertical: SPACE.s, borderRadius: c.radius.pill, borderWidth: edge },
    outlinePlate: { borderWidth: edge, borderColor: c.borderStrong },
    // Ringed in the accent itself where there are outlines, since the fill is the accent held back
    // and is not far from the card it is on.
    outlineMark: { borderWidth: edge, backgroundColor: c.accentMuted, borderColor: c.accentMuted, ...outlined(c, c.accent) },
    outlineLabel: { color: c.textSecondary, fontSize: TYPE.small, lineHeight: lineFor(TYPE.small) },
    outlineLabelOn: { color: c.text, fontWeight: '600' },

    wrap: { flexWrap: 'wrap' },
    stack: { flexDirection: 'column' },
    fill: { flex: 1, minWidth: 0 },
    // In a tray that scrolls: as wide as its words at the least, sharing what is left over while they all fit.
    sliding: { flexGrow: 1, flexShrink: 0 },
    scroll: { flex: 1 },
    scrolled: { flexGrow: 1 },
    plate: { position: 'absolute' },
    bare: { backgroundColor: 'transparent', borderColor: 'transparent' },
    hint: { color: c.textFaint, fontSize: TYPE.hint, lineHeight: LEADING.small },
    dim: { opacity: 0.4 },
  });
});
