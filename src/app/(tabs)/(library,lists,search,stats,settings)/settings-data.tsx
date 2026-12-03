import { useCallback, useState } from 'react';
import { Note } from '../../../components/Note';
import { View } from 'react-native';
import { Busy } from '../../../components/Busy';
import { Text } from '../../../components/settings/Find';

import { AutoBackupSettings } from '../../../components/AutoBackupSettings';
import { BackupSheet } from '../../../components/BackupSheet';
import { ListenBrainzSettings } from '../../../components/ListenBrainzSettings';
import { Pressable } from '../../../components/Pressable';
import { LinkRow, SettingsPage, useRows, Chevron } from '../../../components/settings/rows';
import {
  applyBackup,
  BackupError,
  exportBackup,
  openBackup,
  restart,
  type Opened,
} from '../../../lib/backup/index';
import { useT } from '../../../lib/i18n/index';
import { useColours, usePressed } from '../../../lib/theme/index';
import { useAnnounce } from '../../../lib/ui/announce';
import { haptic } from '../../../lib/ui/haptics';
import { phoneSaid } from '../../../lib/ui/phoneSaid';

/**
 * What the app holds about the music besides the music: taking all of it out
 * in one file, bringing such a file in, and sending what is played to an
 * account somewhere else. Whether the app looks for a newer version of
 * itself is on About (`UpdateChecks`).
 *
 * The rows are the ones that were on the Settings tab, as they were.
 */
export default function DataSettingsScreen() {
  const t = useT();
  const c = useColours();
  const styles = useRows();
  const pressed = usePressed();

  /*
    The backup, which is the one thing in Settings that takes time and can
    go wrong. `busy` is which of the two rows is at work, so the other can be
    held still while it is; `note` is the last thing worth telling the user
    about either; `opened` is a backup that has been read and is waiting on
    the answer to merge or replace.
  */
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  // Said aloud when it appears: it comes up where nobody's attention is, after a press elsewhere.
  useAnnounce(note?.text);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [applying, setApplying] = useState(false);
  const [imported, setImported] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);

  /**
   * What went wrong, in words meant for a person where there are any: ours,
   * or the phone's taken out of the wrapping it comes in (`phoneSaid`); never
   * that wrapping, which was code on the screen (2 Dec, Kayra).
   */
  const said = (trouble: unknown, otherwise: string) =>
    trouble instanceof BackupError ? trouble.message : (phoneSaid(trouble) ?? otherwise);

  /*
    None of these ends in a `finally`, though each has something to do
    whichever way it went. The React Compiler leaves alone any component with
    one in it, and this screen left alone was drawn afresh, all of it, for
    every switch thrown and every time it was come back to. Nothing in the
    handlers below is thrown onwards, so the line after says the same thing.
  */
  const saveBackup = useCallback(async () => {
    setBusy('export');
    setNote(null);
    try {
      // Nothing is said when the user backs out of choosing a place. They
      // know they did, and "cancelled" is not news.
      if (await exportBackup()) {
        haptic('results', 'confirm');
        setNote({ text: t.common.saved, bad: false });
      }
    } catch (trouble) {
      haptic('results', 'reject');
      setNote({ text: said(trouble, t.settings.exportAll.failed), bad: true });
    }
    setBusy(null);
  }, [t]);

  const chooseBackup = useCallback(async () => {
    setBusy('import');
    setNote(null);
    try {
      const found = await openBackup();
      if (found) {
        setRefused(null);
        setImported(false);
        setOpened(found);
      }
    } catch (trouble) {
      haptic('results', 'reject');
      setNote({ text: said(trouble, t.common.fileUnreadable), bad: true });
    }
    setBusy(null);
  }, [t]);

  const bringIn = useCallback(
    async (mode: 'merge' | 'replace') => {
      if (!opened) return;
      setApplying(true);
      setRefused(null);
      try {
        await applyBackup(opened, mode);
        haptic('results', 'confirm');
        setImported(true);
      } catch (trouble) {
        haptic('results', 'reject');
        // The write is all or nothing, so a failure here has changed nothing.
        setRefused(t.settings.importBackup.refused(said(trouble, t.settings.importBackup.failed)));
      }
      setApplying(false);
    },
    [opened, t]
  );

  return (
    <SettingsPage
      sheets={
        <>
          <BackupSheet
            opened={opened}
            working={applying}
            finished={imported}
            failure={refused}
            onMerge={() => void bringIn('merge')}
            onReplace={() => void bringIn('replace')}
            onCancel={() => setOpened(null)}
            onRestart={() => void restart()}
          />
        </>
      }>
      <View style={styles.card}>
        <Pressable
          android_ripple={pressed}
          accessibilityRole="button"
          disabled={busy != null}
          style={styles.row}
          onPress={() => void saveBackup()}>
          <View style={styles.line}>
            <Text style={styles.title}>{t.settings.exportAll.title}</Text>
            {busy === 'export' ? <Busy color={c.textMuted} /> : <Chevron />}
          </View>
          <Text style={styles.muted}>{t.settings.exportAll.note}</Text>
        </Pressable>
        <View style={styles.rule} />
        <Pressable
          android_ripple={pressed}
          accessibilityRole="button"
          disabled={busy != null}
          style={styles.row}
          onPress={() => void chooseBackup()}>
          <View style={styles.line}>
            <Text style={styles.title}>{t.settings.importBackup.title}</Text>
            {busy === 'import' ? <Busy color={c.textMuted} /> : <Chevron />}
          </View>
          <Text style={styles.muted}>{t.settings.importBackup.note}</Text>
        </Pressable>
      </View>
      {/* Under the backup's card, which is what it is about. */}
      {note ? (
        <Note tone={note.bad ? 'bad' : 'good'} style={styles.noteRoom}>
          {note.text}
        </Note>
      ) : null}
      {/*
        Another app's history, a card of its own (2 Dec, Kayra): it is not
        this app's backup, and beside its import it was taken for another way
        of doing the same. A page of its own: how each app hands its history
        over, and the way to bring it in (`settings-history`).
      */}
      <View style={styles.card}>
        <LinkRow title={t.backup.history.title} hint={t.backup.history.note} href="/settings-history" />
      </View>
      {/* The same backup, made by itself into a folder chosen once: see `backup/auto.ts`. */}
      <AutoBackupSettings />
      {/*
        Last, and under a heading that says what it is: its own name, with
        the word Experimental before it, now that there is no group of that
        name for it to stand in. It is the one thing here that sends anything
        about the user anywhere, it needs an account with somebody else, and
        it is newer than everything above it: at the foot of the page it is
        found by whoever goes looking and is in nobody else's way.
      */}
      <ListenBrainzSettings heading={t.settings.sections.experimental} />
    </SettingsPage>
  );
}
