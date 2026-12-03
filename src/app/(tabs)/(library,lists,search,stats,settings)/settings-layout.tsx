import { useState } from 'react';
import { View } from 'react-native';

import { CornerIcon } from '../../../components/Icons';
import { OrderButtons } from '../../../components/settings/OrderButtons';
import { Text } from '../../../components/settings/Find';
import { FoldRow, Half, Halves, LinkRow, SectionLabel, SettingsPage, SwitchRow, useRows } from '../../../components/settings/rows';
import { Segmented } from '../../../components/Segmented';
import { Switch } from '../../../components/Switch';
import { useT } from '../../../lib/i18n/index';
import { chooseCoverRoundness, chooseRoundness, useCoverRoundness, useRoundness } from '../../../lib/theme/index';
import { ROUNDNESS, SPACE } from '../../../lib/theme/measures';
import { useLandscape } from '../../../lib/ui/layout';
import { topAutoHide } from '../../../lib/ui/topHide';
import { setAllFloat, useAllFloat } from '../../../lib/ui/floatingBars';
import { miniFloating } from '../../../lib/ui/miniPlayer';
import { OPTIONAL_TABS } from '../../../lib/ui/tabChoice';
import { bottomMerged, tabFloating } from '../../../lib/ui/tabFloating';
import { setTabLabelsShown, useTabLabelsShown } from '../../../lib/ui/tabLabels';
import { tabOrder } from '../../../lib/ui/tabOrder';
import { setTabShown, useHiddenTabs } from '../../../lib/ui/tabs';
import { topFloating, topMerged } from '../../../lib/ui/topFloating';

/**
 * How the screen is laid out: which bars float and how they are joined, how
 * round every corner is, and the tabs along the bar. It was half of a long
 * page of how the app looks, under the themes (28 Nov).
 *
 * The bar of what is playing floats here with the others, the switches that
 * hang on each other side by side (26 Nov, Kayra); the page of the mini
 * player has a way here to it rather than a switch of its own.
 */
export default function LayoutSettingsScreen() {
  const t = useT();
  const styles = useRows();
  const landscape = useLandscape();
  const autoHide = topAutoHide.useOn();
  const tabsInOrder = tabOrder.useOrder();
  /** Held where the tab bar watches it, so a switch here changes the bar at once. */
  const hiddenTabs = useHiddenTabs();
  /** Held where the bar watches it, as the tabs are. */
  const tabNames = useTabLabelsShown();
  // The one switch for all the bars, and each bar's own folded under it: see `ui/floatingBars.ts`.
  const allFloating = useAllFloat();
  const tabsFloating = tabFloating.useOn();
  const topsFloating = topFloating.useOn();
  // The tabs floating, the bar of what is playing floats with them, and its switch says so.
  const minisFloating = miniFloating.useOn() || tabsFloating;
  const topsMerged = topMerged.useOn();
  const bottomsMerged = bottomMerged.useOn();
  // Open from the first where the bars are some floating and some not, which the one switch, off, does not say.
  const [eachShown, setEachShown] = useState(() => !allFloating && (topsFloating || minisFloating));
  const corners = t.settings.theme.corners;
  const coverCorners = t.settings.theme.coverCorners;
  const coverRoundness = useCoverRoundness();
  const roundness = useRoundness();
  const steps = ROUNDNESS.map((level, at) => ({
    value: level,
    label: corners.steps[level],
    mark: (ink: string) => <CornerIcon color={ink} round={at / (ROUNDNESS.length - 1)} />,
  }));

  return (
    <SettingsPage>
      {/* Two groups, beside each other where there is width for it. */}
      <Halves wide={landscape}>
        <Half>
          <View style={styles.card}>
            {/*
              Which bars float, whatever the theme: all three on one switch,
              and each on its own, with how they are joined, folded under it
              for whoever wants them otherwise (29 Nov, Kayra; each its own
              since 26 Nov).
            */}
            <SwitchRow
              title={t.settings.tabs.floatingBars}
              hint={t.settings.tabs.floatingBarsNote}
              value={allFloating}
              onChange={setAllFloat}
            />
            <View style={styles.rule} />
            <FoldRow
              title={t.settings.tabs.floatingApart}
              hint={t.settings.tabs.floatingApartNote}
              open={eachShown}
              onToggle={() => setEachShown(!eachShown)}>
              <View style={styles.rule} />
              <SwitchRow
                title={t.settings.tabs.topFloating}
                hint={t.settings.tabs.topFloatingNote}
                value={topsFloating}
                onChange={topFloating.set}
              />
              <View style={styles.rule} />
              {/* One pane or two, only to be set while it floats (26 Nov, Kayra). */}
              <SwitchRow
                title={t.settings.tabs.topMerged}
                hint={t.settings.tabs.topMergedNote}
                value={topsMerged}
                disabled={!topsFloating}
                onChange={topMerged.set}
              />
              <View style={styles.rule} />
              <SwitchRow
                title={t.settings.tabs.floating}
                hint={t.settings.tabs.floatingNote}
                value={tabsFloating}
                onChange={tabFloating.set}
              />
              <View style={styles.rule} />
              <SwitchRow
                title={t.settings.tabs.miniFloating}
                hint={tabsFloating ? t.settings.tabs.miniLocked : t.settings.tabs.miniFloatingNote}
                value={minisFloating}
                disabled={tabsFloating}
                onChange={miniFloating.set}
              />
              <View style={styles.rule} />
              {/* The tabs and the bar of what is playing one pane or a capsule each, only to be set while the tabs float. */}
              <SwitchRow
                title={t.settings.tabs.bottomMerged}
                hint={t.settings.tabs.bottomMergedNote}
                value={bottomsMerged}
                disabled={!tabsFloating}
                onChange={bottomMerged.set}
              />
            </FoldRow>
            <View style={styles.rule} />
            {/* Off unless turned on (1 Dec, Kayra): see `ui/topHide.ts`. */}
            <SwitchRow title={t.settings.tabs.autoHide} hint={t.settings.tabs.autoHideNote} value={autoHide} onChange={topAutoHide.set} />
          </View>
          <View style={[styles.card, styles.sectionAfter]}>
            {/*
              How round every corner is, whatever the theme (26 Nov, Kayra):
              seven steps, each a picture of its corner from a square to a
              circle rather than a word.
            */}
            <View style={[styles.row, cornerRow]}>
              <Text style={styles.title}>{corners.title}</Text>
              <Segmented accessibilityLabel={corners.title} options={steps} value={roundness} onChange={chooseRoundness} />
              <Text style={styles.muted}>{corners.note}</Text>
            </View>
            <View style={styles.rule} />
            {/* The covers' own corners, apart from the cards and buttons round them (28 Nov, Kayra). */}
            <View style={[styles.row, cornerRow]}>
              <Text style={styles.title}>{coverCorners.title}</Text>
              <Segmented
                accessibilityLabel={coverCorners.title}
                options={steps}
                value={coverRoundness}
                onChange={chooseCoverRoundness}
              />
              <Text style={styles.muted}>{coverCorners.note}</Text>
            </View>
          </View>
        </Half>

        <Half>
          {/* The tabs that can be taken off the bar: see `ui/tabChoice.ts`. */}
          <SectionLabel after={false}>{t.settings.tabs.title}</SectionLabel>
          <View style={styles.card}>
            {/* All five in the order of the bar, with their arrows; a switch on those that can be taken off it. */}
            {tabsInOrder.map((tab, index) => {
              const optional = (OPTIONAL_TABS as readonly string[]).includes(tab);
              const on = !hiddenTabs.has(tab as (typeof OPTIONAL_TABS)[number]);
              const name = t.nav[tab];
              return (
                <View key={tab}>
                  {index > 0 ? <View style={styles.rule} /> : null}
                  <View style={styles.row}>
                    <View style={styles.line}>
                      <Text style={styles.title}>{name}</Text>
                      <View style={styles.choices}>
                        <OrderButtons
                          name={name}
                          first={index === 0}
                          last={index === tabsInOrder.length - 1}
                          onMove={(by) => tabOrder.move(tab, by)}
                        />
                        {optional ? (
                          <Switch
                            accessibilityLabel={name}
                            value={on}
                            onValueChange={(wanted) => setTabShown(tab as (typeof OPTIONAL_TABS)[number], wanted)}
                          />
                        ) : null}
                      </View>
                    </View>
                    <Text style={styles.muted}>{t.settings.tabs.notes[tab]}</Text>
                  </View>
                </View>
              );
            })}
            <View style={styles.rule} />
            {/* Whether the tabs say their names under their icons. */}
            <SwitchRow
              title={t.settings.tabs.names}
              hint={t.settings.tabs.namesNote}
              value={tabNames}
              onChange={setTabLabelsShown}
            />
          </View>
          <Text style={styles.aside}>{t.settings.tabs.aside}</Text>
          {/*
            Which views the library's switch offers, looked for beside the
            tabs; set with the library, whose views they are.
          */}
          <View style={[styles.card, styles.sectionAfter]}>
            <LinkRow title={t.settings.sections.views} elsewhere={t.settings.sections.library} href="/settings-library" />
          </View>
        </Half>
      </Halves>
    </SettingsPage>
  );
}

// The corners' title, their steps and the note under them, a little apart.
const cornerRow = { gap: SPACE.s };
