import { useMemo, useSyncExternalStore } from 'react';

import { useDiscoverActions } from '../../lib/discover/DiscoverProvider';
import type { DiscoverPreview } from '../../lib/discover/view';
import { listening, stopListenPreview } from '../../lib/listen/index';
import { useDiscoverPreview } from './hooks';

/**
 * The preview being heard now, whoever started it, and how to stop it: a
 * song of Discover's, or one being listened to from Search or from a shared
 * link while it is fetched (4 Dec, Kayra: the bar of what is playing went
 * on naming the song paused for it, as if nothing were heard). What the bar
 * of what is playing stands aside for (`PreviewBar`).
 */
export function useHeardPreview(): { preview: DiscoverPreview; stop: () => void } | null {
  const discover = useDiscoverPreview();
  const { play } = useDiscoverActions();
  const waiting = useSyncExternalStore(listening.subscribe, listening.get);
  const fetched = useMemo<DiscoverPreview | null>(
    () =>
      waiting?.previewing
        ? { id: waiting.jobId, title: waiting.title, artist: waiting.artist, coverUrl: waiting.cover }
        : null,
    [waiting]
  );
  return useMemo(() => {
    // A Discover song's tap on its row stops it, and the bar's is that tap.
    if (discover) return { preview: discover, stop: () => play(discover.id) };
    if (fetched) return { preview: fetched, stop: stopListenPreview };
    return null;
  }, [discover, fetched, play]);
}
