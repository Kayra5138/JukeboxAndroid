import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, TextButton } from '../../../components/Button';
import { HistorySheet } from '../../../components/HistorySheet';
import { Note } from '../../../components/Note';
import { PageNote } from '../../../components/Page';
import { Text } from '../../../components/settings/Find';
import { FoldRow, LinkRow, SettingsPage, useRows } from '../../../components/settings/rows';
import { HISTORY_APPS } from '../../../lib/history/apps';
import { applyHistory, HistoryError, openHistory, songsNotHere, type ImportPlan } from '../../../lib/history/index';
import type { HistorySource } from '../../../lib/history/import';
import { useT } from '../../../lib/i18n/index';
import { CARD_GAP, SPACE } from '../../../lib/theme/measures';
import { useAnnounce } from '../../../lib/ui/announce';
import { haptic } from '../../../lib/ui/haptics';
import { openLink } from '../../../lib/ui/openLink';

/**
 * Settings › Your data › Import listening history (2 Dec, Kayra): the one
 * place a history from any other app is brought in. Each app's way of
 * handing its history over, a row each that folds open, with a link to
 * where it is asked for; under them, one button that takes the files of
 * any of them, of several at once. What was found is shown, and nothing is
 * written until it is said yes to (`HistorySheet`).
 */
export default function HistoryImportScreen() {
  const t = useT();
  const rows = useRows();
  const said = t.backup.history;
  // Which app's way is open, one at a time.
  const [open, setOpen] = useState<HistorySource | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  // Said aloud when it appears: it comes up after the system's picker, where attention was elsewhere.
  useAnnounce(note?.text);
  // The history read and waiting on Import or Cancel, and why the write failed if it did.
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [writing, setWriting] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  // How many songs of the history are not on the phone, for the way to them; null until counted, or with none.
  const [missing, setMissing] = useState<number | null>(null);
  const count = useCallback(() => {
    songsNotHere()
      .then((songs) => setMissing(songs.length > 0 ? songs.length : null))
      .catch(() => setMissing(null));
  }, []);
  useFocusEffect(count);

  const choose = useCallback(async () => {
    setBusy(true);
    setNote(null);
    // Caught on the promise rather than in a `try`, around which the React
    // Compiler will not take the questions asked of the answer below.
    const found = await openHistory().catch((trouble: unknown) => {
      haptic('results', 'reject');
      setNote({ text: trouble instanceof HistoryError ? trouble.message : t.common.fileUnreadable, bad: true });
      return null;
    });
    if (found && found.rows.length === 0) {
      // Nothing to ask about: everything in it is here already, or too short.
      setNote({ text: said.nothing, bad: false });
    } else if (found) {
      setRefused(null);
      setPlan(found);
    }
    setBusy(false);
  }, [said, t]);

  const bringIn = useCallback(async () => {
    if (!plan) return;
    setWriting(true);
    setRefused(null);
    try {
      const added = await applyHistory(plan);
      haptic('results', 'confirm');
      setPlan(null);
      setNote({ text: said.added(added), bad: false });
      // Its songs that are not here, counted for the way to them under this.
      count();
    } catch (trouble) {
      haptic('results', 'reject');
      // All in one transaction, so a failure here has changed nothing.
      setRefused(said.failed);
      console.warn('Could not import a listening history', trouble);
    }
    setWriting(false);
  }, [plan, said, count]);

  return (
    <SettingsPage
      sheets={<HistorySheet plan={plan} working={writing} failure={refused} onImport={() => void bringIn()} onCancel={() => setPlan(null)} />}>
      <PageNote>{said.intro}</PageNote>
      <View style={rows.card}>
        {HISTORY_APPS.map((app, at) => (
          <View key={app.source}>
            {at > 0 ? <View style={rows.rule} /> : null}
            <FoldRow
              title={app.name}
              open={open === app.source}
              onToggle={() => {
                haptic('choices', 'tick');
                setOpen(open === app.source ? null : app.source);
              }}>
              <View style={[rows.row, styles.how]}>
                <Text style={rows.muted}>{said.how[app.how]}</Text>
                <TextButton label={said.open(app.place)} size="body" onPress={() => openLink(app.url)} />
              </View>
            </FoldRow>
          </View>
        ))}
      </View>
      <View style={styles.choose}>
        {/* As the app's buttons are, as wide as its word and not a slab across the page (2 Dec, Kayra). */}
        <Button kind="secondary" label={said.choose} busy={busy} disabled={busy || plan != null} onPress={() => void choose()} style={styles.button} />
        {note ? <Note tone={note.bad ? 'bad' : 'good'}>{note.text}</Note> : null}
      </View>
      {/* The songs listened to and not here, to find and fetch: once there are any (2 Dec, Kayra). */}
      {missing != null ? (
        <View style={[rows.card, styles.missing]}>
          <LinkRow title={t.backup.missing.row} value={t.format.number(missing)} hint={t.backup.missing.rowNote} href="/missing-songs" />
        </View>
      ) : null}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  // The way under its name, a step in from the row above, the link left under the words.
  how: { paddingTop: 0, alignItems: 'flex-start', gap: SPACE.s },
  // A card's distance from the card of the apps over it: nothing touches (`CARD_GAP`).
  choose: { gap: SPACE.m, marginTop: CARD_GAP },
  button: { alignSelf: 'flex-start' },
  missing: { marginTop: CARD_GAP },
});
