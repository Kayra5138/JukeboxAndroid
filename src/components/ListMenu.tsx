import { useSyncExternalStore } from 'react';

import { MenuCard, MENU_ART, MenuEntry, MenuHeader, MenuQuick, type MenuIcon } from './MenuSheet';
import {
  AsideIcon,
  BroughtBackIcon,
  ComputerIcon,
  CopyIcon,
  FileWriteIcon,
  PencilIcon,
  PinIcon,
  PlayIcon,
  PlayNextIcon,
  QueueIcon,
  SelectIcon,
  ShuffleIcon,
  SmartIcon,
  TrashIcon,
} from './Icons';
import { ListArt } from './ListArt';

import type { Playlist } from '../lib/db/playlists';
import { useT } from '../lib/i18n/index';
import { linkedNow } from '../lib/sync/live';
import type { Track } from '../lib/types';

export type ListAction =
  | 'play'
  | 'shuffle'
  | 'next'
  | 'queue'
  | 'pin'
  | 'computer'
  | 'select'
  | 'rename'
  | 'rules'
  | 'copy'
  | 'export'
  | 'setAside'
  | 'bringBack'
  | 'delete';

/**
 * What can be done to one list from the Lists tab, held or by its dots: the
 * song's menu and the record's made for a list, the same card with its four
 * across the top and its rows under them. What only a list's own page can do
 * (its cover, the songs it might want) is left to that page.
 */
export function ListMenu({
  list,
  tracks,
  detail,
  aside,
  exportable,
  onChoose,
  onClose,
}: {
  list: Playlist | null;
  /** Its first few songs, for the square of its cover. */
  tracks: Track[];
  /** What its row says it holds. */
  detail: string;
  /** Whether it is set aside, which decides which of the two ways it is offered. */
  aside: boolean;
  /** Whether a list can be written out to a file on this build. */
  exportable: boolean;
  onChoose: (action: ListAction) => void;
  onClose: () => void;
}) {
  const t = useT();
  const said = t.lists.menu;
  const linked = useSyncExternalStore(linkedNow.subscribe, linkedNow.get);
  const entry = (action: ListAction, icon: MenuIcon, label: string, hint?: string, danger?: boolean) => (
    <MenuEntry key={action} icon={icon} label={label} hint={hint} danger={danger} onPress={() => onChoose(action)} />
  );
  return (
    <MenuCard visible={list !== null} onClose={onClose}>
      {list ? (
        <>
          <MenuHeader title={list.name} detail={detail} art={<ListArt list={list} tracks={tracks} size={MENU_ART} />} />
          <MenuQuick
            entries={[
              { key: 'play', icon: PlayIcon, short: t.common.play, label: t.common.play, onPress: () => onChoose('play') },
              { key: 'shuffle', icon: ShuffleIcon, short: t.common.shuffle, label: t.common.shuffle, onPress: () => onChoose('shuffle') },
              {
                key: 'next',
                icon: PlayNextIcon,
                short: t.library.menu.quickNext,
                label: t.library.menu.playNext.label,
                hint: t.library.menu.playNext.hint,
                onPress: () => onChoose('next'),
              },
              {
                key: 'queue',
                icon: QueueIcon,
                short: t.library.menu.quickQueue,
                label: t.library.menu.addToQueue.label,
                hint: t.library.menu.addToQueue.hint,
                onPress: () => onChoose('queue'),
              },
            ]}
          />
          {entry('pin', PinIcon, list.pinnedAt != null ? t.lists.list.unpin : t.lists.list.pin)}
          {/* On the computer this phone is linked to, as a song's and a record's are (sync, 11 Dec). */}
          {linked ? entry('computer', ComputerIcon, t.library.menu.computer.label, t.library.menu.computer.hint) : null}
          {entry('select', SelectIcon, said.select.label, said.select.hint)}
          {entry('rename', PencilIcon, t.common.rename)}
          {/* What a smart list holds is changed by changing what it asks for. */}
          {list.kind === 'smart' ? entry('rules', SmartIcon, t.smart.editRules) : null}
          {entry('copy', CopyIcon, said.copy.label, said.copy.hint)}
          {exportable ? entry('export', FileWriteIcon, t.lists.files.export) : null}
          {aside
            ? entry('bringBack', BroughtBackIcon, t.library.albumActions.bringBack.label, t.library.albumActions.bringBack.hint)
            : entry('setAside', AsideIcon, t.library.albumActions.setAside.label, t.library.albumActions.setAside.hint)}
          {/* Favorites has no Delete: the heart has to have somewhere to put a song. */}
          {list.kind === 'favorites' ? null : entry('delete', TrashIcon, t.lists.list.deleteList, undefined, true)}
        </>
      ) : null}
    </MenuCard>
  );
}
