import { StyleSheet, Text, View } from 'react-native';
import { SPACE, TYPE, ROUND, lineFor } from '../../lib/theme/measures';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarPane, useBarPaneHalo } from '../BarPane';
import { useMiniFloats } from '../../lib/ui/floatingBars';
import { FLOATING_MARGIN } from '../../lib/ui/miniPlayer';

import { PauseIcon } from '../Icons';
import { Image } from '../Picture';
import { Pressable } from '../Pressable';
import type { DiscoverPreview } from '../../lib/discover/view';
import { useT } from '../../lib/i18n/index';
import { makeStyles, outlineWidth, usePressed } from '../../lib/theme/index';

/**
 * What is coming out of the speaker when it is a preview.
 *
 * Where the bar that says what is playing would be, and in its place: a
 * preview is not in the player, so the player's own bar would go on naming
 * whatever was paused to make room for it — the wrong song, under the right
 * sound. This names the song that is being heard and says, before anything
 * else, that it is a preview of it and that the song itself is coming.
 *
 * One thing can be done to it, which is to stop it. There is nothing to open:
 * it has no place in the queue, no length worth a scrubber, and thirty
 * seconds from now it is the song or it is silence.
 */
export function PreviewBar({
  preview,
  onStop,
  column = false,
  width,
}: {
  preview: DiscoverPreview;
  /** Stops it: a Discover song's, or one heard while the song is fetched (`useHeardPreview`). */
  onStop: () => void;
  column?: boolean;
  /** How wide the panel is when it stands down the side: the width of the bar it stands in for. */
  width?: number;
}) {
  const insets = useSafeAreaInsets();
  const t = useT();
  const styles = useStyles();
  const pressed = usePressed();
  const said = t.discover.preview;
  // Floating where the bar it stands in for floats, and drawn as it is (`BarPane`): one kind of bar along the foot (11 Dec, Kayra).
  const floating = useMiniFloats();
  const halo = useBarPaneHalo();
  const writing = column ? null : halo;
  return (
    <BarPane
      alone
      column={column}
      accessibilityLiveRegion="polite"
      style={
        column
          ? [
              styles.column,
              floating
                ? { width, marginTop: FLOATING_MARGIN, marginBottom: FLOATING_MARGIN, marginRight: insets.right + FLOATING_MARGIN, paddingTop: 14, paddingBottom: 14 }
                : [styles.columnEdge, { width, paddingTop: insets.top + 14, paddingBottom: insets.bottom + 14, paddingRight: SPACE.m + insets.right }],
            ]
          : null
      }>
      {preview.coverUrl ? (
        <Image source={{ uri: preview.coverUrl }} style={column ? styles.artWide : styles.art} contentFit="cover" />
      ) : (
        <View style={[column ? styles.artWide : styles.art, styles.artEmpty]} />
      )}
      <View style={column ? styles.columnText : styles.text}>
        <View style={styles.heading}>
          <Text style={styles.label}>{t.format.upper(said.label)}</Text>
          <Text style={[styles.title, writing]} numberOfLines={column ? 2 : 1}>
            {preview.title}
          </Text>
        </View>
        <Text style={[styles.note, writing]} numberOfLines={column ? 3 : 1}>
          {[preview.artist, said.note].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {/* A tap on the row that is being previewed stops it, and this is that tap. The song goes on being fetched. */}
      <Pressable
        android_ripple={pressed}
        style={styles.stop}
        // Drawn at 44; this much further is the 48 a finger is owed.
        hitSlop={2}
        accessibilityRole="button"
        accessibilityLabel={said.stop}
        onPress={onStop}>
        <PauseIcon size={24} />
      </Pressable>
    </BarPane>
  );
}

const useStyles = makeStyles((c) => StyleSheet.create({
  column: {
    // As long as the panel's room, as the bar of what is playing is (`NowPlayingBar`).
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: SPACE.m,
    paddingTop: SPACE.m,
    gap: SPACE.s,
  },
  // Down the side and not floating, its edge against the pages.
  columnEdge: { borderLeftWidth: Math.max(StyleSheet.hairlineWidth, outlineWidth(c)), borderLeftColor: c.border },
  art: { width: 40, height: 40, borderRadius: c.radius.cover },
  artWide: { width: '100%', aspectRatio: 1, borderRadius: c.radius.cover },
  artEmpty: { backgroundColor: c.surfaceRaised },
  text: { flex: 1, minWidth: 0, gap: SPACE.xxs },
  columnText: { gap: SPACE.xxs },
  heading: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s },
  // The one word that matters here, where the eye lands first and in the colour the app keeps for what is chosen.
  label: { color: c.accent, fontSize: TYPE.label, lineHeight: lineFor(TYPE.label), fontWeight: '700', letterSpacing: 0.8 },
  title: { color: c.text, fontSize: TYPE.body, lineHeight: lineFor(TYPE.body), flexShrink: 1 },
  note: { color: c.textMuted, fontSize: TYPE.hint, lineHeight: lineFor(TYPE.hint) },
  stop: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: ROUND },
}));
