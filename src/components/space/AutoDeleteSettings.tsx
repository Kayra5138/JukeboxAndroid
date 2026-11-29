import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { NumberStepper } from '../NumberStepper';
import { Text } from '../settings/Find';
import { SectionLabel, SwitchRow, useRows } from '../settings/rows';
import { useT } from '../../lib/i18n/index';
import { autoDelete, setAutoDelete, type AutoDelete } from '../../lib/space/auto';
import { AUTO_MONTHS_RANGE, LONG_AGO_MONTHS } from '../../lib/space/candidates';
import { DISABLED } from '../../lib/theme/measures';

/** The deleting by itself as it is set, or off where the settings cannot be read. */
function autoNow(): AutoDelete {
  try {
    return autoDelete();
  } catch {
    return { on: false, months: LONG_AGO_MONTHS, favorites: false, lists: false };
  }
}

/**
 * Deleting downloads nobody plays, by itself: its switch, how long a song
 * may go unplayed, and whether a song in Favorites or a list may go too,
 * shown faded while it is off so that what it would do is there to read.
 *
 * One card in two places, Settings' page of storage and the head of Free up
 * space, where it was written into the page: a setting looked for in both
 * and set from either (28 Nov). [after] where something stands above it.
 */
export function AutoDeleteSettings({ after = false }: { after?: boolean }) {
  const t = useT();
  const rows = useRows();
  const said = t.space.auto;
  const [auto, setAuto] = useState(() => autoNow());
  // Read again whenever its page is come back to: the other place may have changed it.
  useFocusEffect(useCallback(() => setAuto(autoNow()), []));
  const change = (next: Partial<AutoDelete>) => {
    setAutoDelete(next);
    setAuto((before) => ({ ...before, ...next }));
  };
  return (
    <View>
      <SectionLabel after={after}>{said.heading}</SectionLabel>
      <View style={rows.card}>
        <SwitchRow
          title={said.title}
          hint={auto.on ? said.after(auto.months) : said.off}
          value={auto.on}
          onChange={(on) => change({ on })}
        />
        <View style={!auto.on && faded.off} pointerEvents={auto.on ? 'auto' : 'none'}>
          <View style={rows.rule} />
          <View style={rows.row}>
            <View style={rows.line}>
              <Text style={rows.title}>{said.months}</Text>
              <NumberStepper
                name={said.months}
                range={AUTO_MONTHS_RANGE}
                value={auto.months}
                label={said.monthCount}
                disabled={!auto.on}
                onChange={(months) => change({ months })}
              />
            </View>
          </View>
          <View style={rows.rule} />
          <SwitchRow
            title={said.favorites}
            value={auto.favorites}
            onChange={(favorites) => change({ favorites })}
            disabled={!auto.on}
          />
          <View style={rows.rule} />
          <SwitchRow
            title={said.lists}
            value={auto.lists}
            onChange={(on) => change({ lists: on })}
            disabled={!auto.on}
          />
        </View>
      </View>
    </View>
  );
}

const faded = StyleSheet.create({ off: { opacity: DISABLED } });
