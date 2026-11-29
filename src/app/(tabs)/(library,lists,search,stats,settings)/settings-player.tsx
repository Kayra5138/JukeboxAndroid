import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { View } from 'react-native';

import { ListButtonSetting } from '../../../components/ListButtonSetting';
import { LyricsFolderSetting } from '../../../components/LyricsFolderSetting';
import { NumberStepper } from '../../../components/NumberStepper';
import { Text } from '../../../components/settings/Find';
import { LinkRow, SettingsPage, useRows } from '../../../components/settings/rows';
import { readSetting, SETTINGS, writeSetting } from '../../../lib/db/index';
import { useLanguage, useT } from '../../../lib/i18n/index';
import { namedTargets } from '../../../lib/lyrics/target';
import { useLyricsTarget } from '../../../lib/lyrics/useTarget';
import { JUMP_RANGE, stepFrom } from '../../../lib/player/jump';
import { jumpStepChanged } from '../../../lib/tapes/settings';
import { useCoverMotion, useSongLook } from '../../../lib/ui/coverLook';
import { useLibraryViews } from '../../../lib/ui/libraryViews';

/**
 * The player: what stands where the cover is, how far its jump buttons go,
 * its button for adding to a list, and lyrics read from .lrc files beside
 * the songs. What plays next is a category of its own, Favorites is with
 * the lists, and the language lyrics are translated into is with the
 * language, each with a way to it here where it is looked for (28 Nov).
 */
export default function PlayerSettingsScreen() {
  const t = useT();
  const styles = useRows();
  const language = useLanguage();
  const lyricsTarget = useLyricsTarget();
  // What the player shows where the cover is, and what moves with the music, to be named on its row.
  const songLook = useSongLook();
  const coverMotion = useCoverMotion();
  const tapes = useLibraryViews().includes('tapes');
  const [jump, setJump] = useState(() => stepFrom(readSetting(SETTINGS.jumpSeconds)));

  useFocusEffect(useCallback(() => {
    setJump(stepFrom(readSetting(SETTINGS.jumpSeconds)));
  }, []));

  const target = namedTargets(t.languages, language).find((one) => one.tag === lyricsTarget)?.name ?? lyricsTarget;

  return (
    <SettingsPage>
      <View style={styles.card}>
        {/* How the player looks: its own page. */}
        <LinkRow
          title={t.settings.playerLook.title}
          value={
            coverMotion === 'none'
              ? t.settings.coverLook[songLook]
              : `${t.settings.coverLook[songLook]} · ${t.settings.coverLook[coverMotion]}`
          }
          hint={t.settings.playerLook.open}
          href="/player-look"
        />
        <View style={styles.rule} />
        {/* Any number of seconds up to a minute, one more or one less or typed: see `NumberStepper`. */}
        <View style={styles.row}>
          <View style={styles.line}>
            <Text style={styles.title}>{t.settings.jump.title}</Text>
            <NumberStepper
              name={t.settings.jump.title}
              range={JUMP_RANGE}
              value={jump}
              onChange={(seconds) => {
                setJump(seconds);
                writeSetting(SETTINGS.jumpSeconds, String(seconds));
                jumpStepChanged();
              }}
            />
          </View>
          <Text style={styles.muted}>{t.settings.jump.note}</Text>
        </View>
        {/* A tape's own jumps are set with the tapes; looked for beside the music's. */}
        {tapes ? (
          <>
            <View style={styles.rule} />
            <LinkRow title={t.settings.tapeJumps} elsewhere={t.settings.sections.tapes} href="/settings-tapes" />
          </>
        ) : null}
        <View style={styles.rule} />
        <ListButtonSetting />
      </View>
      <View style={[styles.card, styles.sectionAfter]}>
        {/* See the component for why it asks for a folder. */}
        <LyricsFolderSetting />
        <View style={styles.rule} />
        <LinkRow title={t.settings.lyricsLanguage.title} value={target} elsewhere={t.settings.language.title} href="/settings-language" />
      </View>
    </SettingsPage>
  );
}
