import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import JukeboxAudio from '../../../modules/jukebox-audio/index.ts';
import { useT } from '../i18n/index';
import { tell } from '../ui/undo';
import { sharedPage } from './late.ts';

/**
 * Words shared to the app from another, as YouTube Music and Spotify share a
 * song from their own share button (4 Dec, Kayra): the first link in them
 * that is a song's, theirs or one of the app's own, opened on the page for a
 * shared song (`SharedSongPage`). Where there is none, that is said, rather
 * than the share coming to nothing. Draws nothing.
 */
export function SharedText() {
  const router = useRouter();
  const t = useT();

  useEffect(() => {
    const open = (text: string | null | undefined) => {
      if (!text) return;
      const page = text
        .split(/\s+/)
        .filter((word) => /^https?:\/\//i.test(word))
        .map((word) => sharedPage(word))
        .find((found) => found != null);
      if (page) router.push(page as never);
      else tell(t.share.noSongLink, { bad: true });
    };
    open(takeShared());
    const later = JukeboxAudio.addListener('onSharedText', (event) => open(event.text));
    return () => later.remove();
  }, [router, t]);

  return null;
}

function takeShared(): string | null {
  try {
    return JukeboxAudio.takeSharedText?.() ?? null;
  } catch {
    return null;
  }
}
