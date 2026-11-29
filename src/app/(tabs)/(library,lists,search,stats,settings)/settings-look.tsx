import { View } from 'react-native';

import { SettingsPage, useRows } from '../../../components/settings/rows';
import { ThemeShelves } from '../../../lib/theme/ThemeShelves';

/**
 * The theme: its shelves, following the phone's light and dark, a different
 * one each time, and the way to the colours of one's own (28 Nov, Kayra).
 *
 * The page was Look & feel, with the bars, the corners, the rows' buttons,
 * motion and the library's views on it under the shelves; those are each a
 * category of their own now (`settings-layout`, `settings-rows`,
 * `settings-haptics`, `settings-library`), and this is the themes alone.
 */
export default function ThemeSettingsScreen() {
  const styles = useRows();
  return (
    <SettingsPage>
      <View style={styles.card}>
        <ThemeShelves />
      </View>
    </SettingsPage>
  );
}
