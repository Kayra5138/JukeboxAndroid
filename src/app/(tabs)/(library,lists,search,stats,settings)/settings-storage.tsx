import { useState } from 'react';
import { View } from 'react-native';

import { NumberStepper } from '../../../components/NumberStepper';
import { Text } from '../../../components/settings/Find';
import { LinkRow, SettingsPage, useRows } from '../../../components/settings/rows';
import { AutoDeleteSettings } from '../../../components/space/AutoDeleteSettings';
import { useT } from '../../../lib/i18n/index';
import { listenDays, LISTEN_DAYS_RANGE, setListenDays } from '../../../lib/listen/index';
import { useLibraryViews } from '../../../lib/ui/libraryViews';

/**
 * Room on the phone: the page that finds what could go, deleting downloads
 * nobody plays by itself, and how long a song listened to from Search and
 * not kept stays (see `lib/listen`). Somebody short of space looks for it
 * under one name; the deleting by itself was inside Free up space, and the
 * listened songs among the downloads (28 Nov).
 */
export default function StorageSettingsScreen() {
  const t = useT();
  const styles = useRows();
  const said = t.settings.downloads.listen;
  const [days, setDays] = useState(() => listenDays());
  const tapes = useLibraryViews().includes('tapes');
  return (
    <SettingsPage>
      <View style={styles.card}>
        <LinkRow title={t.space.title} hint={t.space.rowNote} href="/free-space" />
        <View style={styles.rule} />
        <View style={styles.row}>
          <View style={styles.line}>
            <Text style={styles.title}>{said.title}</Text>
            <NumberStepper
              name={said.title}
              range={LISTEN_DAYS_RANGE}
              value={days}
              label={said.days}
              onChange={(value) => {
                setListenDays(value);
                setDays(value);
              }}
            />
          </View>
          <Text style={styles.muted}>{said.note}</Text>
        </View>
        {/* Heard episodes are let go with the tapes' settings; looked for here as well. */}
        {tapes ? (
          <>
            <View style={styles.rule} />
            <LinkRow title={t.settings.tapes.deletePlayed.title} elsewhere={t.settings.sections.tapes} href="/settings-tapes" />
          </>
        ) : null}
      </View>
      <AutoDeleteSettings after />
    </SettingsPage>
  );
}
