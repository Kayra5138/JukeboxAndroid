import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CardListPage, CardRow, ListCard, useChoosing } from '../../../components/CardList';
import { NumberStepper } from '../../../components/NumberStepper';
import { LinkRow, Rule, SwitchRow, useRows } from '../../../components/settings/rows';
import { TextPrompt } from '../../../components/TextPrompt';
import { slotState } from '../../../lib/album/fetch';
import { historyAppName } from '../../../lib/history/apps';
import { listForFetches, noteFetches } from '../../../lib/history/fetching';
import { songsNotHere } from '../../../lib/history/index';
import { fetchFor, latestFetch, TICKED_FROM, type HeardSong } from '../../../lib/history/missing';
import { useT, type Strings } from '../../../lib/i18n/index';
import { SPACE } from '../../../lib/theme/measures';
import { tell } from '../../../lib/ui/undo';
import { useDownloads } from '../../../lib/youtube/DownloadsProvider';
import { youtubeError } from '../../../lib/youtube/errors';
import { statusLabel, type DownloadJob, type FindRequest, type YouTubeVideo } from '../../../lib/youtube/types';

/**
 * How many of the most listened to are offered at first: no one downloads six
 * thousand songs. Any other number typed, or stepped (2 Dec, Kayra: a hundred,
 * and no three or five hundred to choose between).
 */
const SHOWN = 100;

/**
 * The most that can be asked for at once: as many as the queue of downloads
 * takes (`DownloadQueue.LIMIT`). Past it the queue turns a batch away whole,
 * and a request of six hundred fetched none of them.
 */
const MOST = 500;

/** How a song's download stands, in words, by its latest, as a record's missing track's is said; null before one was asked for. */
function stateOf(job: DownloadJob | undefined, t: Strings): string | null {
  const said = t.library.rest;
  switch (slotState(job)) {
    case 'waiting':
      return said.waiting;
    case 'searching':
      return said.searching;
    case 'notFound':
      return said.noMatch;
    case 'fetching':
    case 'here':
    case 'stopped':
      return statusLabel(job!, t);
    default:
      return null;
  }
}

/**
 * The songs listened to in another app that are not on this phone, brought
 * in with its history, to be found and fetched (2 Dec, Kayra): the most
 * listened to first, a hundred at a time or as many as typed, those heard three
 * times or more ticked to begin with; and, if wanted, a new list for them to
 * go in as they arrive. A song heard on YouTube Music is fetched as its very
 * video; any other is looked for by its name, as a record's missing tracks
 * are. Each one's listens are filed under its file once it is in, wherever
 * the app is by then (`history/fetching.ts`).
 */
export default function MissingSongsScreen() {
  const t = useT();
  const rows = useRows();
  const said = t.backup.missing;
  const { jobs, enqueueAll, enqueueFindAll } = useDownloads();
  const [songs, setSongs] = useState<HeardSong[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [shown, setShown] = useState(SHOWN);
  const [listed, setListed] = useState(true);
  const [name, setName] = useState<string | null>(null);
  const [naming, setNaming] = useState(false);
  const [asking, setAsking] = useState(false);

  const load = useCallback(() => {
    setFailure(null);
    songsNotHere()
      .then(setSongs)
      .catch(() => setFailure(t.common.fileUnreadable));
  }, [t]);
  useFocusEffect(load);
  // Read again as songs arrive: one that has is in the library, and off the list.
  const arrived = jobs.filter((job) => job.status === 'done').length;
  const lastArrived = useRef(arrived);
  useEffect(() => {
    if (arrived === lastArrived.current) return;
    lastArrived.current = arrived;
    load();
  }, [arrived, load]);

  const offered = useMemo(() => (songs ?? []).slice(0, shown), [songs, shown]);
  const keys = useMemo(() => offered.map((song) => song.id), [offered]);
  const choosing = useChoosing(keys);
  // Those heard more than once or twice ticked at first, as the songs are first read; quietly, as no finger ticked them.
  const ticked = useRef(false);
  useEffect(() => {
    if (ticked.current || songs == null) return;
    ticked.current = true;
    choosing.set(
      offered.filter((song) => song.plays >= TICKED_FROM).map((song) => song.id),
      true,
      true
    );
  }, [songs, offered, choosing]);

  // The list's name, as chosen, or after the app the songs were heard in where it was one.
  const picked = offered.filter((song) => choosing.has(song.id));
  const sources = new Set(picked.map((song) => song.source).filter((source) => source != null));
  const listName = name ?? (sources.size === 1 ? said.listFrom(historyAppName([...sources][0]!)) : said.listName);

  const fetch = () => {
    if (picked.length === 0 || asking) return;
    setAsking(true);
    const listId = listed ? listForFetches(listName) : null;
    // Written down first, so that a download landing before the last is asked for still finds what it was for.
    noteFetches(picked, listId);
    const known = picked.filter((song) => song.videoId).map((song) => fetchFor(song) as YouTubeVideo);
    const named = picked.filter((song) => !song.videoId).map((song) => fetchFor(song) as YouTubeVideo & { find: FindRequest });
    // MP3, as the Search tab saves unless it is told otherwise.
    (async () => {
      if (known.length > 0) await enqueueAll(known, 'mp3');
      if (named.length > 0) await enqueueFindAll(named, 'mp3');
    })()
      .then(() => {
        choosing.clear();
        tell(said.asked(picked.length));
      })
      .catch((error: unknown) => tell(youtubeError(error, said.refused, t), { bad: true }))
      .then(() => setAsking(false));
  };

  const header = (
    <View style={styles.header}>
      {(songs?.length ?? 0) > SHOWN ? (
        <View style={rows.card}>
          <View style={rows.row}>
            <View style={rows.line}>
              <Text style={rows.title}>{said.showLabel}</Text>
              <NumberStepper name={said.showLabel} range={{ min: 1, max: Math.min(songs?.length ?? SHOWN, MOST) }} value={shown} onChange={setShown} />
            </View>
            <Text style={rows.muted}>{said.shown(offered.length, songs?.length ?? 0)}</Text>
          </View>
        </View>
      ) : null}
      <View style={rows.card}>
        <SwitchRow title={said.intoList} hint={said.intoListNote} value={listed} onChange={setListed} />
        {listed ? (
          <>
            <Rule />
            <LinkRow title={said.listTitle} value={listName} onPress={() => setNaming(true)} />
          </>
        ) : null}
      </View>
    </View>
  );

  return (
    <CardListPage
      items={songs == null ? null : offered}
      keyOf={(song) => song.id}
      note={said.note}
      header={header}
      empty={said.none}
      error={failure}
      onRetry={load}
      choosing={choosing}
      bar={{
        text: said.chosen(choosing.count),
        actions: [{ label: said.fetch(choosing.count), kind: 'primary', busy: asking, disabled: asking, onPress: fetch }],
      }}
      sheets={
        <TextPrompt
          page
          visible={naming}
          heading={said.listTitle}
          placeholder={said.listName}
          initial={listName}
          onSubmit={(value) => {
            setName(value);
            setNaming(false);
          }}
          onClose={() => setNaming(false)}
        />
      }
      renderItem={(song) => {
        const state = stateOf(latestFetch(jobs, song), t);
        const from = song.source ? historyAppName(song.source) : null;
        return (
          <ListCard
            chosen={choosing.has(song.id)}
            check={{ on: choosing.has(song.id), onPress: () => choosing.toggle(song.id), label: song.title }}>
            <CardRow
              title={song.title}
              subtitle={[song.artist, t.backup.listens(song.plays), from].filter(Boolean).join(' · ')}
              hint={state ?? undefined}
            />
          </ListCard>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: SPACE.l },
});
