import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useCardTarget } from './Floating';
import { Frost, useFrosted } from './Frosted';
import { Pressable } from './Pressable';
import { useColours } from '../lib/theme/index';
import { laid } from '../lib/theme/effects';
import { useMotionReduced } from '../lib/ui/motion';

/**
 * The back of a card floating over a tab's pages, in a theme of glass: what
 * is under the card, and only that, out of focus, so that its words are read
 * over a blur rather than over the page. The rest of the page is only dimmed.
 * The first thing in the card, filling it; the card's own fill is left off
 * where [useCardFrosted] says so.
 */
export function CardGlass() {
  const target = useCardTarget();
  const frosted = useCardFrosted();
  // Its own blur, not the bars' shared one: see `FrostView.kt` (`alone`).
  return frosted && target ? <Frost target={target} alone /> : null;
}

/** Whether a card is drawn on glass, its own fill to be left off for [CardGlass]. */
export function useCardFrosted(): boolean {
  // Held still, its own fill laid over the page's colour instead (`FloatingCard`): a card is read through, not glanced past as a bar is.
  const still = useMotionReduced();
  return useFrosted(useCardTarget()) && !still;
}

/**
 * A card floating over a page (`Floating`): [style] as it is drawn, its fill
 * left off for the glass where there is glass, and touches on it kept from
 * the scrim round it.
 */
export function FloatingCard({ style, held = true, children }: { style: StyleProp<ViewStyle>; held?: boolean; children: ReactNode }) {
  const glass = useCardFrosted();
  const c = useColours();
  /*
    With no glass under it -- the decoration held still, or a phone that
    cannot blur -- its fill as it looks laid over the page's colour, and not
    the see-through fill a glass theme gives it: with no tint over the page
    behind any more (`scrimOf`), a card half clear over a page as sharp as
    ever could not be read (26 Nov, Kayra).
  */
  const fill = StyleSheet.flatten(style)?.backgroundColor;
  const solid: ViewStyle | null = !glass && typeof fill === 'string' ? { backgroundColor: laid(fill, c.bg) } : null;
  // Not a press, where the card is not inside its scrim to be kept from it (`CardFrame` [scrolls]).
  if (!held) return (
    <View style={[style, glass && CLEAR, solid]}>
      <CardGlass />
      {children}
    </View>
  );
  return (
    <Pressable style={[style, glass && CLEAR, solid]} onPress={swallow} accessible={false}>
      <CardGlass />
      {children}
    </Pressable>
  );
}

const swallow = () => {};
/** The card's own fill left to the glass, which draws what is under it, blurred, and its own wash over that. */
const CLEAR: ViewStyle = { backgroundColor: 'transparent', overflow: 'hidden' };
