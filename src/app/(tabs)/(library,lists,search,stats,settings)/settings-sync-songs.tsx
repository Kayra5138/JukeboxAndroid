import { useEffect, useSyncExternalStore } from 'react';
import { useLocalSearchParams } from 'expo-router';

import { CardRow, GroupedCardListPage, useChoosing } from '../../../components/CardList';
import { Note } from '../../../components/Note';
import { ProgressBar } from '../../../components/ProgressBar';
import { useT } from '../../../lib/i18n/index';
import { fetching, fetchSongs, lookThere, songsThere } from '../../../lib/sync/files';
import type { SongItem } from '../../../lib/sync/store';
import { isTapeFolder } from '../../../lib/tapes/rule';
import { tell } from '../../../lib/ui/undo';

/**
 * Settings › Sync › Only on the computer (10 Dec, Kayra): the paired
 * computer's songs this phone does not have, by the folder each is in there,
 * and its tapes together under Tapes (11 Dec, Kayra), to tick and get. Each comes into the same folder under this phone's
 * library; what is being fetched goes on if the page is left.
 */
export default function SyncSongsScreen() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const there = useSyncExternalStore(songsThere.subscribe, songsThere.get);
  const going = useSyncExternalStore(fetching.subscribe, fetching.get);

  // Asked of the computer as the page opens, where it was not asked already.
  useEffect(() => {
    if (id && songsThere.get()?.state !== 'known' && songsThere.get()?.state !== 'asking') void lookThere(id);
  }, [id]);

  const songs = there?.state === 'known' ? there.songs : [];
  const choosing = useChoosing(songs.map((song) => song.sid));
  const size = (bytes: number) => {
    const mb = bytes / (1024 * 1024);
    return mb >= 1024 ? t.space.gigabytes(mb / 1024) : t.space.megabytes(mb);
  };
  const ticked = songs.filter((song) => choosing.has(song.sid));
  const tickedBytes = ticked.reduce((sum, song) => sum + song.size, 0);

  // By the folder each is in on the computer, the folders in order; the tapes, books and shows, together at the end.
  const folderOf = (song: SongItem) => {
    const slash = song.path.lastIndexOf('/');
    return slash > 0 ? song.path.slice(0, slash) : '';
  };
  const isTape = (song: SongItem) => song.tape === true || isTapeFolder(folderOf(song), '');
  const byFolder = new Map<string, SongItem[]>();
  for (const song of songs) {
    const folder = isTape(song) ? TAPES : folderOf(song);
    byFolder.set(folder, [...(byFolder.get(folder) ?? []), song]);
  }
  const folders = [...byFolder.keys()].filter((folder) => folder !== TAPES).sort((a, b) => a.localeCompare(b));
  if (byFolder.has(TAPES)) folders.push(TAPES);

  const get = () => {
    if (!id || ticked.length === 0) return;
    const chosen = ticked;
    choosing.clear();
    void fetchSongs(id, chosen).then((got) => {
      if (got > 0) tell(t.sync.gotSongs(got));
      if (got < chosen.length) tell(t.sync.notGotSongs(chosen.length - got), { bad: true });
    });
  };

  return (
    <GroupedCardListPage
      groups={
        there == null || there.state === 'asking'
          ? null
          : folders.map((folder) => {
              const rows = byFolder.get(folder)!;
              const sids = rows.map((song) => song.sid);
              const all = sids.every((sid) => choosing.has(sid));
              const some = !all && sids.some((sid) => choosing.has(sid));
              const name = folder === TAPES ? t.library.views.tapes : folder || t.sync.mainFolder;
              return {
                key: folder,
                title: name,
                subtitle: t.space.groupSize(rows.length, size(rows.reduce((sum, song) => sum + song.size, 0))),
                rows,
                check: { on: all, mixed: some, label: t.space.tickGroup(name), onPress: () => choosing.set(sids, !all) },
              };
            })
      }
      keyOf={(song) => song.sid}
      note={t.sync.onComputerNote}
      empty={t.sync.onComputerEmpty}
      error={there?.state === 'failed' ? t.sync.notAsked : null}
      onRetry={id ? () => void lookThere(id) : undefined}
      openHint={t.space.showHint}
      choosing={choosing}
      header={
        // How the getting goes, here while the bar of what is ticked is gone: the songs in, and the one coming.
        going ? (
          <>
            <Note>{t.sync.gettingSongs(going.done, going.all.length)}</Note>
            <ProgressBar value={(going.done + (going.bytes / (going.all[going.done]?.size || 1))) / going.all.length} />
          </>
        ) : null
      }
      renderRow={(song) => (
        <CardRow
          choice={{ on: choosing.has(song.sid), shape: 'box' }}
          title={song.title}
          subtitle={`${isTape(song) ? folderOf(song) : (song.artist ?? t.common.unknownArtist)} · ${size(song.size)}`}
          onPress={() => choosing.toggle(song.sid)}
        />
      )}
      bar={{
        actions: [
          { label: t.common.clear, onPress: choosing.clear },
          {
            label: going ? t.sync.gettingSongs(going.done, going.all.length) : t.sync.getSongs(ticked.length, size(tickedBytes)),
            busy: going != null,
            disabled: ticked.length === 0 || going != null,
            onPress: get,
          },
        ],
      }}
    />
  );
}

/** The group of the tapes: a key no folder's path can be. */
const TAPES = '\u0000tapes';
