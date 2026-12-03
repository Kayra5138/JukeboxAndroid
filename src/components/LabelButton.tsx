import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { FittedText } from './FittedText';
import { Pressable } from './Pressable';
import { useT } from '../lib/i18n/index';
import { controlFace, usePaneFace } from './ControlBar';
import { CONTROL, DISABLED, SPACE, TYPE, lineFor } from '../lib/theme/measures';
import { makeStyles, useColours, usePressed } from '../lib/theme/index';
import { ControlLens, useControlHalo } from './Frosted';

/**
 * A button that shows what something is set to, under a small grey sign of
 * what it sets ([mark]) or its name in a word ([label]), or with nothing over
 * it where the value says it all: the library's order and its view, the order
 * of the lists. [children] is the value, a picture or words; pressing it
 * steps to the next. As tall as the box and the switch beside it (`CONTROL`),
 * and as wide for every value, so that nothing beside it moves as it changes:
 * square with a picture (2 Dec, Kayra: signs, not words), the width of the
 * longest word with words.
 */
export function LabelButton({
  label,
  mark,
  children,
  spoken,
  hint,
  disabled = false,
  style,
  onPress,
}: {
  label?: string;
  /** The sign over the value, drawn in [ink] at [size], in place of [label]. */
  mark?: (size: number, ink: string) => ReactNode;
  children: ReactNode;
  /** What a screen reader says it is set to, whole: the value alone is a word or a picture. */
  spoken: string;
  hint?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  onPress: () => void;
}) {
  const t = useT();
  const c = useColours();
  const styles = useStyles();
  const pressed = usePressed();
  const words = typeof children === 'string';
  // Its words glowing on the page's colour where it is a lens: see `lensHalo`.
  const halo = useControlHalo();
  // On the top bar's pane, a light fill and no glass of its own (`OnPane`).
  const pane = usePaneFace();
  return (
    <Pressable
      android_ripple={pressed}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityHint={hint}
      accessibilityState={disabled ? { disabled: true } : undefined}
      disabled={disabled}
      // A picture is set closer under the name than words are, and fills the room they leave.
      style={[styles.box, pane?.face, !words && styles.pictured, disabled && styles.off, style]}
      onPress={onPress}>
      {pane ? null : <ControlLens radius={StyleSheet.flatten(styles.box).borderRadius as number} />}
      {/*
        Each on one line, in every language, made smaller where it is longer
        than the box is wide rather than broken with its last letter under
        the rest (24 Nov, Kayra: SIRALAMA, GÖRÜNÜM).
      */}
      {mark ? (
        mark(MARK, c.textFaint)
      ) : label ? (
        <FittedText style={[styles.label, halo]} numberOfLines={1}>
          {t.format.upper(label)}
        </FittedText>
      ) : null}
      {words ? (
        <FittedText style={[styles.value, halo]} numberOfLines={1}>
          {children}
        </FittedText>
      ) : (
        children
      )}
    </Pressable>
  );
}

/** The sign over the value, smaller than the value as the word over it was; and the value's, where it is a sign. */
const MARK = 12;
export const VALUE_SIGN = 18;

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    // The face every control on the bar has (`controlFace`), as wide as the longest of what it can say.
    // Cut to its corner, for the lens it is on a bar that floats (`ControlLens`).
    box: { ...controlFace(c), width: CONTROL.labelWidth, alignItems: 'center', justifyContent: 'center', paddingVertical: SPACE.xs, overflow: 'hidden' },
    pictured: { width: CONTROL.height, gap: 2, paddingVertical: 0 },
    off: { opacity: DISABLED },
    // The width of the box, a little in from its sides, for the words to be fitted to.
    label: { alignSelf: 'stretch', textAlign: 'center', paddingHorizontal: SPACE.xxs, color: c.textFaint, fontSize: TYPE.label, lineHeight: lineFor(TYPE.label), letterSpacing: 1 },
    value: { alignSelf: 'stretch', textAlign: 'center', paddingHorizontal: SPACE.xxs, color: c.text, fontSize: TYPE.hint, lineHeight: lineFor(TYPE.hint), fontWeight: '600' },
  })
);
