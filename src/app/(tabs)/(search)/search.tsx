import { BlurArea, GlassScene } from '../../../components/Frosted';
import { TopBar, useTopBar } from '../../../components/TopBar';
import { ControlBar, ControlRow } from '../../../components/ControlBar';
import { Aside } from '../../../components/Aside';
import { Note } from '../../../components/Note';
import { ScreenState } from '../../../components/ScreenState';
import { SectionLabel } from '../../../components/settings/rows';
import { SearchField, type SearchBox } from '../../../components/SearchField';
import { Button, TextButton } from '../../../components/Button';
import { jobState, Searching, VideoRow } from '../../../components/downloads/VideoResults';
import { DownloadIcon, PlayIcon } from '../../../components/Icons';
import { usePageSides, WithNowPlaying } from '../../../components/NowPlayingBar';
import { BarsOver, useUnderBars } from '../../../components/UnderBars';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { DiscoverPanel } from '../../../components/DiscoverPanel';
import { DiscoverSettingsCard } from '../../../components/DiscoverSettings';
import { DiscoverAbout } from '../../../components/discover/DiscoverAbout';
import { DiscoverBar } from '../../../components/discover/DiscoverHeader';
import { QueueLink } from '../../../components/downloads/QueueLink';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { FlatList, Keyboard, StyleSheet, Text, View } from 'react-native';
import { Segmented } from '../../../components/Segmented';
import { useT } from '../../../lib/i18n/index';
import { makeStyles, scene } from '../../../lib/theme/index';
import { LEADING, SPACE, TYPE } from '../../../lib/theme/measures';
import { useColumnsInSight, useTabOpen } from '../../../lib/ui/tabOpen';
import { youtubeError } from '../../../lib/youtube/errors';
import { noteError } from '../../../lib/support/errorLogStore';
import { downloads } from '../../../lib/youtube/native';
import { useDownloads } from '../../../lib/youtube/DownloadsProvider';
import { isActive, isListenJob, jobForVideo, statusLabel, type AudioFormat, type YouTubeVideo, type YouTubeResult } from '../../../lib/youtube/types';
import { ownedVideos } from '../../../lib/youtube/owned';
import { useLibraryTracks } from '../../../lib/library/useLibrary';
import { CLIP_SUBVIEWS, LIST_WINDOW } from '../../../lib/ui/lists';
import { useBackInFront } from '../../../lib/ui/back';
import { haptic } from '../../../lib/ui/haptics';
import { listening, listenTo } from '../../../lib/listen/index';
import { useTopOnReselect } from '../../../lib/ui/tabReselect';

const cache = new Map<string, { at: number; videos: YouTubeResult[] }>();

/** A playlist's entries or a search's results, whichever the tab is on. Only asked for where there is a build to ask. */
const lookUp = (playlist: boolean, text: string, id: string) =>
  playlist ? downloads!.playlistAsync(text, id) : downloads!.searchAsync(text, id);

export default function YouTubeScreen() {
  const { jobs: jobsNow, error, refresh, enqueue, enqueueBatch } = useDownloads();
  /*
    The downloads as they were when the tab was last open, while it is not:
    told of them every second something downloads, the whole tab was drawn
    again behind whichever one was in sight.
  */
  const open = useTabOpen();
  const [jobsSeen, setJobsSeen] = useState(jobsNow);
  if (open && jobsSeen !== jobsNow) setJobsSeen(jobsNow);
  const jobs = open ? jobsNow : jobsSeen;
  const downloadJobs = jobs.filter((job) => !isListenJob(job));
  const listenJobs = jobs.filter((job) => isListenJob(job));
  const listeningTo = useSyncExternalStore(listening.subscribe, listening.get);
  const libraryTracks = useLibraryTracks();
  const sides = usePageSides();
  /*
    The bar along the top, as every tab's own is (`TopBar`): in a theme of
    glass laid over what is below it, which runs on under it, and the bars
    at the foot over the foot of it, both lists keeping clear of the two.
  */
  const bar = useTopBar();
  const under = useUnderBars({ player: true });
  const columns = useColumnsInSight();
  const t = useT();
  const styles = useStyles();
  const said = t.search;
  const params = useLocalSearchParams<{ mode?: string; q?: string; run?: string }>();
  const [mode, setMode] = useState<'discover' | 'videos' | 'playlist'>('discover');
  const [discoverCard, setDiscoverCard] = useState<'about' | 'settings' | null>(null);
  // Which way of downloading was last open, to go back to from Discover.
  const [downloadAs, setDownloadAs] = useState<'videos' | 'playlist'>('videos');
  // Whether the box is being typed in, when videos and playlists stand aside for it.
  const [typing, setTyping] = useState(false);
  useEffect(() => { if (params.mode === 'discover') setMode('discover'); }, [params.mode]);
  const [query, setQuery] = useState('');
  // Its tab pressed again: back to the top of the results, and from there into the box.
  const searchBox = useRef<SearchBox>(null);
  const backUp = useTopOnReselect(() => searchBox.current?.focus());
  const [results, setResults] = useState<YouTubeResult[]>([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [format, setFormat] = useState<AudioFormat>('mp3');
  const [message, setMessage] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const searchId = useRef<string | null>(null);
  const addingRef = useRef(false);
  useFocusEffect(useCallback(() => { void refresh(true); }, [refresh]));
  useEffect(() => () => {
    const id = searchId.current;
    searchId.current = null;
    if (id) void downloads?.cancelSearchAsync(id).catch(() => {});
  }, []);

  const stopSearch = () => {
    const id = searchId.current;
    searchId.current = null;
    setSearching(false);
    if (id) void downloads?.cancelSearchAsync(id).catch(() => {});
  };

  /*
    The results a list was opened from, to go back to. Opening a list is not a
    screen of its own — its songs take the results' place — so without this the
    back key left the tab altogether and the search was gone. Forgotten as soon
    as anything else is searched for, or the kind of search changes.
  */
  const [openedFrom, setOpenedFrom] = useState<{ query: string; results: YouTubeResult[] } | null>(null);

  // [as]: the mode searched in, where it is being set in the same breath and this drawing still has the one before.
  const search = async (override?: string, fromResults = false, as: typeof mode = mode) => {
    const text = (override ?? query).trim();
    if (override) setQuery(override);
    if (!fromResults) setOpenedFrom(null);
    if (!text || !downloads) return;
    stopSearch();
    Keyboard.dismiss();
    setMessage(null);
    setSearched(false);
    setResults([]);
    // By what is searched for and not by the tab: a search asked for from the library may come while Discover is the one open.
    const cacheKey = `${as === 'playlist' ? 'playlist' : 'videos'}:${text}`;
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.at < 5 * 60_000) {
      setResults(cached.videos); setSearched(true); return;
    }
    const id = `search-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    searchId.current = id;
    setSearching(true);
    // Chosen out here: the React Compiler cannot yet read a choice made
    // inside a `try`, and leaves the whole screen alone for one.
    const playlist = as === 'playlist';
    try {
      const videos = await lookUp(playlist, text, id);
      // Superseded or stopped, and whoever did that has already tidied up.
      if (searchId.current !== id) return;
      if (cache.size >= 10) cache.delete(cache.keys().next().value!);
      cache.set(cacheKey, { at: Date.now(), videos });
      setResults(videos);
      setSearched(true);
    } catch (failure) {
      if (searchId.current === id) {
        setMessage(youtubeError(failure, said.failed.search, t));
        noteError('search', failure);
      }
    }
    // After the catch and not in a `finally`, which the React Compiler will
    // not compile a component for having. Nothing above is thrown onwards, so
    // it says the same thing; the one way out early does its own tidying.
    if (searchId.current === id) { searchId.current = null; setSearching(false); }
  };

  // A song another screen could not find a recording of, handed over to be
  // looked for by hand. Written into the box and left there: which of the
  // results is the right one is the part that needed a person. With [run] —
  // the library's search, which found nothing of its own worth stopping at —
  // it is searched for at once as well; [run] is new each time, so the same
  // words asked for twice are searched twice.
  useEffect(() => {
    if (!params.q) return;
    setMode('videos');
    setQuery(params.q);
    if (params.run) void search(params.q, false, 'videos');
  }, [params.q, params.run]);

  /** Back to the results [was], which the open list came from. */
  const backTo = (was: { query: string; results: YouTubeResult[] }) => {
    stopSearch();
    setOpenedFrom(null);
    setQuery(was.query);
    setResults(was.results);
    setSearched(true);
    setMessage(null);
  };

  // The back key does the same, while there is somewhere to go back to and this tab is in front.
  useBackInFront(openedFrom != null, () => {
    if (openedFrom) backTo(openedFrom);
  });

  const listen = async (video: YouTubeVideo) => {
    setMessage(null);
    try {
      await listenTo(video);
      haptic('results', 'confirm');
    } catch (failure) {
      haptic('results', 'reject');
      setMessage(youtubeError(failure, said.failed.queue, t));
    }
  };

  const add = async (video: YouTubeVideo, choice: AudioFormat = format) => {
    if (addingRef.current) return;
    addingRef.current = true;
    setAdding(video.id);
    setMessage(null);
    try {
      await enqueue(video, choice);
      haptic('results', 'confirm');
    }
    catch (failure) {
      haptic('results', 'reject');
      setMessage(youtubeError(failure, said.failed.queue, t));
    }
    addingRef.current = false;
    setAdding(null);
  };

  const addPlaylist = async () => {
    if (addingRef.current) return;
    const selected = results.slice(0, 500).filter((item): item is YouTubeVideo => item.kind !== 'playlist');
    if (!selected.length) return;
    addingRef.current = true;
    setAdding('playlist');
    setMessage(null);
    const name = selected[0].sourcePlaylist?.name ?? said.unnamedPlaylist;
    // What the library has already, from a computer or an older version, is put in the list and not fetched again.
    const here = ownedVideos(selected, libraryTracks);
    const done = here.size > 0 ? `${said.listCreated(name)} ${said.alreadyHave(here.size)}` : said.listCreated(name);
    try {
      await enqueueBatch(selected, format, here);
      haptic('results', 'confirm');
      setMessage(done);
    } catch (failure) {
      haptic('results', 'reject');
      setMessage(youtubeError(failure, said.failed.queuePlaylist, t));
    }
    addingRef.current = false;
    setAdding(null);
  };

  /** Which of the results the library has already, by a file no job of the queue's knows of. */
  const owned = ownedVideos(
    results.filter((item): item is YouTubeVideo => item.kind !== 'playlist'),
    libraryTracks
  );

  if (!downloads) return (
    <View style={styles.unavailable}>
      <ScreenState kind="empty" title={said.unavailable.heading} text={said.unavailable.body} />
    </View>
  );

  return (
    <WithNowPlaying style={styles.screen}>
    <View style={[styles.inside, { paddingLeft: sides.left, paddingRight: sides.right }]}>
      <GlassScene scene={bar.scene}>
      {/*
        Which screen, and for the two that download, the box to look with:
        on the bar along the top, held there while what is under it scrolls,
        every control one height as on every tab (24 Nov, Kayra).
      */}
      <TopBar bar={bar}>
        <ControlRow>
          {/*
            Two screens, one tray, its halves even (1 Dec, Kayra): Discover,
            and Download, which opens on the way of downloading last used.
          */}
          <View style={styles.grow}>
            <Segmented
              role="tab"
              options={[
                { value: 'discover', label: said.modes.discover },
                { value: 'download', label: said.modes.download },
              ]}
              value={mode === 'discover' ? 'discover' : 'download'}
              disabled={adding !== null}
              onChange={(choice) => {
                stopSearch();
                setOpenedFrom(null);
                setMode(choice === 'discover' ? 'discover' : downloadAs);
              }}
            />
          </View>
        </ControlRow>
        {mode === 'discover' ? (
          // When the list was made, the way to a new one, and what it is and its settings, each a card over the list.
          <DiscoverBar onAbout={() => setDiscoverCard('about')} onSettings={() => setDiscoverCard('settings')} />
        ) : (
          <View style={styles.searchRow}>
            {/*
              The library's own box, cross and all, its button beside it only
              while it is typed in, and the box the whole row meanwhile.
            */}
            <View style={styles.grow}>
              <SearchField
                ref={searchBox}
                accessibilityLabel={mode === 'playlist' ? said.inputLabel.playlist : said.inputLabel.videos}
                value={query}
                onChangeText={setQuery}
                onFocus={() => setTyping(true)}
                onBlur={() => setTyping(false)}
                placeholder={mode === 'playlist' ? said.searchShort.playlist : said.searchShort.videos}
                maxLength={500}
                go={{ label: t.common.search, onPress: () => void search(), whileTyping: true }}
              />
            </View>
            {/*
              Videos or playlists, one setting with two positions, beside the
              box and standing aside while it is typed in, as the library's
              views do (1 Dec, Kayra).
            */}
            <Aside away={typing} of={`${said.modes.videos}/${said.modes.playlists}`} room={SPACE.xs}>
              <Segmented
                role="tab"
                layout="fit"
                options={[
                  { value: 'videos', label: said.modes.videos },
                  { value: 'playlist', label: said.modes.playlists },
                ]}
                value={mode}
                disabled={adding !== null}
                onChange={(choice) => {
                  stopSearch();
                  setOpenedFrom(null);
                  setMode(choice);
                  setDownloadAs(choice);
                  setResults([]);
                  setSearched(false);
                  setMessage(null);
                }}
              />
            </Aside>
          </View>
        )}
      </TopBar>
      {/* What scrolls under the row of modes, which blurs it: see `Frosted`. */}
      <BlurArea style={styles.fill}>
      <BarsOver top={bar.top.height}>
      {mode === 'discover' ? <DiscoverPanel /> : <FlatList
              removeClippedSubviews={CLIP_SUBVIEWS}
              windowSize={LIST_WINDOW}
        {...backUp}
        data={results.slice(0, 500)}
        // Remounted when the count changes: a list will not take a new
        // numColumns in place, and turning the phone is when it changes.
        key={columns}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? styles.resultColumns : undefined}
        keyExtractor={(video) => video.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: bar.room, paddingBottom: 32 + under.bottom }]}
        ListHeaderComponent={<>
          {openedFrom ? (
            <TextButton label={`‹ ${said.backToResults}`} size="body" onPress={() => backTo(openedFrom)} style={styles.backLink} />
          ) : null}
          <Text style={styles.intro}>{mode === 'playlist' ? said.intro.playlist : said.intro.videos}</Text>
          {/* In the face of the trays on the bar over it (1 Dec, Kayra), where the plain tray was another look. */}
          <ControlBar style={styles.formats}>
            <Segmented
              options={(['mp3', 'original'] as const).map((choice) => ({ value: choice, label: said.formats[choice] }))}
              value={format}
              onChange={setFormat}
            />
          </ControlBar>
          <Text style={styles.hint}>{said.formatHint[format]}</Text>
          {message || error ? <Note tone="bad" style={styles.bad}>{message ?? youtubeError(error, said.failed.readReopen, t)}</Note> : null}
          {searching ? <Searching onCancel={stopSearch} /> : null}
          {results.length ? <SectionLabel>{said.results(Math.min(results.length, 500))}</SectionLabel> : null}
          {mode === 'playlist' && results.length > 0 && results[0].kind !== 'playlist' ? <>
            <Button kind="secondary" label={adding === 'playlist' ? said.addingPlaylist : said.downloadListed[format]} disabled={adding !== null} onPress={() => void addPlaylist()} style={styles.batch} />
            <Text style={styles.hint}>{said.listedHint}</Text>
          </> : null}
        </>}
        // The queue has a screen of its own; this is the way to it.
        ListFooterComponent={<QueueLink />}
        ListEmptyComponent={!searching ? <ScreenState kind="empty" text={searched ? said.empty.none : mode === 'playlist' ? said.empty.playlist : said.empty.videos} /> : null}
        renderItem={({ item }) => {
          const playlist = item.kind === 'playlist';
          // A song listened to has a job of its own, which says nothing of whether it is in the library.
          const job = playlist ? undefined : jobForVideo(downloadJobs, item.id);
          // The newest: the jobs come newest first, and a Listen asked for again is the one getting ready.
          const heard = playlist ? undefined : listenJobs.find((one) => one.video.id === item.id);
          const readying = heard != null && (isActive(heard) || listeningTo?.jobId === heard.id);
          // In the library already, by a file that came some other way: see `owned.ts`.
          const have = !playlist && !job && owned.has(item.id);
          const locked = have || (job && (isActive(job) || job.status === 'done'));
          if (playlist) {
            return <VideoRow video={item} shared={columns > 1} openDisabled={adding !== null}
              onOpen={() => {
                setOpenedFrom({ query, results });
                void search(item.url, true);
              }} />;
          }
          // How each stands, said after what it is: the marks alone say only what can be done.
          const listening = readying ? (heard && heard.status === 'downloading' ? statusLabel(heard, t) : said.readying) : null;
          const fetching = adding === item.id ? said.adding : have ? said.inLibrary : locked && job ? statusLabel(job, t) : null;
          return <VideoRow video={item} shared={columns > 1} actions={[
            // Heard at once, kept only if kept: see `lib/listen`. Not for one in the library already.
            ...(have ? [] : [{
              icon: PlayIcon,
              accessibilityLabel: listening ? `${said.listenLabel(item.title)} · ${listening}` : said.listenLabel(item.title),
              ...(readying ? { state: 'busy' as const, percent: heard?.status === 'downloading' ? heard.progress : undefined } : {}),
              onPress: () => void listen(item),
            }]),
            {
              icon: DownloadIcon,
              accessibilityLabel: fetching ? `${said.downloadLabel(item.title)} · ${fetching}` : said.downloadLabel(item.title),
              ...(adding === item.id ? { state: 'busy' as const } : have ? { state: 'done' as const } : locked ? jobState(job) : {}),
              disabled: !!locked || adding !== null,
              onPress: () => void add(item),
            },
          ]} />;
        }}
      />}
      </BarsOver>
      </BlurArea>
      </GlassScene>
      <DiscoverAbout visible={discoverCard === 'about'} onClose={() => setDiscoverCard(null)} />
      <DiscoverSettingsCard visible={discoverCard === 'settings'} onClose={() => setDiscoverCard(null)} />
    </View>
    </WithNowPlaying>
  );
}

const useStyles = makeStyles((c) => StyleSheet.create({
  fill: { flex: 1 },
  screen: { flex: 1, ...scene(c) },
  inside: { flex: 1 },
  grow: { flex: 1, minWidth: 0 },
  // No gap: the room between the box and what stands aside is that one's own (`Aside`).
  searchRow: { flexDirection: 'row', alignItems: 'center' },
  resultColumns: { gap: SPACE.s },
  content: { padding: SPACE.l, paddingBottom: 32 },
  intro: { color: c.textMuted, fontSize: TYPE.small, lineHeight: LEADING.small, marginTop: SPACE.m, marginBottom: SPACE.l },
  hint: { color: c.textFaint, fontSize: TYPE.label, lineHeight: 17, marginTop: SPACE.s, marginBottom: SPACE.xs },
  bad: { marginVertical: SPACE.s },
  backLink: { marginBottom: SPACE.s },
  formats: { marginTop: SPACE.m },
  batch: { marginTop: SPACE.xs },
  unavailable: { flex: 1, ...scene(c), padding: SPACE.xl, justifyContent: 'center', gap: SPACE.s },
}));
