import { View } from 'react-native';

import { FavoritesSetting } from '../../../components/HeartSetting';
import { SettingsPage, SwitchRow, useRows } from '../../../components/settings/rows';
import { useT } from '../../../lib/i18n/index';
import { setListSuggestions, useListSuggestions } from '../../../lib/ui/listSuggestions';

/**
 * The lists: whether there is a Favorites with its heart, and whether a
 * list's page says what else might belong in it. Favorites was under the
 * player, for its heart there, and is looked for with the lists, being one
 * (28 Nov).
 */
export default function ListsSettingsScreen() {
  const t = useT();
  const styles = useRows();
  const suggesting = useListSuggestions();
  return (
    <SettingsPage>
      <View style={styles.card}>
        {/* Favorites and the heart that fills it, one switch: see `playlists/favorites.ts`. */}
        <FavoritesSetting />
        <View style={styles.rule} />
        <SwitchRow
          title={t.settings.listSuggestions.title}
          hint={t.settings.listSuggestions.note}
          value={suggesting}
          onChange={setListSuggestions}
        />
      </View>
    </SettingsPage>
  );
}
