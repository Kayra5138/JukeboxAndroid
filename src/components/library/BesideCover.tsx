import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { makeStyles, usePressed } from '../../lib/theme/index';
import { SHELF_COVER, SPACE } from '../../lib/theme/measures';
import type { Track } from '../../lib/types';
import { haptic } from '../../lib/ui/haptics';
import { ROW_SIDE } from '../MediaRow';
import { PlaylistCover } from '../PlaylistCover';
import { Pressable } from '../Pressable';

/** The height the cover takes of its record's line, its room above and below included. */
export const BESIDE_COVER = SHELF_COVER + 2 * SPACE.m;

/** How far in the rows beside the cover begin, and those of the record's songs that come under it. */
export const BESIDE_IN = ROW_SIDE + SHELF_COVER;

/**
 * An open record of the albums list with the phone on its side (22 Dec,
 * Kayra, as on the computer): its cover large at the left, and beside it its
 * own row, with its name, its menu and its arrow, and the first of its songs
 * ([children]). The cover opens the record and is held for its menu, as its
 * row is; to a screen reader the row alone says so.
 */
export function BesideCover({
  id,
  tracks,
  cover,
  onPress,
  onLongPress,
  children,
}: {
  id: string;
  tracks: Track[];
  cover: readonly Track[];
  onPress: (id: string) => void;
  onLongPress: (id: string) => void;
  children: ReactNode;
}) {
  const styles = useStyles();
  const pressed = usePressed();
  return (
    <View style={styles.line}>
      <Pressable
        android_ripple={{ ...pressed, foreground: true }}
        style={styles.cover}
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        onPress={() => onPress(id)}
        onLongPress={() => {
          haptic('holds', 'hold');
          onLongPress(id);
        }}>
        <PlaylistCover tracks={tracks} chosen={null} sleeve={cover} size={SHELF_COVER} />
      </Pressable>
      <View style={styles.rows}>{children}</View>
    </View>
  );
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    line: { flexDirection: 'row', alignItems: 'flex-start', minHeight: BESIDE_COVER },
    cover: { marginLeft: ROW_SIDE, marginTop: SPACE.m, borderRadius: c.radius.cover, overflow: 'hidden' },
    rows: { flex: 1, minWidth: 0 },
  })
);
