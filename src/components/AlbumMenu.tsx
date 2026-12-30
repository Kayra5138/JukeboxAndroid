import { useSyncExternalStore } from 'react';

import { MenuCard, MenuEntry, MenuHeader, type MenuIcon } from './MenuSheet';
import { AsideIcon, BroughtBackIcon, ComputerIcon, DiscIcon, PictureIcon, SearchIcon, SelectIcon } from './Icons';
import { ArtistLinks, LeaveFirst } from './NameLinks';

import { useT } from '../lib/i18n/index';
import { linkedNow } from '../lib/sync/live';
import { useAlbumArtwork } from '../lib/media/artwork';
import type { Track } from '../lib/types';

export type AlbumAction = 'select' | 'rest' | 'computer' | 'lookUp' | 'cover' | 'setAside' | 'bringBack';

/**
 * In the order the sheet shows them; `library.albumActions` says what each is.
 * Of setting it aside and bringing it back, the screen shows the one that
 * applies (`library/setAside.ts`).
 */
const ACTIONS: readonly AlbumAction[] = ['select', 'rest', 'computer', 'lookUp', 'cover', 'setAside', 'bringBack'];

/** For the rack, which has no boxes to tick and so nothing for "Select" to start. */
export const WITHOUT_SELECT: readonly AlbumAction[] = ['select'];

/**
 * What can be done to one album, from a long press on it.
 *
 * `TrackMenu` for a record, and drawn as that is on purpose: the same sheet,
 * the same rows of a name over a line saying what it does, so holding a row
 * down means one thing whichever kind of row it is.
 *
 * Holding an album used to start choosing tracks with it, straight away.
 * That is the first entry here now, one tap further on, because a long press
 * can only do one thing and there is more than one thing to do to an album.
 */
const ICONS: Record<AlbumAction, MenuIcon> = {
  select: SelectIcon,
  // The rest of the record: the tracks on it not had yet.
  rest: DiscIcon,
  // The record on the computer this phone is linked to, as a song's is (sync, 11 Dec).
  computer: ComputerIcon,
  lookUp: SearchIcon,
  cover: PictureIcon,
  setAside: AsideIcon,
  bringBack: BroughtBackIcon,
};

export function AlbumMenu({
  album,
  hidden,
  onSelect,
  onClose,
}: {
  /** [covers] are what its one cover is found among, as the rack and the list of albums find it. */
  album: { name: string; by?: string | null; detail: string; covers?: readonly Track[] } | null;
  hidden?: readonly AlbumAction[];
  onSelect: (action: AlbumAction) => void;
  onClose: () => void;
}) {
  const t = useT();
  const cover = useAlbumArtwork(album?.covers ?? null);
  // The computer's only while it is linked.
  const linked = useSyncExternalStore(linkedNow.subscribe, linkedNow.get);
  return (
    // A card over the page, the bars left as they are, as a song's held is (`MenuCard`).
    <MenuCard visible={album !== null} onClose={onClose}>
      {album ? (
        <>
          {/* Whoever it is by leads to them, the menu put away first. */}
          <LeaveFirst value={onClose}>
            <MenuHeader
              title={album.name}
              detail={
                album.by ? (
                  <>
                    <ArtistLinks credit={album.by} />
                    {album.detail ? ` · ${album.detail}` : ''}
                  </>
                ) : (
                  album.detail
                )
              }
              picture={cover}
            />
          </LeaveFirst>
          {ACTIONS.filter((action) => !hidden?.includes(action) && (action !== 'computer' || linked)).map((action) => {
            // Said as a song's menu says it: the same card follows.
            const words = action === 'computer' ? t.library.menu.computer : t.library.albumActions[action];
            return <MenuEntry key={action} icon={ICONS[action]} label={words.label} hint={words.hint} onPress={() => onSelect(action)} />;
          })}
        </>
      ) : null}
    </MenuCard>
  );
}
