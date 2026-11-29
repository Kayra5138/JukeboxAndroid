import { useEffect, useState } from 'react';

import type { DiscoverEntryView } from '../../lib/discover/DiscoverProvider';
import { useTrackArtwork } from '../../lib/media/artwork';
import { standInFor, standInNow } from '../../lib/media/standIns';
import type { Track } from '../../lib/types';

/**
 * The cover a song of Discover is drawn with, never none (25 Nov, Kayra):
 * the one the list came with; where it has none, or it cannot be drawn, the
 * picture of the file once the song is fetched, a still from the video; and
 * failing both, a paper sleeve of its record, as any song with no cover has.
 *
 * The list's cover is kept while there is one, and the file's not put in
 * its place: a row that changed to it showed one sleeve until the download
 * landed and another after. From none to the file's is only one change.
 */
export function useDiscoverCover(entry: DiscoverEntryView): { uri: string | null; onFail: () => void } {
  // The pictures that could not be drawn, not tried again on this row.
  const [failed, setFailed] = useState<readonly string[]>([]);
  const usable = (uri: string | null | undefined) => (uri && !failed.includes(uri) ? uri : null);
  const listed = usable(entry.coverUrl);
  const file = usable(useTrackArtwork(listed ? null : (entry.track ?? null)));
  const sleeve = usable(useSleeve(listed || file ? null : entry));
  const uri = listed ?? file ?? sleeve;
  return { uri, onFail: () => setFailed((now) => (uri && !now.includes(uri) ? [...now, uri] : now)) };
}

/** The paper sleeve of [entry]'s record, made if it is not yet; null for none wanted, or until it is made. */
function useSleeve(entry: DiscoverEntryView | null): string | null {
  const record = entry ? sleeveTrack(entry) : null;
  const [made, setMade] = useState<{ of: string; uri: string | null } | null>(null);
  const key = record ? `${record.album ?? ''}\u0000${record.title}\u0000${record.artist}` : null;
  useEffect(() => {
    if (!record || !key) return;
    if (standInNow(record)) return;
    let gone = false;
    void standInFor(record).then((uri) => {
      if (!gone) setMade({ of: key, uri });
    });
    return () => {
      gone = true;
    };
    // The record as a key: a new object for the same record is no reason to ask again.
  }, [key]);
  if (!record) return null;
  return standInNow(record) ?? (made?.of === key ? made.uri : null);
}

/** What a sleeve is drawn from, of a song that has no file yet: its name, whose it is, its record and the first of its tags. */
function sleeveTrack(entry: DiscoverEntryView): Track {
  return {
    id: `discover:${entry.id}`,
    title: entry.title,
    artist: entry.artist,
    album: entry.release ?? undefined,
    genre: entry.why.tags?.[0] ?? null,
  } as unknown as Track;
}
