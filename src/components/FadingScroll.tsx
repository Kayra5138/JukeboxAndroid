import { useEffect, useMemo, useRef, useState, type ComponentProps, type Ref } from 'react';
import { ScrollView, StyleSheet, Text, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type TextStyle } from 'react-native';

import { useColours } from '../lib/theme/index';
import { useT } from '../lib/i18n/index';
import { Pressable } from './Pressable';

import { FADE_EDGE, SPACE } from '../lib/theme/measures';

/**
 * A list that scrolls, fading out at an end only where there is more of it
 * past that end: at its start the far end fades and the near one does not,
 * at its end the other way round, and in between both. For what does not
 * otherwise look as if it moves: a shelf's covers going on past the card,
 * the column down the left of a page held sideways.
 *
 * Told by its own scrolling rather than by Android, whose own fading edge
 * React Native draws at the same strength at both ends wherever the list
 * stands, so that it faded at its start and its end as well (24 November
 * 2026, Kayra). Drawn again only when an end comes or goes, not at every
 * step of a scroll.
 */
export function FadingScroll({
  horizontal = false,
  onScroll,
  onLayout,
  onContentSizeChange,
  onMore,
  ...rest
}: Omit<ComponentProps<typeof ScrollView>, 'fadingEdgeLength'> & {
  ref?: Ref<ScrollView | null>;
  /** Told whether there is more before and after what is in sight, as it changes: for signs of it ([MoreSigns]). */
  onMore?: (more: { before: boolean; after: boolean }) => void;
}) {
  const [more, setMore] = useState({ before: false, after: false });
  useEffect(() => {
    onMore?.(more);
    // Only as it changes: who is told is not a reason to tell again.
  }, [more]);
  const sizes = useRef({ view: 0, content: 0, at: 0 });
  const look = () => {
    const { view, content, at } = sizes.current;
    const before = at > 1;
    const after = at + view < content - 1;
    setMore((was) => (was.before === before && was.after === after ? was : { before, after }));
  };
  const fade = useMemo(() => ({ start: more.before ? FADE_EDGE : 0, end: more.after ? FADE_EDGE : 0 }), [more]);
  return (
    <ScrollView
      {...rest}
      horizontal={horizontal}
      fadingEdgeLength={fade}
      scrollEventThrottle={rest.scrollEventThrottle ?? 16}
      onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const offset = event.nativeEvent.contentOffset;
        sizes.current.at = horizontal ? offset.x : offset.y;
        look();
        onScroll?.(event);
      }}
      onLayout={(event: LayoutChangeEvent) => {
        const { width, height } = event.nativeEvent.layout;
        sizes.current.view = horizontal ? width : height;
        look();
        onLayout?.(event);
      }}
      onContentSizeChange={(width: number, height: number) => {
        sizes.current.content = horizontal ? width : height;
        look();
        onContentSizeChange?.(width, height);
      }}
    />
  );
}

/**
 * Small signs at the ends of a row that scrolls sideways, where there is more
 * of it that way: ‹ before, › after, faint, over the faded end. Laid over
 * the scroller's own room, in the view round it. A faded end alone did not
 * say there was more, over glass that the fade was hardly seen against
 * (26 Nov, Kayra: the library's tabs).
 */
export function MoreSigns({
  before,
  after,
  onBefore,
  onAfter,
  textStyle,
}: {
  before: boolean;
  after: boolean;
  /** Pressed, the sign before: the scroller moved that way. */
  onBefore?: () => void;
  onAfter?: () => void;
  /** The writing of what the row holds, which the signs are written as: as tall as it and on its line (26 Nov, Kayra). */
  textStyle?: StyleProp<TextStyle>;
}) {
  // A little stronger than a row's › and in from the very end (26 Nov, Kayra: "hardly seen, and too far out").
  const ink = useColours().textMuted;
  const t = useT();
  const sign = (way: 'before' | 'after', press: (() => void) | undefined) => (
    <View pointerEvents="box-none" style={[signs.sign, way === 'before' ? signs.before : signs.after]}>
      <Pressable
        disabled={press == null}
        onPress={press}
        hitSlop={SIGN_SLOP}
        accessibilityRole="button"
        accessibilityLabel={way === 'before' ? t.common.scrollBack : t.common.scrollOn}>
        <Text style={[textStyle, { color: ink }, signs.glyph]} importantForAccessibility="no">
          {way === 'before' ? '‹' : '›'}
        </Text>
      </Pressable>
    </View>
  );
  return (
    <>
      {before ? sign('before', onBefore) : null}
      {after ? sign('after', onAfter) : null}
    </>
  );
}

/** Room round a sign for a finger, its glyph being small. */
const SIGN_SLOP = { top: SPACE.m, bottom: SPACE.m, left: SPACE.m, right: SPACE.m };

const signs = StyleSheet.create({
  sign: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  before: { left: SPACE.m },
  after: { right: SPACE.m },
  glyph: { includeFontPadding: false, textAlignVertical: 'center' },
});
