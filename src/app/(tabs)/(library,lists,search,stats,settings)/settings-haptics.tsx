import { Switch, View } from 'react-native';
import { Text } from '../../../components/settings/Find';
import { TAB_SLIDES, tabSlide } from '../../../lib/ui/slideAlong';

import { Slider } from '../../../components/Fader';
import { Segmented } from '../../../components/Segmented';
import { Rule, SettingsPage, SwitchRow, useRows } from '../../../components/settings/rows';
import { useT } from '../../../lib/i18n/index';
import { RECOMMENDED_STRENGTH, STRONGEST } from '../../../lib/ui/hapticsPlan';
import { switchColours, useColours } from '../../../lib/theme/index';
import {
  HAPTIC_GROUPS,
  HAPTIC_MODES,
  haptic,
  hapticSample,
  setHaptics,
  useHaptics,
  type Feel,
  type HapticGroup,
} from '../../../lib/ui/haptics';
import { setStillChosen, useStillChosen } from '../../../lib/ui/motion';

/** What each group is tried out with as it is switched on: its own most typical feel. */
const SAMPLE: Record<HapticGroup, Feel> = {
  holds: 'hold',
  choices: 'toggleOn',
  notches: 'tick',
  results: 'confirm',
  player: 'click',
  menus: 'tick',
  fun: 'heavy',
};

/**
 * Motion and vibration: whether the decoration holds still, and the app's
 * vibration, how much of it and how strong. A category of Settings of its
 * own (28 Nov), where it was the last of a long page of how the app looks.
 *
 * Four ways to have it — none, the few that say most, all, or one's own pick
 * of the kinds of moment there are — and a strength, felt as it is set. The
 * phone's own switch for touch feedback is over all of it, and said so.
 */
export default function HapticsSettingsScreen() {
  const t = useT();
  const styles = useRows();
  const c = useColours();
  const settings = useHaptics();
  const said = t.settings.haptics;
  /** Held where everything that holds still is watching, so it changes the moment it is turned. */
  const still = useStillChosen();
  const slide = tabSlide.useChoice();

  return (
    <SettingsPage>
      <View style={styles.card}>
        {/* Said in a line, which is read, rather than in a paragraph, which is not (4 Dec, Kayra). */}
        <SwitchRow title={t.settings.still.title} hint={t.settings.still.note} value={still} onChange={setStillChosen} />
        <Rule />
        {/* The bars slid along, each tab or choice shown when the finger stops on it or as it comes to it (4 Dec, Kayra): off unless chosen, and what it costs said in its line. */}
        <View style={styles.row}>
          <Text style={styles.title}>{t.settings.liveTabs.title}</Text>
          <Segmented
            role="radio"
            variant="chips"
            size="compact"
            wrap
            options={TAB_SLIDES.map((way) => ({ value: way, label: t.settings.liveTabs.ways[way] }))}
            value={slide}
            onChange={tabSlide.set}
          />
          <Text style={styles.muted}>{t.settings.liveTabs.note}</Text>
        </View>
      </View>
      <View style={[styles.card, styles.sectionAfter]}>
        <View style={styles.row}>
          <Text style={styles.title}>{said.mode}</Text>
          <Segmented
            role="radio"
            variant="chips"
            size="compact"
            wrap
            options={HAPTIC_MODES.map((mode) => ({ value: mode, label: said.modes[mode] }))}
            value={settings.mode}
            onChange={(mode) => {
              setHaptics({ ...settings, mode });
              if (mode !== 'off') hapticSample('click', settings.strength);
            }}
          />
          <Text style={styles.muted}>{said.modeNotes[settings.mode]}</Text>
        </View>
        {settings.mode !== 'off' ? (
          <>
            <View style={styles.rule} />
            <View style={styles.row}>
              <Slider
                label={said.strength}
                value={settings.strength}
                min={0.1}
                // Past the recommended, which is notched and named, to as strong as a motor goes: see `hapticsPlan.ts`.
                max={STRONGEST}
                centre={RECOMMENDED_STRENGTH}
                accent={c.accent}
                snap={(value) => Math.round(value * 20) / 20}
                format={(value) => {
                  const percent = t.format.percent(Math.round(value * 100));
                  return value === RECOMMENDED_STRENGTH ? `${percent} · ${said.recommended}` : percent;
                }}
                onDrag={() => {}}
                onSettle={(strength) => {
                  setHaptics({ ...settings, strength });
                  hapticSample('click', strength);
                }}
              />
              <Text style={styles.muted}>{said.strengthNote}</Text>
            </View>
          </>
        ) : null}
      </View>

      {settings.mode === 'custom' ? (
        <>
          <Text style={[styles.section, styles.sectionAfter]}>{t.format.upper(said.groupsHeading)}</Text>
          <View style={styles.card}>
            {HAPTIC_GROUPS.map((group, at) => (
              <View key={group}>
                {at > 0 ? <View style={styles.rule} /> : null}
                <View style={styles.row}>
                  <View style={styles.line}>
                    <Text style={styles.title}>{said.groups[group].title}</Text>
                    <Switch
                      accessibilityLabel={said.groups[group].title}
                      value={settings.groups[group]}
                      onValueChange={(on) => {
                        setHaptics({ ...settings, groups: { ...settings.groups, [group]: on } });
                        if (on) hapticSample(SAMPLE[group], settings.strength);
                        else haptic('choices', 'toggleOff');
                      }}
                      {...switchColours(c, settings.groups[group])}
                    />
                  </View>
                  <Text style={styles.muted}>{said.groups[group].note}</Text>
                </View>
              </View>
            ))}
          </View>
        </>
      ) : null}

      <Text style={styles.aside}>{said.phone}</Text>
    </SettingsPage>
  );
}
