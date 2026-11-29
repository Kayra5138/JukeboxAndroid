import { useState } from 'react';
import Constants from 'expo-constants';
import { View } from 'react-native';

import JukeboxAudio from '../../../../modules/jukebox-audio';
import { ConfirmSheet } from '../../../components/ConfirmSheet';
import { Pressable } from '../../../components/Pressable';
import { Text } from '../../../components/settings/Find';
import { LinkRow, SettingsPage, useRows } from '../../../components/settings/rows';
import { UpdateChecks } from '../../../components/support/UpdateRows';
import { useT } from '../../../lib/i18n/index';
import { usePressed } from '../../../lib/theme/index';
import { startOver } from '../../../lib/ui/welcomeStore';

/**
 * About the app rather than how it is set: which build this is, whether it
 * looks for a newer one and a newer YouTube downloader, the way to report a
 * problem, who made what it carries, and its first start again. They were
 * at the foot of the tab and on the pages of data and downloads (28 Nov).
 */
export default function AboutSettingsScreen() {
  const t = useT();
  const styles = useRows();
  const pressed = usePressed();
  // Whether the first start again is being asked about: see the last row.
  const [askingStart, setAskingStart] = useState(false);
  const built = JukeboxAudio.buildTimestamp;
  const date = built ? new Date(built) : null;
  const version = Constants.expoConfig?.version ?? '';

  return (
    <SettingsPage
      sheets={
        <ConfirmSheet
          visible={askingStart}
          title={t.welcome.settings.ask.title}
          body={t.welcome.settings.ask.body}
          confirmLabel={t.welcome.settings.again}
          onConfirm={startOver}
          onCancel={() => setAskingStart(false)}
        />
      }>
      <View style={styles.card}>
        {/* Which build this is, and when it was made: what an issue asks for. */}
        <View style={styles.row}>
          <View style={styles.line}>
            <Text style={styles.title}>{t.settings.version}</Text>
            <Text style={styles.value} selectable>
              {version}
            </Text>
          </View>
          <Text style={styles.muted} selectable>
            {date && Number.isFinite(date.getTime()) ? t.settings.lastBuilt(t.format.dateTime(date)) : t.settings.lastBuiltUnknown}
          </Text>
        </View>
        <View style={styles.rule} />
        {/*
          A way to say something is wrong, from inside the app and with the
          details somebody would otherwise be asked for. Its screen shows all of
          what would be sent before anything is, and sends nothing itself.
        */}
        <LinkRow title={t.support.report.row.title} hint={t.support.report.row.note} href="/report" />
        <View style={styles.rule} />
        {/* Who made what the app carries from outside: the photographs behind the themes, and what comes after them. */}
        <LinkRow title={t.settings.sections.credits} href="/settings-credits" />
      </View>
      <UpdateChecks />
      {/*
        Last, being the least often wanted: the app as it was on its first
        start, setup, offer and tips. Asked first: it takes the whole screen
        over.
      */}
      <View style={[styles.card, styles.sectionAfter]}>
        <Pressable
          android_ripple={pressed}
          accessibilityRole="button"
          accessibilityHint={t.welcome.settings.note}
          style={styles.row}
          onPress={() => setAskingStart(true)}>
          <View style={styles.line}>
            <Text style={styles.title}>{t.welcome.settings.title}</Text>
            <Text style={styles.value} numberOfLines={1}>{t.welcome.settings.again}</Text>
          </View>
          <Text style={styles.muted}>{t.welcome.settings.note}</Text>
        </Pressable>
      </View>
    </SettingsPage>
  );
}
