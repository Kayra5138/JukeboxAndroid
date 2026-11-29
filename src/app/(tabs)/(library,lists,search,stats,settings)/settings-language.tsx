import { useState } from 'react';
import { View } from 'react-native';

import { OptionSheet } from '../../../components/OptionSheet';
import { Segmented } from '../../../components/Segmented';
import { Text } from '../../../components/settings/Find';
import { LinkRow, SettingsPage, useRows } from '../../../components/settings/rows';
import { chooseLanguage, LANGUAGES, useLanguage, useT } from '../../../lib/i18n/index';
import { refreshLibrary } from '../../../lib/library/index';
import { namedTargets } from '../../../lib/lyrics/target';
import { chooseLyricsTarget, useLyricsTarget, useUnsupportedTargets } from '../../../lib/lyrics/useTarget';
import { setScriptNames, useScriptNames } from '../../../lib/ui/scriptNames';

/**
 * Everything that is a matter of language, on its own at the top of Settings
 * (28 Nov, Kayra): the language the app speaks, the writing a song's name is
 * shown in where a lookup found it in two, and the language lyrics are
 * translated into. Somebody who wants a name in Latin letters, or the lyrics
 * in another tongue, looks for the word Language first.
 */
export default function LanguageSettingsScreen() {
  const t = useT();
  const styles = useRows();
  const language = useLanguage();
  const [languagesOpen, setLanguagesOpen] = useState(false);
  const writing = useScriptNames();
  const lyricsTarget = useLyricsTarget();
  const unsupportedTargets = useUnsupportedTargets();
  const [targetsOpen, setTargetsOpen] = useState(false);
  const targets = namedTargets(t.languages, language);
  // The one already chosen stays in the list whatever is said of it, so that
  // the row and the tick never name something the list does not hold.
  const offered = targets.filter((target) => target.tag === lyricsTarget || !unsupportedTargets.has(target.tag));

  return (
    <SettingsPage
      sheets={
        <>
          {/*
            Each language written in itself: this is the one setting somebody
            may have to find without being able to read the rest.
          */}
          <OptionSheet
            page
            visible={languagesOpen}
            heading={t.settings.language.title}
            note={`${t.settings.language.note} ${t.welcome.language.made}`}
            options={LANGUAGES.map((entry) => ({ value: entry.id, label: entry.name }))}
            chosen={language}
            onChoose={chooseLanguage}
            onClose={() => setLanguagesOpen(false)}
          />
          {/*
            Named in the language the app is in, unlike the app's own
            languages: this is a list to read, not one to be found in by
            somebody who cannot.
          */}
          <OptionSheet
            page
            visible={targetsOpen}
            heading={t.settings.lyricsLanguage.title}
            note={t.settings.lyricsLanguage.note}
            options={offered.map((target) => ({ value: target.tag, label: target.name }))}
            chosen={lyricsTarget}
            onChoose={chooseLyricsTarget}
            onClose={() => setTargetsOpen(false)}
          />
        </>
      }>
      <View style={styles.card}>
        <LinkRow
          title={t.settings.language.title}
          value={LANGUAGES.find((entry) => entry.id === language)?.name ?? language}
          hint={t.settings.language.note}
          onPress={() => setLanguagesOpen(true)}
        />
        <View style={styles.rule} />
        {/* Which writing a song's name is shown in, where a lookup found it in two. */}
        <View style={styles.row}>
          <View style={styles.line}>
            <Text style={styles.title}>{t.settings.scriptNames.title}</Text>
            <Segmented
              role="radio"
              variant="chips"
              size="compact"
              options={[
                { value: 'latin' as const, label: t.settings.scriptNames.latin },
                { value: 'original' as const, label: t.settings.scriptNames.original },
              ]}
              value={writing}
              onChange={(next) => {
                setScriptNames(next);
                // The library reads its names again, in the writing just chosen.
                void refreshLibrary();
              }}
            />
          </View>
          <Text style={styles.muted}>{t.settings.scriptNames.note}</Text>
        </View>
        <View style={styles.rule} />
        <LinkRow
          title={t.settings.lyricsLanguage.title}
          value={targets.find((target) => target.tag === lyricsTarget)?.name ?? lyricsTarget}
          hint={t.settings.lyricsLanguage.note}
          onPress={() => setTargetsOpen(true)}
        />
      </View>
    </SettingsPage>
  );
}
