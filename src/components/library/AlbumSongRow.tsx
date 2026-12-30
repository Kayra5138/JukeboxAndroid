import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTrim } from '../../lib/library/trims';
import { playedSec } from '../../lib/media/trim';
import type { EnrichedTrack } from '../../lib/media/merge';
import { useIsCurrent } from '../../lib/player/current';
import { makeStyles } from '../../lib/theme/index';
import { ALBUM_COVER, lineFor, SPACE, TYPE } from '../../lib/theme/measures';
import { MediaRow } from '../MediaRow';
import { formatDuration } from '../TrackRow';

/**
 * One song of a record laid out under it in the albums list (17 Dec, Kayra,
 * as on the computer): its number on the record where the cover of a song's
 * row would be, so that the names stand under the record's own, and the rest
 * of a song's row, the one playing, its length, the box and the menu. Set
 * closest (`line`, 21 Dec, Kayra): many are seen at once.
 *
 * Handed the record and its place in it, and answering with them, so that
 * every song of every record is given the same handlers.
 */
export const AlbumSongRow = memo(function AlbumSongRow({
  tracks,
  at,
  by,
  chosen,
  beside = false,
  onPress,
  onLongPress,
}: {
  /** The record's songs, in its order. */
  tracks: EnrichedTrack[];
  at: number;
  /** Whoever the record is by: a song by somebody else says who. */
  by: string | null | undefined;
  /** Whether it is ticked, and absent while nothing is being chosen. */
  chosen?: boolean;
  /** Beside the record's cover rather than under it (sideways): the number in a column of its own width, not a cover's. */
  beside?: boolean;
  onPress: (tracks: EnrichedTrack[], at: number) => void;
  onLongPress: (track: EnrichedTrack) => void;
}) {
  const styles = useStyles();
  const track = tracks[at]!;
  const playing = useIsCurrent(track.id);
  const number = track.trackNumber != null && track.trackNumber > 0 ? track.trackNumber : at + 1;
  const other = track.artist && track.artist !== by ? track.artist : null;
  const trim = useTrim(track.id);
  return (
    <MediaRow
      size="line"
      lead={
        <View style={[styles.number, beside && styles.numberBeside]}>
          <Text style={[styles.numberText, playing && styles.playingNumber]} numberOfLines={1}>
            {number}
          </Text>
        </View>
      }
      title={track.title}
      subtitle={other}
      playing={playing}
      meta={formatDuration(playedSec(track.durationSec, trim))}
      check={chosen}
      selected={chosen === true}
      onPress={() => onPress(tracks, at)}
      onLongPress={() => onLongPress(track)}
      accessibilityLabel={`${number}. ${track.title}${other ? `, ${other}` : ''}`}
    />
  );
});

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    number: { width: ALBUM_COVER, alignItems: 'center' },
    numberBeside: { width: SPACE.xl },
    numberText: { color: c.textMuted, fontSize: TYPE.small, lineHeight: lineFor(TYPE.small), fontVariant: ['tabular-nums'] },
    playingNumber: { color: c.accent, fontWeight: '700' },
  })
);
