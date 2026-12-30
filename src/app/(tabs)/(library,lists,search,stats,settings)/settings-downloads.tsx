import { View } from 'react-native';

import { DownloadsSettings } from '../../../components/downloads/SettingsRows';
import { ForeignLinksRow } from '../../../components/share/ForeignLinks';
import { LinkRow, SettingsPage, useRows } from '../../../components/settings/rows';
import { useT } from '../../../lib/i18n/index';

/**
 * What the app fetches: the downloads and the button that floats over them,
 * and Discover, whose songs are fetched the same way. How long a song
 * listened to and not kept stays is with the rest of what is about room on
 * the phone, and is looked for here too (28 Nov).
 *
 * The rows are a component of their own, because the first of them says how
 * the queue stands and so is drawn again as often as the queue is read.
 */
export default function DownloadsSettingsScreen() {
  const styles = useRows();
  const t = useT();
  return (
    <SettingsPage>
      <View style={styles.card}>
        <DownloadsSettings />
      </View>
      <View style={[styles.card, styles.sectionAfter]}>
        <LinkRow title={t.settings.downloads.listen.title} elsewhere={t.settings.sections.storage} href="/settings-storage" />
      </View>
      {/* Songs of YouTube Music's and Spotify's, tapped, opened here: see `share/ForeignLinks.tsx`. */}
      <View style={[styles.card, styles.sectionAfter]}>
        <ForeignLinksRow />
      </View>
    </SettingsPage>
  );
}
