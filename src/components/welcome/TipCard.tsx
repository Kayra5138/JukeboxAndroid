import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { LEADING, SPACE, TYPE } from '../../lib/theme/measures';

import { useT } from '../../lib/i18n/index';
import { barWashOf } from '../../lib/theme/effects';
import { makeStyles, outlined } from '../../lib/theme/index';
import { glassOf } from '../../lib/theme/Veil';
import { Button } from '../Button';

/**
 * One of the newcomer's tips: a sentence, and the one button that puts it
 * away; and before it, where the tip is of somewhere to go, the button that
 * goes there ([action]), which puts it away as well.
 *
 * A card of the page's own surface, so that it sits in a glass theme the way
 * every other card does, and nothing about it is in the way: it is laid in
 * the flow above whatever it is about, or over a corner of the player, and
 * the screen under it works as it did. One tap and it is gone for good; the
 * way back is on Settings → Look.
 */
export function TipCard({
  text,
  onDismiss,
  action,
  style,
}: {
  text: string;
  onDismiss: () => void;
  /** Where the tip says there is somewhere to go: its word, and going there. */
  action?: { label: string; onPress: () => void };
  style?: StyleProp<ViewStyle>;
}) {
  const t = useT();
  const styles = useStyles();
  const dismiss = (
    <Button kind="secondary" size="small" label={t.welcome.tips.dismiss} accessibilityHint={t.welcome.tips.dismissHint} onPress={onDismiss} />
  );
  // With somewhere to go, the words over their two buttons, as the offer to look the library up has them.
  if (action) {
    return (
      <View style={[styles.card, styles.stacked, style]}>
        <Text style={[styles.text, styles.whole]}>{text}</Text>
        <View style={styles.actions}>
          {dismiss}
          <Button
            kind="primary"
            size="small"
            label={action.label}
            onPress={() => {
              onDismiss();
              action.onPress();
            }}
          />
        </View>
      </View>
    );
  }
  return (
    <View style={[styles.card, style]}>
      <Text style={styles.text}>{text}</Text>
      {dismiss}
    </View>
  );
}

const useStyles = makeStyles((c) => StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.m,
    /*
      In a theme of glass, the wash the bars are drawn with rather than a
      card's: a tip is a sentence to be read over whatever is behind it, the
      player's cover or a list going by, and a card of glass let that through
      until the words were hard to make out. The wash is worked out to keep
      text readable over black or white beneath.
    */
    backgroundColor: glassOf(c) > 0 ? barWashOf(c) : c.surface,
    borderRadius: c.radius.control,
    paddingLeft: SPACE.m,
    paddingRight: SPACE.s,
    paddingVertical: SPACE.s,
    ...outlined(c),
  },
  stacked: { flexDirection: 'column', alignItems: 'stretch', paddingRight: SPACE.m, paddingVertical: SPACE.m, gap: SPACE.s },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: SPACE.s },
  // Over its buttons, as tall as its words, where beside one it shares the row.
  whole: { flex: 0 },
  text: { flex: 1, minWidth: 0, color: glassOf(c) > 0 ? c.text : c.textSecondary, fontSize: TYPE.small, lineHeight: LEADING.small },
}));
