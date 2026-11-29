import { StyleSheet, View } from 'react-native';
import { CARD_GAP, SPACE } from '../../lib/theme/measures';
import { openLink } from '../../lib/ui/openLink';
import { Text } from '../settings/Find';

import { Pressable } from '../Pressable';
import { useRows, SwitchRow, Chevron, Rule, SectionLabel } from '../settings/rows';
import { useT } from '../../lib/i18n/index';
import { setUpdateCheckWanted, useUpdateCheckWanted, useUpdateOffer } from '../../lib/support/updateStore';
import { makeStyles, usePressed } from '../../lib/theme/index';
import { setExtractorCheckWanted, useExtractor } from '../../lib/youtube/extractorState';
import { downloads } from '../../lib/youtube/native';

/**
 * The row at the top of the Settings tab that says a newer Jukebox is out,
 * and nothing at all while there is none.
 *
 * Under the version line, because that is the number it is news about. It
 * opens the release's page and does nothing else: the app does not install
 * itself, and somebody who installed it through Obtainium is told there.
 */
export function UpdateRow() {
  const offer = useUpdateOffer();
  const t = useT();
  const rows = useRows();
  const styles = useStyles();
  const pressed = usePressed();
  if (!offer) return null;
  return (
    <View style={[rows.card, styles.card]}>
      <Pressable
        android_ripple={pressed}
        accessibilityRole="link"
        accessibilityHint={t.support.update.hint}
        style={rows.row}
        onPress={() => openLink(offer.url)}>
        <View style={rows.line}>
          <View style={styles.named}>
            <View style={styles.dot} importantForAccessibility="no" />
            <Text style={rows.title}>{t.support.update.available(offer.version)}</Text>
          </View>
          <Chevron />
        </View>
        <Text style={rows.muted}>{t.support.update.note}</Text>
      </Pressable>
    </View>
  );
}

/**
 * The looks the app makes by itself for something newer, under one heading
 * on the page About: for a newer Jukebox, and for a newer YouTube downloader
 * where the build can look for one. Each says what it asks of whom, how
 * often, and that nothing else goes. They were on Your data and on
 * Downloads, each with what it was nearest to; About is where a version is
 * looked for (28 Nov).
 */
export function UpdateChecks() {
  const wanted = useUpdateCheckWanted();
  const looking = useExtractor().wanted;
  const t = useT();
  const rows = useRows();
  const said = t.support.update;
  return (
    <View>
      <SectionLabel>{said.heading}</SectionLabel>
      <View style={rows.card}>
        <SwitchRow
          title={said.check.title}
          hint={said.check.note}
          value={wanted}
          onChange={setUpdateCheckWanted}
        />
        {downloads?.extractorLatestAsync ? (
          <>
            <Rule />
            <SwitchRow
              title={t.settings.downloads.check.title}
              hint={t.settings.downloads.check.note}
              value={looking}
              onChange={setExtractorCheckWanted}
            />
          </>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    // First on the page, under the bar, and a card's distance from the categories under it: cards never touch (24 Nov, Kayra).
    card: { marginBottom: CARD_GAP },
    named: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s, flexShrink: 1 },
    // The same mark as on the tab, so that the one is seen to be about the other.
    dot: { width: 8, height: 8, borderRadius: c.radius.check, backgroundColor: c.accent },
  })
);
