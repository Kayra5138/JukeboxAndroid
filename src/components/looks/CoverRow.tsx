import { requireNativeViewManager } from 'expo-modules-core';
import { useEffect, useSyncExternalStore } from 'react';
import { processColor, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { artworkRevision, coversFound, subscribeArtwork, subscribeFound } from '../../lib/media/artworkEvents';

import { useColours } from '../../lib/theme/index';

const NativeCoverRow = requireNativeViewManager<{
  covers: (string | null)[];
  cell: number;
  gap: number;
  pad: number;
  fill: number;
  style?: StyleProp<ViewStyle>;
}>('JukeboxAudio', 'CoverRowView');

/**
 * A row of a close wall drawn as one view: see `CoverRowView.kt`. [coversOf]
 * says where each picture is as far as it is known now, null for none yet,
 * which is drawn as the tile a cover with no picture is everywhere else; it
 * is asked again whenever a cover is found, told how many have been, for it
 * to be seen to depend on that. [ask] sets finding the rest going, once the
 * row is up.
 */
export function CoverRow({
  coversOf,
  ask,
  cell,
  gap,
  pad,
}: {
  coversOf: (found: number) => (string | null)[];
  ask?: () => void;
  cell: number;
  gap: number;
  pad: number;
}) {
  const c = useColours();
  const changed = useSyncExternalStore(subscribeArtwork, artworkRevision);
  const covers = coversOf(changed + useSyncExternalStore(subscribeFound, coversFound));
  useEffect(() => {
    ask?.();
  }, [ask]);
  return <NativeCoverRow covers={covers} cell={cell} gap={gap} pad={pad} fill={(processColor(c.surfaceRaised) as number) ?? 0} style={StyleSheet.absoluteFill} />;
}
