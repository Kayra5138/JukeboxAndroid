import { View } from 'react-native';

import { AutoplaySetting } from '../../../components/AutoplaySetting';
import { AutoplaySizes } from '../../../components/AutoplaySizes';
import { SettingsPage, useRows } from '../../../components/settings/rows';
import { TapSetting } from '../../../components/TapSetting';

/**
 * What plays next: what a tap on a song plays after it, what is added when
 * the queue runs low, and how many at a time. A category of its own (28 Nov,
 * Kayra), where it was in the middle of the player's page between its jump
 * buttons and its lyrics.
 */
export default function QueueSettingsScreen() {
  const styles = useRows();
  return (
    <SettingsPage>
      <View style={styles.card}>
        {/* What a tap on a track plays, then what plays when the queue runs out: each opens its own list. */}
        <TapSetting />
        <View style={styles.rule} />
        <AutoplaySetting />
        <View style={styles.rule} />
        {/* How many either of the two above adds at a time. */}
        <AutoplaySizes />
      </View>
    </SettingsPage>
  );
}
