import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { View } from 'react-native';
import { Text } from '../../../components/settings/Find';
import { Switch } from '../../../components/Switch';

import JukeboxAudio from '../../../../modules/jukebox-audio';
import { SettingsPage, useRows, LinkRow } from '../../../components/settings/rows';
import { useT } from '../../../lib/i18n/index';
import { SoundSettings } from '../../../components/PlayerSettings';
import { haptic } from '../../../lib/ui/haptics';

/**
 * What is done to the sound on its way out: the equalizer, the effects, the
 * evening-out of loud and quiet, how one track gives way to the next, and
 * how fast and how high it is all played.
 *
 * The equalizer, the effects and the crossfade are each a page of their own
 * behind a row; speed and pitch are under them, the player's own part.
 */
export default function SoundSettingsScreen() {
  const t = useT();
  const styles = useRows();
  /**
   * Whether tracks are evened out, or null where this build cannot say.
   *
   * Kept by the player rather than with the other settings, because the
   * player has to know it with the app closed. Null until it has answered,
   * and for good on a native build from before the feature — the row is not
   * drawn then, rather than drawn as a switch that does nothing.
   */
  const [even, setEven] = useState<boolean | null>(null);

  useFocusEffect(useCallback(() => {
    JukeboxAudio.getLoudnessAsync?.()
      .then((loudness) => setEven(loudness.enabled))
      .catch(() => setEven(null));
  }, []));

  const shaping = (
    <>
      <LinkRow
        title={t.nav.equalizer}
        hint={t.settings.equalizer.note}
        href="/equalizer"
      />
      <View style={styles.rule} />
      <LinkRow
        title={t.nav.effects}
        hint={t.settings.effects.note}
        href="/effects"
      />
      {/*
        A switch and no more. There is a target level and a ceiling
        behind it, and neither is offered: the one is a standard and
        the other is what stops a turned-up track clipping, and a
        slider for either is a way to make this sound worse.
      */}
      {even !== null ? (
        <>
          <View style={styles.rule} />
          <View style={styles.row}>
            <View style={styles.line}>
              <Text style={styles.title}>{t.settings.loudness.title}</Text>
              <Switch
                // Named, for a screen reader, which otherwise says only "switch, off".
                accessibilityLabel={t.settings.loudness.title}
                value={even}
                onValueChange={(on) => {
                  // Shown at once and put back if the player would not
                  // take it, so the switch never lags the finger.
                  setEven(on);
                  JukeboxAudio.setLoudnessAsync?.({ enabled: on })
                    .then((loudness) => {
                      // Felt as a refusal where the switch goes back on its own.
                      if (loudness.enabled !== on) haptic('results', 'reject');
                      setEven(loudness.enabled);
                    })
                    .catch((failure: unknown) => {
                      console.warn('Even loudness could not be set', failure);
                      haptic('results', 'reject');
                      setEven(!on);
                    });
                }}
              />
            </View>
            <Text style={styles.muted}>{t.settings.loudness.note}</Text>
          </View>
        </>
      ) : null}
    </>
  );
  const pacing = (
    <LinkRow
      title={t.nav.crossfade}
      hint={t.settings.crossfade.note}
      href="/transitions"
    />
  );

  return (
    <SettingsPage>
      <View style={styles.card}>
        {shaping}
        <View style={styles.rule} />
        {pacing}
      </View>
      {/*
        Speed and pitch, as the player's card of settings has them, under the
        rows that open the rest: they were a page of their own behind the
        last row, with the equalizer, the effects and the crossfade over
        again on it and the sleep timer, which is the player's (28 Nov).
      */}
      <View style={styles.sectionAfter}>
        <SoundSettings paced />
      </View>
    </SettingsPage>
  );
}
