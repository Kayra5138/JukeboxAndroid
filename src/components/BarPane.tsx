import type { ReactNode, Ref } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { makeStyles, outlineWidth, useColours } from '../lib/theme/index';
import { SPACE } from '../lib/theme/measures';
import { useMiniFloats } from '../lib/ui/floatingBars';
import { FLOATING_MARGIN } from '../lib/ui/miniPlayer';
import { BarGlass, lensHalo, PaneLight, paneRadius, paneRim, useLensed, useSceneTarget } from './Frosted';

/**
 * A bar along the foot, or the panel down the side, drawn as the bar of what
 * is playing is, in one place (11 Dec, Kayra: the bars along the foot "one
 * kind, the same size and look"): the bar of what is playing itself, what a
 * tab puts over its panel sideways, the strip of what the computer plays.
 *
 * Floating where the bar of what is playing floats: clear of the edges,
 * rounded as every pane is (`paneRadius`), its rim and the light of the
 * theme's glass, its back the bars' own glass bending what is under it
 * (`BarGlass`). Otherwise a strip across the foot with its line along the
 * top, or down the side the frame's colour. On the tabs' pane ([onPane]) it
 * is one of the pane's rows, with no edge, glass or light of its own.
 *
 * [under] is drawn over its glass and under its light (the cover's colour
 * washed over the bar of what is playing); [children] over all of it, their
 * writing with [useBarPaneHalo]'s glow on a lens.
 */
export function BarPane({
  children,
  style,
  column = false,
  onPane = false,
  under,
  viewRef,
  accessibilityLiveRegion,
  alone,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Down the side, sideways: the frame's colour where it does not float, and no line along its top. */
  column?: boolean;
  onPane?: boolean;
  under?: ReactNode;
  viewRef?: Ref<View>;
  /** For a bar whose words are news as it comes up: a preview's. */
  accessibilityLiveRegion?: 'polite' | 'assertive';
  /** A bar that comes and goes over the bar of what is playing: its glass its own (`BarGlass` `alone`). */
  alone?: boolean;
}) {
  const c = useColours();
  const styles = useStyles();
  const floating = useMiniFloats() && !onPane;
  // What scrolls under it, out of focus behind it, along the foot in a theme of glass: see `Frosted`.
  const target = useSceneTarget();
  return (
    <View
      ref={viewRef}
      accessibilityLiveRegion={accessibilityLiveRegion}
      style={[column ? null : styles.bar, floating && (column ? styles.floatingColumn : styles.floating), onPane && styles.onPane, style]}>
      {onPane ? null : (
        <BarGlass
          over={!column || floating}
          target={column ? null : target}
          edge={column || floating ? undefined : 'top'}
          lens={floating ? paneRadius(c) : undefined}
          alone={alone}
        />
      )}
      {under}
      {floating ? <PaneLight radius={paneRadius(c)} /> : null}
      {children}
    </View>
  );
}

/** The glow round the writing on a [BarPane] along the foot where it floats over a lens (`lensHalo`); none otherwise. */
export function useBarPaneHalo(onPane = false): TextStyle | null {
  const c = useColours();
  const floating = useMiniFloats() && !onPane;
  const lensed = useLensed(useSceneTarget());
  return lensed && (floating || onPane) ? lensHalo(c) : null;
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACE.s,
      // As the tab bar's: a hairline, or an outline's width where the bar is the colour of the page under it.
      borderTopWidth: Math.max(StyleSheet.hairlineWidth, outlineWidth(c)),
      borderTopColor: c.border,
      paddingHorizontal: SPACE.m,
      paddingVertical: SPACE.s,
    },
    // A row of the tabs' pane: no line of its own along the top, the pane's edge being round both.
    onPane: { borderTopWidth: 0, borderTopColor: 'transparent' },
    // Clear of the edges and rounded, a card standing over the foot rather than a strip across it.
    floating: {
      marginHorizontal: FLOATING_MARGIN,
      marginBottom: FLOATING_MARGIN,
      borderRadius: paneRadius(c),
      borderWidth: Math.max(StyleSheet.hairlineWidth, outlineWidth(c)),
      /*
        The rim of the theme's glass where it has one, as the tab bar's when it
        floats; its top as well, said apart: the strip's line along the top is
        said for that side alone (`bar`), and a side said alone is kept over
        the colour said for all of them, whatever comes after. The floating
        bar's top was the strip's line, its rim cut off at both top corners in
        every theme (26 Nov, Kayra).
      */
      ...paneRim(c),
      overflow: 'hidden',
    },
    floatingColumn: {
      margin: FLOATING_MARGIN,
      borderRadius: paneRadius(c),
      borderWidth: Math.max(StyleSheet.hairlineWidth, outlineWidth(c)),
      ...paneRim(c),
      overflow: 'hidden',
    },
  })
);
