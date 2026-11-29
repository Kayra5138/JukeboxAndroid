import { View } from 'react-native';

import { Segmented } from '../../../components/Segmented';
import { Text } from '../../../components/settings/Find';
import { SettingsPage, SwitchRow, useRows } from '../../../components/settings/rows';
import { useT } from '../../../lib/i18n/index';
import { setMoreButtonShown, useMoreButtonShown } from '../../../lib/ui/moreButton';
import { setRemoveButtonShown, useRemoveButtonShown } from '../../../lib/ui/removeButton';
import { setScrollBarMode, useScrollBarMode } from '../../../lib/ui/scrollBar';
import { setUndoOffers, useUndoOffers } from '../../../lib/ui/undo';

/**
 * What is on a row of a list and what goes with a long list: the three dots
 * of a row's menu, the cross that takes a song out of the queue or a list,
 * the moment to have it back, and the bar beside a long list. They were on
 * the page of how the app looks, among the themes and the bars (28 Nov).
 */
export default function RowsSettingsScreen() {
  const t = useT();
  const styles = useRows();
  /** Held where every row is watching, like the theme; switching it redraws them and this. */
  const dots = useMoreButtonShown();
  const crossQueue = useRemoveButtonShown('queue');
  const crossLists = useRemoveButtonShown('lists');
  const scrollBar = useScrollBarMode();
  const undoOffers = useUndoOffers();

  return (
    <SettingsPage>
      <View style={styles.card}>
        <SwitchRow
          title={t.settings.moreButton.title}
          hint={t.settings.moreButton.note}
          value={dots}
          onChange={setMoreButtonShown}
        />
        <View style={styles.rule} />
        {/* Each on its own: wanted in the queue and not in lists, or the other way (24 Nov, Kayra). */}
        <SwitchRow
          title={t.settings.removeButton.queue}
          hint={t.settings.removeButton.note}
          value={crossQueue}
          onChange={(on) => setRemoveButtonShown('queue', on)}
        />
        <View style={styles.rule} />
        <SwitchRow
          title={t.settings.removeButton.lists}
          hint={t.settings.removeButton.note}
          value={crossLists}
          onChange={(on) => setRemoveButtonShown('lists', on)}
        />
        <View style={styles.rule} />
        {/* Whether a song taken out of a list, let go or turned away is offered back for a moment: see `ui/undo.ts`. */}
        <SwitchRow
          title={t.settings.undoOffers.title}
          hint={t.settings.undoOffers.note}
          value={undoOffers}
          onChange={setUndoOffers}
        />
        <View style={styles.rule} />
        {/*
          The bar beside a long list: there all the while, there while the
          list moves, or never. Three choices across the row under the name,
          where their words have room.
        */}
        <View style={styles.row}>
          <Text style={styles.title}>{t.settings.scrollBar.title}</Text>
          <Segmented
            role="radio"
            variant="chips"
            size="compact"
            layout="fill"
            options={[
              { value: 'always' as const, label: t.settings.scrollBar.always },
              { value: 'moving' as const, label: t.settings.scrollBar.moving },
              { value: 'never' as const, label: t.settings.scrollBar.never },
            ]}
            value={scrollBar}
            onChange={setScrollBarMode}
          />
          <Text style={styles.muted}>{t.settings.scrollBar.note}</Text>
        </View>
      </View>
    </SettingsPage>
  );
}
