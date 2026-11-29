import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { HeartIcon, PinIcon } from './Icons';
import { PlaylistCover } from './PlaylistCover';
import type { Playlist } from '../lib/db/playlists';
import { coverCorner, ICON, ROW_COVER } from '../lib/theme/measures';
import { makeStyles, useColours } from '../lib/theme/index';
import type { Track } from '../lib/types';

/**
 * A list's cover at [size]: the picture chosen for it, the song chosen, or its
 * first four in a square; for Favorites, the newest four of it behind the
 * heart, or the heart alone on the accent while it is empty. The same in a
 * row of the tab and in its walls of covers. [pinned] puts a pin on its
 * top left corner, for a list pinned to the head of the tab: said on the
 * cover, not beside the name, where it crowded the row (24 Nov, Kayra).
 */
export function ListArt({ list, tracks, size, pinned = false }: { list: Playlist; tracks: Track[]; size: number; pinned?: boolean }) {
  const art = <Art list={list} tracks={tracks} size={size} />;
  if (!pinned) return art;
  return (
    <View>
      {art}
      <Pin size={size} />
    </View>
  );
}

/**
 * The pin on a pinned list's cover: stuck in at its top left corner, leaning
 * across it, its head out past the corner (24 Nov, Kayra). In the accent, a
 * pin's colour, which reads on the page round the corner and over a cover.
 */
function Pin({ size }: { size: number }) {
  const c = useColours();
  const pin = Math.max(PIN_LEAST, Math.round(size * PIN_SHARE));
  const out = -Math.round(pin * PIN_OUT);
  return (
    <View
      style={{ position: 'absolute', top: out, left: out, transform: [{ rotate: '-45deg' }] }}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none">
      <PinIcon size={pin} color={c.accent} />
    </View>
  );
}

/** How big the pin is against the cover, the least it may be, and how much of it stands out past the corner. */
const PIN_SHARE = 0.42;
const PIN_LEAST = 18;
const PIN_OUT = 0.3;

function Art({ list, tracks, size }: { list: Playlist; tracks: Track[]; size: number }) {
  if (list.kind !== 'favorites') {
    return (
      <PlaylistCover tracks={tracks} chosen={tracks.find((entry) => entry.id === list.coverTrackId) ?? null} picture={list.coverUri} size={size} />
    );
  }
  return <MarkedArt tracks={tracks} size={size} mark={(at, colour) => <HeartIcon size={at} color={colour} full />} />;
}

/**
 * A list's first four in a square with its sign over them, large and in the
 * middle, the square dimmed under it so that it reads over any cover; the
 * sign alone on the accent while there is nothing to show. Favorites' heart,
 * and the sign of each list made from listening (24 Nov, Kayra).
 */
export function MarkedArt({
  tracks,
  size,
  mark,
}: {
  tracks: readonly Track[];
  size: number;
  /** The sign, drawn [at] across in [colour]. */
  mark: (at: number, colour: string) => ReactNode;
}) {
  const styles = useStyles();
  const c = useColours();
  const at = Math.round(size * MARK_SHARE);
  const corner = coverCorner(c.radius, size);
  return (
    // As PlaylistCover rounds a square this size, so it sits among the covers as one of them; clipped only where it has corners to clip to.
    <View style={[styles.marked, corner > 0 && styles.clipped, { width: size, height: size, borderRadius: corner }]}>
      {tracks.length > 0 ? (
        <>
          <View style={StyleSheet.absoluteFill}>
            <PlaylistCover tracks={[...tracks]} chosen={null} picture={null} size={size} />
          </View>
          <View style={styles.veil} />
          {mark(at, '#ffffff')}
        </>
      ) : (
        mark(at, c.onAccent)
      )}
    </View>
  );
}

/** How much of the square its sign takes: a fifth more than the row's icon is of the row's cover (24 Nov, Kayra). */
const MARK_SHARE = (ICON / ROW_COVER) * 1.2;

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    marked: { alignItems: 'center', justifyContent: 'center', backgroundColor: c.accent },
    clipped: { overflow: 'hidden' },
    veil: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.38)' },
  })
);
