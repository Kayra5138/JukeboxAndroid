import { useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type TextLayoutEvent,
  type TextProps,
  type TextStyle,
} from 'react-native';

/**
 * Words made smaller to fit the room they are given, never cut, broken or
 * wrapped: on a bar, a button or a tray, whatever the language (2 Dec, Kayra:
 * SIRALAM, Dinlenm, GÖRÜNÜ).
 *
 * On one line ([numberOfLines] 1) they are measured and fitted here. Android's
 * own `adjustsFontSizeToFit` makes the words smaller only while they run to
 * more lines than they may have, and a line limit of one is held to by the
 * layout itself: a word too long was broken where it reached the edge and
 * its second line left off, and the size was never touched. So the words are
 * also laid out unseen at their own size and with all the room they want,
 * and, only once what is drawn is seen to be cut, drawn at the share of that
 * size the room they have comes to. Only then: words as wide as themselves,
 * as on a tray that scrolls, are never cut, and fitted to their own width
 * they went smaller and smaller with the pixel of difference between the two
 * layouts (2 Dec, Kayra: the tray's buttons shrank).
 *
 * On more lines, Android's own fitting, made again whenever the room changes:
 * it makes them smaller once, for the size the words have the first time
 * they are drawn, and never bigger again, so that drawn first in a room that
 * was still narrow they stayed small once it had grown (Search's Videos and
 * Playlists, until each had been pressed). Nor does it keep to
 * `minimumFontScale`, going down as far as four points.
 */
export function FittedText(props: TextProps) {
  return props.numberOfLines === 1 ? <OnALine {...props} /> : <OnLines {...props} />;
}

/** Shrunk a hair more than the sum says, so that rounding never leaves the last letter a pixel short. */
const SPARE = 0.97;
/** How much more room than they take, past the rounding, before words made smaller are made larger again. */
const ROOMIER = 1.05;

function OnALine({ onLayout, style, children, ...props }: TextProps) {
  /** The words' width at their own size, laid out unseen, the room for them, and whether what is drawn is cut: each told apart, in any order. */
  const natural = useRef(0);
  const room = useRef(0);
  const cut = useRef(false);
  /** How much of their own size they are drawn at. */
  const [scale, setScale] = useState(1);
  /*
    The width of what they are in, from a line laid across it unseen, and
    what it was when they were last made smaller. Words only as wide as
    themselves are given no more room than they take, so once made smaller
    for a moment -- the phone turned, the room narrow on the way round --
    they never saw room enough to grow again, and stayed small (3 Dec,
    Kayra: "Original audio"). What they are in says how much there is; it
    is tried once for each width it comes to, so that words beside others
    in a row, which it overstates, are not grown and cut over and over.
  */
  const around = useRef(0);
  const shrunkAt = useRef(-1);
  const flat: TextStyle = StyleSheet.flatten(style) ?? {};
  const size = flat.fontSize ?? 14;
  const sides =
    points(flat.paddingLeft ?? flat.paddingStart ?? flat.paddingHorizontal ?? flat.padding) +
    points(flat.paddingRight ?? flat.paddingEnd ?? flat.paddingHorizontal ?? flat.padding);

  const fit = () => {
    const wanted = natural.current;
    const width = room.current;
    if (width <= 0 || wanted <= 0) return;
    setScale((now) => {
      const fitted = Math.min(1, (width * SPARE) / wanted);
      // Cut, smaller, and by a step at the least, should the two layouts not quite agree on the width.
      if (cut.current) {
        shrunkAt.current = around.current;
        return Math.min(fitted, now * SPARE);
      }
      // Grown well past them, larger again: a room only as wide as the words says nothing of any beyond them.
      if (now < 1 && width > wanted * now * ROOMIER) return Math.max(now, fitted);
      // What they are in grown since they were made smaller: as large as it allows, once.
      const across = around.current;
      if (now < 1 && across > 0 && across !== shrunkAt.current && across > wanted * now * ROOMIER) {
        shrunkAt.current = across;
        return Math.min(1, (across * SPARE) / wanted);
      }
      return now;
    });
  };

  const laid = (event: LayoutChangeEvent) => {
    onLayout?.(event);
    room.current = event.nativeEvent.layout.width - sides;
    fit();
  };
  const measured = (event: TextLayoutEvent) => {
    natural.current = Math.max(0, ...event.nativeEvent.lines.map((line) => line.width));
    fit();
  };
  // What is drawn is cut where it runs to a second line, holds fewer letters than the words have, or ends in an ellipsis they do not.
  const whole = wordsOf(children);
  const drawnOut = (event: TextLayoutEvent) => {
    props.onTextLayout?.(event);
    if (whole == null) return;
    const { lines } = event.nativeEvent;
    const shown = lines.map((line) => line.text).join('').trimEnd();
    cut.current = lines.length > 1 || shown.length < whole.trimEnd().length || (shown.endsWith('\u2026') && !whole.trimEnd().endsWith('\u2026'));
    fit();
  };

  const shrunk: TextStyle | null =
    scale < 1
      ? { fontSize: size * scale, ...(flat.letterSpacing != null ? { letterSpacing: flat.letterSpacing * scale } : null) }
      : null;
  const spanned = (event: LayoutChangeEvent) => {
    around.current = event.nativeEvent.layout.width - sides;
    fit();
  };
  return (
    <>
      <View pointerEvents="none" style={styles.across} onLayout={spanned} />
      <Text {...props} style={[style, shrunk]} numberOfLines={1} onLayout={laid} onTextLayout={drawnOut}>
        {children}
      </Text>
      {/* Unseen, unheard and in no one's way: a room of no size, the words laid out in one wider than any screen. */}
      <View pointerEvents="none" style={styles.unseen} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Text style={[style, styles.measure]} numberOfLines={1} onTextLayout={measured}>
          {children}
        </Text>
      </View>
    </>
  );
}

/** The words as one string, where they are words; null for anything else, which is not fitted. */
function wordsOf(children: TextProps['children']): string | null {
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children) && children.every((child) => typeof child === 'string' || typeof child === 'number')) return children.join('');
  return null;
}

/** A padding in points; one given as a share of the parent is not one these words are given. */
function points(value: TextStyle['padding']): number {
  return typeof value === 'number' ? value : 0;
}

function OnLines({ onLayout, ...props }: TextProps) {
  /** The size they were drawn for, and how many times they have been drawn afresh. */
  const [drawn, setDrawn] = useState<{ size: string | null; times: number }>({ size: null, times: 0 });
  const laid = (event: LayoutChangeEvent) => {
    onLayout?.(event);
    const { width, height } = event.nativeEvent.layout;
    const size = `${Math.round(width)}x${Math.round(height)}`;
    setDrawn((before) =>
      before.size === size ? before : { size, times: before.size == null ? before.times : before.times + 1 }
    );
  };
  return <Text key={drawn.times} {...props} adjustsFontSizeToFit onLayout={laid} />;
}

const styles = StyleSheet.create({
  // Across whatever the words are in, and nothing to see or touch.
  across: { position: 'absolute', left: 0, right: 0, top: 0, height: 0 },
  unseen: { position: 'absolute', left: 0, top: 0, width: 0, height: 0, overflow: 'hidden', opacity: 0 },
  measure: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 4096,
    padding: 0,
    paddingHorizontal: 0,
    paddingLeft: 0,
    paddingRight: 0,
    margin: 0,
    flex: undefined,
    alignSelf: 'auto',
    textAlign: 'left',
  },
});
