import { requireNativeViewManager } from 'expo-modules-core';
import { StyleSheet, Text, View, type ViewProps } from 'react-native';

import { pictureFor, type Covers, type Photos } from '../../lib/stats/photos';
import type { Listener, ListenerPicture } from '../../lib/stats/recapMore';
import { POSTER_FONT } from '../../lib/theme/fonts';

/** The picture of a kind of listener, drawn by the phone: see `EmblemView.kt`. */
const NativeEmblem = requireNativeViewManager<ViewProps & { kind: string; pictures: (string | null)[]; share: number; accent: string }>('JukeboxAudio', 'EmblemView');

/**
 * The picture of a kind of listener (3 Dec, Kayra: the card was all words;
 * then, of the first try, "much more detailed, finer, made once and kept"),
 * each with the period's own pictures in it: the moon holding the song of the
 * nights, the sun of the mornings over hills, the artist in a heart, the song
 * of a day in the arrow of a repeat, the new artists round a compass, covers
 * hurrying past a skip, a record played round to its end, the year's covers
 * in a ring. Drawn by the phone on a canvas (`EmblemView.kt`), in a frame 270
 * by 220 of the card's units, so that the card written out has every line of
 * it; the figure it says, where it says one, over it in the poster type.
 */
export function ListenerEmblem({
  type,
  pictures,
  covers,
  photos,
  unit: cardUnit,
  accent,
  ground,
  times,
  share,
}: {
  type: Listener;
  pictures: readonly ListenerPicture[];
  covers: Covers;
  photos: Photos;
  unit: number;
  accent: string;
  /** The card's darkest colour, for the writing on the figure's badge. */
  ground: string;
  /** On repeat, the times in a day. */
  times: number | null;
  /** Seen through to the end, a share, for the record's ring and its badge. */
  share: number;
}) {
  // A little under the card's own units: at full size the picture, the name on two lines and the chips were more than the card had room for.
  const unit = cardUnit * EMBLEM_SCALE;
  const uris = pictures.map((picture) => pictureFor(picture.sample, covers, picture.name ? photos.get(picture.name) : undefined) ?? null);
  const badge =
    type === 'repeat' && times != null ? { text: `${times}×`, left: 168, top: 150 } : type === 'whole' ? { text: `${Math.round(share * 100)}%`, left: 6, top: 170 } : null;
  return (
    <View style={{ width: FRAME_W * unit, height: FRAME_H * unit, alignSelf: 'center' }}>
      <NativeEmblem pointerEvents="none" style={StyleSheet.absoluteFill} kind={type} pictures={uris} share={share} accent={accent} />
      {badge ? (
        <View style={[styles.badge, { left: badge.left * unit, top: badge.top * unit, backgroundColor: accent, borderRadius: 10 * unit, paddingHorizontal: 9 * unit }]}>
          <Text style={[styles.figure, { color: ground, fontSize: 26 * unit, lineHeight: 32 * unit }]}>{badge.text}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** How large the picture is drawn against the card's units. */
const EMBLEM_SCALE = 0.86;

/** The frame the picture is drawn in, in the card's units (`EmblemView.kt` draws in the same). */
const FRAME_W = 270;
const FRAME_H = 220;

const styles = StyleSheet.create({
  badge: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  figure: { fontFamily: POSTER_FONT, fontWeight: 'normal', includeFontPadding: false },
});
