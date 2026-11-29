import { Children, createContext, use, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Pressable } from './Pressable';
import { markGlowOf } from '../lib/theme/effects';
import { makeStyles, outlinedControl, outlineWidth, useColours, usePressed } from '../lib/theme/index';
import type { Colours, Palette } from '../lib/theme/tokens';
import { CONTROL, DISABLED, ICON, SPACE } from '../lib/theme/measures';

/**
 * Whether what is drawn is on the bar of controls over a list: the box to
 * search in and a tray of choices there are then as tall as each other and
 * as the buttons beside them (`CONTROL.height`), by themselves, rather than by
 * each screen remembering to say so (24 November 2026, Kayra).
 */
export const InControlBar = createContext(false);

/**
 * The rows of controls over a list, the library's and the lists': which
 * view, what to look for, the order, ticking. One row under another at the
 * same distance (`CONTROL.gap`) on every screen, and everything in them of
 * one height (see [InControlBar]).
 */
export function ControlBar({ children, across = false, style }: { children: ReactNode; across?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <InControlBar value>
      {across ? (
        /*
          Its rows side by side, each an even share of the width: sideways,
          where one under another took a third of the screen's height for
          what fits beside itself (26 Nov, Kayra).
        */
        <View style={[styles.across, style]}>
          {Children.toArray(children).map((row, at) => (
            <View key={at} style={styles.share}>
              {row}
            </View>
          ))}
        </View>
      ) : (
        <View style={[styles.bar, style]}>{children}</View>
      )}
    </InControlBar>
  );
}

/** One row of a [ControlBar]: its controls side by side, a little apart, on one line. */
export function ControlRow({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

/**
 * The face of every control on the bar along the top of a tab: the box to
 * search in, a tray of choices, each chip, a button that says a word under
 * its name, the track slid for a new list. One height, one rounding, one
 * fill and edge, from here and nowhere else, so that a change to them is
 * made once and is seen on every one of them at once (24 Nov, Kayra).
 */
export function controlFace(c: Colours): ViewStyle {
  return { height: CONTROL.height, borderRadius: c.radius.control, backgroundColor: c.surface, ...outlinedControl(c) };
}

/**
 * Whether the controls drawn are on the pane the top bar is when it floats
 * (`TopBar`): one pane of glass round all of them, each control on it no
 * glass of its own but a light fill with no edge, and the chosen one in a
 * tray a fuller fill (26 Nov, Kayra: "everything on the top bar one").
 */
export const OnPane = createContext(false);

const EDGELESS: ViewStyle = {
  borderWidth: 0,
  borderTopWidth: 0,
  borderRightWidth: 0,
  borderBottomWidth: 0,
  borderLeftWidth: 0,
  borderColor: 'transparent',
  experimental_backgroundImage: [],
  boxShadow: [],
};

const usePaneStyles = makeStyles((c) =>
  StyleSheet.create({
    face: { ...EDGELESS, backgroundColor: c.surfaceRaised },
    mark: { ...EDGELESS, backgroundColor: c.selected, ...markGlowOf(c, 0) },
  })
);

/**
 * On the top bar's pane ([OnPane]), what a control's face and its chosen
 * mark are laid over with, after `controlFace` and `controlMark`; null off it.
 */
export function usePaneFace(): { face: ViewStyle; mark: ViewStyle } | null {
  const on = use(OnPane);
  const styles = usePaneStyles();
  return on ? styles : null;
}

/** What marks the chosen one on a face: the fill a tray's mark has, and its words. */
export function controlMark(c: Palette): ViewStyle {
  // Lit round where the theme lights its chosen one (`markGlowOf`): after the edge's finish, whose shadow it takes the place of.
  return { backgroundColor: c.selected, ...outlinedControl(c, c.selected), ...markGlowOf(c, outlineWidth(c)) };
}

/**
 * A button on the bar that is a sign and nothing else, with no box round it:
 * ticking, what Discover is, its settings. A square as tall as the row
 * (`CONTROL.height`), so that every one stands in the same room on every
 * screen; [on] marks it in the accent while what it starts is going on.
 */
export function ControlIcon({
  icon,
  label,
  hint,
  on,
  disabled = false,
  onPress,
}: {
  /** The sign, drawn the size of an icon in [ink]. */
  icon: (size: number, ink: string) => ReactNode;
  label: string;
  hint?: string;
  /** Set where it is a toggle: whether it is on. */
  on?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const c = useColours();
  const pressed = usePressed();
  return (
    <Pressable
      android_ripple={pressed}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ selected: on, disabled }}
      disabled={disabled}
      style={[styles.icon, disabled && styles.off]}
      onPress={onPress}>
      {icon(ICON, on ? c.accent : c.textMuted)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { gap: CONTROL.gap },
  across: { flexDirection: 'row', alignItems: 'center', gap: CONTROL.gap },
  share: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.xs },
  icon: { width: CONTROL.height, height: CONTROL.height, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: DISABLED },
});
