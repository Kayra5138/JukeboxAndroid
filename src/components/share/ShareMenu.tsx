import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { FileIcon, LinkIcon, ShareIcon } from '../Icons';
import { MenuCard, MenuEntry, MenuHeader, type MenuIcon } from '../MenuSheet';
import { useT } from '../../lib/i18n/index';
import { useTrackArtwork } from '../../lib/media/artwork';
import { canShare, shareTracks } from '../../lib/media/share';
import { shareSongLink } from '../../lib/share/send';
import { shareWays, type ShareWay } from '../../lib/share/ways';
import { isTape } from '../../lib/tapes/tape';
import type { Track } from '../../lib/types';
import { haptic } from '../../lib/ui/haptics';

const ICONS: Record<ShareWay, MenuIcon> = { link: LinkIcon, sound: ShareIcon, document: FileIcon };

/** The ways [tracks] can go: see `share/ways.ts`. */
export function waysToShare(tracks: readonly Track[]): ShareWay[] {
  return shareWays(tracks, { file: canShare, tape: isTape });
}

/**
 * Sharing songs, from wherever they are shared: a song's menu, its ring, a
 * selection. One button (2 Dec, Kayra), which asks how where there is more
 * than one way, on a menu card of its own, and goes the one way there is
 * where there is one. The screen draws `element` once and calls `share`;
 * [onFailed] is told, in words, why nothing went.
 */
export function useShare({ onFailed }: { onFailed?: (message: string) => void } = {}): {
  share: (tracks: readonly Track[]) => void;
  element: ReactNode;
} {
  const [asked, setAsked] = useState<readonly Track[] | null>(null);
  // The latest, for a share that fails after the screen has drawn again; `share` stays the same for rows that are memoised.
  const failed = useRef(onFailed);
  useEffect(() => {
    failed.current = onFailed;
  });

  const go = useCallback((tracks: readonly Track[], way: ShareWay) => {
    const going = way === 'link' ? shareSongLink(tracks[0]!) : shareTracks(tracks, way === 'document');
    going.catch((error: unknown) => {
      haptic('results', 'reject');
      failed.current?.(error instanceof Error ? error.message : String(error));
    });
  }, []);

  const share = useCallback(
    (tracks: readonly Track[]) => {
      const ways = waysToShare(tracks);
      if (ways.length === 1) go(tracks, ways[0]!);
      else if (ways.length > 1) setAsked(tracks);
    },
    [go]
  );

  const element = (
    <ShareMenu
      tracks={asked}
      onWay={(way) => {
        const tracks = asked;
        setAsked(null);
        if (tracks) go(tracks, way);
      }}
      onClose={() => setAsked(null)}
    />
  );

  return { share, element };
}

/** The card that asks how: the song, or how many, at its top, and each way with a line saying what it does. */
function ShareMenu({
  tracks,
  onWay,
  onClose,
}: {
  tracks: readonly Track[] | null;
  onWay: (way: ShareWay) => void;
  onClose: () => void;
}) {
  const t = useT();
  const said = t.share.ways;
  const one = tracks?.length === 1 ? tracks[0]! : null;
  const artwork = useTrackArtwork(one);
  const ways = tracks ? waysToShare(tracks) : [];
  const words: Record<ShareWay, { label: string; detail: string }> = {
    link: { label: said.link, detail: said.linkDetail },
    sound: { label: said.sound, detail: said.soundDetail },
    document: { label: said.document, detail: said.documentDetail },
  };
  return (
    <MenuCard visible={tracks != null} onClose={onClose}>
      <MenuHeader
        title={one ? one.title : said.title}
        detail={one ? one.artist || null : said.songs(tracks?.length ?? 0)}
        picture={one ? artwork : false}
      />
      {ways.map((way) => (
        <MenuEntry key={way} icon={ICONS[way]} label={words[way].label} detail={words[way].detail} onPress={() => onWay(way)} />
      ))}
    </MenuCard>
  );
}
