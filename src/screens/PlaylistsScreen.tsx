import { usePlayedFor } from '../lib/library/trims';
import { usePageRoom } from '../components/Page';
import { DISABLED, ICON, ICON_SMALL, LEADING, PAGE, ROW_COVER, SPACE, TYPE } from '../lib/theme/measures';
import { useDownloadLibraryRevision } from '../lib/youtube/DownloadsProvider';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { BlurArea, GlassScene } from '../components/Frosted';
import { ZoomStack } from '../components/looks/CoverGrid';
import { asZoom } from '../components/looks/shared';
import { readSetting, SETTINGS, writeSetting } from '../lib/db/index';
import { useBack } from '../lib/ui/back';
import { Pressable } from '../components/Pressable';
import { LabelButton, VALUE_SIGN } from '../components/LabelButton';
import { ControlIcon, ControlRow } from '../components/ControlBar';
import { TopBar, useTopBar } from '../components/TopBar';
import { Segmented } from '../components/Segmented';

import { useUnderBars } from '../components/UnderBars';
import { PlaylistCover } from '../components/PlaylistCover';
import { ListArt, MarkedArt } from '../components/ListArt';
import { MENU_ART } from '../components/MenuSheet';
import { OnComputerCard, type OnComputer } from '../components/sync/OnComputer';
import { ListMenu, type ListAction } from '../components/ListMenu';
import { ConfirmSheet } from '../components/ConfirmSheet';
import { FootBar, useFootBar } from '../components/FootBar';
import { useChoosing } from '../components/CardList';
import { SearchField } from '../components/SearchField';
import { OrderButtons } from '../components/settings/OrderButtons';
import { MediaRow, RowControl } from '../components/MediaRow';
import { OptionSheet } from '../components/OptionSheet';
import { TextPrompt } from '../components/TextPrompt';
import { useListFiles } from '../components/useListFiles';
import { OnAPage } from '../components/OnAPage';
import { useRows } from '../components/settings/rows';
import { AUTO_LISTS, autoListTrackIds, type AutoListId } from '../lib/db/autoLists';
import {
  addToPlaylist,
  copyPlaylist,
  createPlaylist,
  deletePlaylist,
  markListPlayed,
  playlistMembers,
  playlistOf,
  playlists,
  renamePlaylist,
  setListPositions,
  setPinned,
  type Playlist,
} from '../lib/db/playlists';
import { foldForMatch } from '../lib/metadata/text';
import { isTape } from '../lib/tapes/tape';
import { queueNow } from '../lib/player/current';
import { setAside, useSetAside } from '../lib/library/setAside';
import { tell } from '../lib/ui/undo';
import { tagCounts, trackIdsWithTag, type TagCount } from '../lib/db/tags';
import { useT } from '../lib/i18n/index';
import { refreshLibrary } from '../lib/library/index';
import { useLibrary } from '../lib/library/useLibrary';
import { makeStyles, scene, useColours, usePressed } from '../lib/theme/index';
import { favorites, useFavoritesShown } from '../lib/playlists/favorites';
import {
  CalendarIcon,
  ClockIcon,
  DownloadIcon,
  HeartIcon,
  HistoryIcon,
  MoonIcon,
  OnceIcon,
  RefreshIcon,
  RepeatIcon,
  StarIcon,
  SunIcon,
  SunsetIcon,
  TickIcon,
  FlameIcon,
  HourglassIcon,
  SearchIcon,
  UnplayedIcon,
  SelectIcon,
  SkipIcon,
  PlusIcon,
  ShuffleIcon,
  SmartIcon,
  SparkleIcon,
  TagIcon,
  OrderIcon,
  SortIcon,
  type OrderSign,
} from '../components/Icons';
import { readSmartStats, smartListTracks } from '../lib/lists/smartLive';
import { usePlayerActions } from '../lib/player/PlayerProvider';
import { haptic } from '../lib/ui/haptics';
import { nextListOrder, orderLists, type ListOrder } from '../lib/lists/order';
import { listsOrder } from '../lib/lists/orderSetting';
import { useLandscape } from '../lib/ui/layout';
import { useTabOpen } from '../lib/ui/tabOpen';
import type { Track } from '../lib/types';
import type { EnrichedTrack } from '../lib/media/merge';
import { useTopOnReselect } from '../lib/ui/tabReselect';

/** The sign of each order of the lists on its button (2 Dec, Kayra: signs, not words); read out in words. */
const ORDER_SIGNS: Record<ListOrder, OrderSign> = {
  played: 'played',
  name: 'name',
  made: 'new',
  songs: 'count',
  length: 'length',
  manual: 'manual',
};

/** Enough tags to pick from without the sheet becoming the tag screen. */
const TAG_CHOICES = 40;

/** How many covers a square holds, and so how many tracks are asked for. */
const COVER_TRACKS = 4;

/** The sign on each tile of the lists made from listening. */
const AUTO_SIGNS: Record<AutoListId, typeof FlameIcon> = {
  mostPlayed: FlameIcon,
  recentlyPlayed: HistoryIcon,
  recentlyFound: SparkleIcon,
  recentlyAdded: PlusIcon,
  downloaded: DownloadIcon,
  thisHour: ClockIcon,
  morning: SunIcon,
  evening: SunsetIcon,
  night: MoonIcon,
  weekend: CalendarIcon,
  thisYear: StarIcon,
  lastYearThisMonth: RefreshIcon,
  notLately: RepeatIcon,
  forgotten: HourglassIcon,
  neverPlayed: UnplayedIcon,
  neverSkipped: TickIcon,
  heardOnce: OnceIcon,
  lovedRarely: HeartIcon,
  skipped: SkipIcon,
};


/** Whether two readings of the database say the same: plain rows, compared as written. */
function sameAs(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export default function PlaylistsScreen() {
  const router = useRouter();
  const downloadRevision = useDownloadLibraryRevision();
  // The tab bar, which the sheet of tags stands on; the bar of what is playing is part of it now, and is not counted twice.
  const tabBar = useUnderBars({ player: false });
  const landscape = useLandscape();
  const t = useT();
  const styles = useStyles();
  const pressed = usePressed();
  const c = useColours();
  const favoritesOn = useFavoritesShown();

  const [lists, setLists] = useState<Playlist[] | null>(null);
  const [tags, setTags] = useState<TagCount[]>([]);
  const [naming, setNaming] = useState(false);
  const [fromTags, setFromTags] = useState(false);
  const card = useRows();
  /** A list made from the tags sheet since it was opened: a second tap while it closes makes no second list. */
  const made = useRef(false);
  /*
    Back closes the sheet of tags rather than the tab under it: it is the way
    out a screen reader's user reaches for first, and the sheet has no button
    of its own to cancel with.
  */
  /** Which of the two a tag list will be. Following the tag is the one people
      mean more often, and it is also the one that cannot be got back to by
      hand once a copy has been taken. */
  const [live, setLive] = useState(true);
  /** The first few tracks of each list, for the covers. */
  const [covers, setCovers] = useState<Map<number, Track[]>>(new Map());
  /** How many of each list's members the library holds, once it has been read. */
  const [counts, setCounts] = useState<Map<number, number>>(new Map());
  /** How long each list plays for, in seconds, once the library has been read. */
  const [lengths, setLengths] = useState<Map<number, number>>(new Map());
  /** Each list's tracks as the library has them, for its shuffle button. */
  const members = useRef<Map<number, Track[]>>(new Map());
  const [newOpen, setNewOpen] = useState(false);
  // Which lists the bar shows, the lists people made or those made from listening; a name looked for; lists being ticked.
  const [view, setView] = useState<ListsView>('lists');
  const [query, setQuery] = useState('');
  const [selecting, setSelecting] = useState(false);
  // How far each view is pinched out into its wall of covers, kept as the library's are.
  const [zooms, setZooms] = useState<Record<ListsView, number>>(() => ({
    lists: asZoom(readSetting(`${SETTINGS.listZoom}:lists`)),
    heard: asZoom(readSetting(`${SETTINGS.listZoom}:heard`)),
  }));
  const zoomTo = (which: ListsView, level: number) => {
    setZooms((was) => ({ ...was, [which]: level }));
    writeSetting(`${SETTINGS.listZoom}:${which}`, String(level));
  };
  // The bar along the top, laid over the lists in a theme of glass, which it blurs: see `TopBar`.
  const bar = useTopBar();
  // A list's menu, and what it asks for: a name, a yes to deleting, a name for the lists merged or the queue kept.
  const [menuFor, setMenuFor] = useState<Playlist | null>(null);
  // A list's On the computer, its card (`OnComputerCard`).
  const [onComputer, setOnComputer] = useState<OnComputer | null>(null);
  const [renaming, setRenaming] = useState<Playlist | null>(null);
  const [deleting, setDeleting] = useState<Playlist | null>(null);
  const [deletingMany, setDeletingMany] = useState(false);
  const [merging, setMerging] = useState(false);
  const [namingQueue, setNamingQueue] = useState<string[] | null>(null);
  /** The first four of each list made from listening, for its square, worked out with the lists' own. */
  const [autoCovers, setAutoCovers] = useState<Map<AutoListId, Track[]>>(new Map());
  /** Each visit of the tab, for those squares to be worked out again: listening since may have changed them. */
  const [visit, setVisit] = useState(0);
  const order = listsOrder.useChoice();
  const { playQueue, playNext, addToQueue } = usePlayerActions();

  /** Plays [tracks] at once in a new order of their own: the shuffle button beside a list. */
  const shufflePlay = (tracks: readonly Track[], listId?: number) => {
    if (tracks.length === 0) return;
    // Up to the top of the lists next time the tab is opened, as playing it from its own page does.
    if (listId != null) markListPlayed(listId, Date.now());
    const order = [...tracks];
    for (let index = order.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [order[index], order[swap]] = [order[swap]!, order[index]!];
    }
    haptic('player', 'click');
    void playQueue(order, 0);
  };
  const autoTracks = (id: AutoListId) => {
    const byId = new Map((library ?? []).map((entry) => [entry.id, entry]));
    return autoListTrackIds(id, Date.now(), (library ?? []).filter((entry) => !isTape(entry)))
      .map((trackId) => byId.get(trackId))
      .filter((entry): entry is Track => entry != null);
  };
  /** How long a list plays for, as hours and minutes, or nothing before the library is in. */
  const lengthOf = (list: Playlist) => {
    const seconds = lengths.get(list.id);
    if (!seconds) return null;
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return t.common.minutes(Math.max(1, minutes));
    const hours = t.common.hours(Math.floor(minutes / 60));
    return minutes % 60 === 0 ? hours : `${hours} ${t.common.minutes(minutes % 60)}`;
  };

  const load = useCallback(() => {
    // Made here on the first visit after an update, in the language the app speaks now.
    favorites();
    // Kept as they were where nothing has changed: a new list of the same lists is every row and cover drawn again.
    const lists = playlists();
    setLists((before) => (sameAs(before, lists) ? before : lists));
    const tags = tagCounts().slice(0, TAG_CHOICES);
    setTags((before) => (sameAs(before, tags) ? before : tags));
  }, []);

  /*
    The library, as it is held for the whole app (`lib/library`): this screen
    does not read it, only asks on each visit below that it be looked at again.
    Null until there is one to show, and the same list from one render to the
    next for as long as nothing in it has changed.
  */
  const shared = useLibrary();
  const library: Track[] | null = shared.kind === 'library' ? shared.tracks : null;
  // The same tracks with what is known of each beyond the file, which a smart list's rules ask about.
  const enriched: EnrichedTrack[] | null = shared.kind === 'library' ? shared.tracks : null;

  /*
    The covers are worked out after the rows rather than with them. The names
    and counts — which are what the screen is actually for — are in hand
    without the library, and are drawn without waiting for it.
  */
  /*
    And only while the tab is open and this page is in front of it: worked out at every change of the library,
    a download landing among them, with every smart list's rules run over the
    whole of it, for a tab nobody had in front of them. Opened again, it is
    worked out then, once, if anything has changed meanwhile.
  */
  // Nor under a list's page pushed over it, in a tab that is open.
  const focused = useIsFocused();
  const open = useTabOpen() && focused;
  const workedFrom = useRef<{ library: unknown; enriched: unknown; lists: unknown; visit: number; playedFor: unknown } | null>(null);
  const playedFor = usePlayedFor();
  useEffect(() => {
    // No library yet, or none to be had: the rows keep what the lists say of
    // themselves, the squares stay empty and the counts are the stored ones.
    // An empty library is another matter, and is counted like any other.
    if (!library || !open) return;
    const from = workedFrom.current;
    if (from && from.library === library && from.enriched === enriched && from.lists === lists && from.visit === visit && from.playedFor === playedFor) return;
    workedFrom.current = { library, enriched, lists, visit, playedFor };
    const byId = new Map(library.map((entry) => [entry.id, entry]));
    const resolved = new Map<number, Track[]>();
    /*
      Counted against the library as well as drawn from it. A list keeps a
      member whose file is outside the library today, and the row should say
      how many tracks opening it will show, not how many are written down.
    */
    const present = new Map<number, number>();
    const length = new Map<number, number>();
    const whole = new Map<number, Track[]>();
    for (const [id, trackIds] of playlistMembers()) {
      const here = trackIds
        .map((trackId) => byId.get(trackId))
        .filter((entry): entry is Track => entry != null);
      present.set(id, here.length);
      resolved.set(id, here.slice(0, COVER_TRACKS));
      length.set(id, playedFor(here));
      whole.set(id, here);
    }
    /*
      A list that follows a tag keeps no membership to read the first four
      out of, so they are asked of the tag instead. Without this every tag
      list wears the empty square, which reads as a list with nothing in it
      next to a count saying otherwise.
    */
    for (const list of lists ?? []) {
      if (!list.tag) continue;
      const here = trackIdsWithTag(list.tag)
        .map((trackId) => byId.get(trackId))
        .filter((entry): entry is Track => entry != null);
      present.set(list.id, here.length);
      resolved.set(list.id, here.slice(0, COVER_TRACKS));
      length.set(list.id, playedFor(here));
      whole.set(list.id, here);
    }
    /*
      A smart list keeps no membership either, and its songs are worked out
      from its rules here as they are on its own page: what listening has been
      done is read once for all of them.
    */
    const smart = (lists ?? []).filter((list) => list.kind === 'smart');
    const stats = smart.length > 0 ? readSmartStats() : null;
    for (const list of smart) {
      if (!stats) break;
      const here = smartListTracks(enriched ?? [], list.rules, stats);
      present.set(list.id, here.length);
      resolved.set(list.id, here.slice(0, COVER_TRACKS));
      length.set(list.id, playedFor(here));
      whole.set(list.id, here);
    }
    // The lists made from listening: their first four, the songs of the library only, the tapes left out.
    const music = library.filter((entry) => !isTape(entry));
    const now = Date.now();
    setAutoCovers(
      new Map(
        AUTO_LISTS.map((id) => [
          id,
          autoListTrackIds(id, now, music)
            .map((trackId) => byId.get(trackId))
            .filter((entry): entry is Track => entry != null)
            .slice(0, COVER_TRACKS),
        ])
      )
    );
    setCovers(resolved);
    setCounts(present);
    setLengths(length);
    members.current = whole;
  }, [library, enriched, lists, open, playedFor, visit]);

  /** What the row says a list holds: the stored number until the library is in. */
  const held = (list: Playlist) => counts.get(list.id) ?? list.trackCount;

  // Reloaded on focus, so a list edited or emptied on the detail screen is
  // described correctly on the way back.
  useFocusEffect(
    useCallback(() => {
      // After the tab is on the screen, not before it: see the library's.
      const later = setTimeout(() => {
        load();
        setVisit((was) => was + 1);
        // And the library looked at again, for the covers and the counts. It
        // says for itself when it has changed, and usually it has not.
        void refreshLibrary();
      }, 0);
      return () => clearTimeout(later);
    }, [load, downloadRevision])
  );

  const create = useCallback(
    (name: string) => {
      const id = createPlaylist(name, Date.now());
      setNaming(false);
      load();
      router.push({ pathname: '/playlist', params: { id: String(id) } });
    },
    [load, router]
  );

  /**
   * A list made out of a tag, one of the two ways that can mean.
   *
   * `live` keeps the question: the list is read from the tag every time it is
   * opened, so tagging something next week puts it in, and nothing in it can
   * be reordered or taken out — those would each be answers the tag did not
   * give. Otherwise it is a copy, taken once: whatever carries the tag at this
   * moment comes across and from then on the two go their own ways, which is
   * what makes it arrangeable.
   *
   * Both are worth having and neither is the obvious default, which is why the
   * sheet asks rather than picks.
   */
  const createFromTag = useCallback(
    (tag: string, live: boolean) => {
      if (made.current) return;
      made.current = true;
      const now = Date.now();
      const id = live ? createPlaylist(tag, now, tag) : createPlaylist(tag, now);
      if (!live) addToPlaylist(id, trackIdsWithTag(tag), now);
      load();
      // In place of the page of tags, which closes as it goes (`OnAPage`): back from the list is the Lists tab.
      router.replace({ pathname: '/playlist', params: { id: String(id) } });
    },
    [load, router]
  );

  /*
    Playlist files: brought in from other players, and every list written
    out for them. Its sheets are windows of their own, so all this screen
    does is offer the two and read the lists again after an import.
  */
  const files = useListFiles({
    onChanged: load,
    onOpen: (listId) => router.push({ pathname: '/playlist', params: { id: String(listId) } }),
  });
  // Its tab pressed again: back to the top of it.
  const backUp = useTopOnReselect();

  /*
    Favorites first, whenever it was last touched, and not at all where
    Settings has taken it out of the lists: it is the one list there always is.
  */
  const all = lists ?? [];
  const shownLists = [
    ...(favoritesOn ? all.filter((list) => list.kind === 'favorites') : []),
    ...all.filter((list) => list.kind !== 'favorites'),
  ];
  // A name looked for in the box on the bar, the lists that do not have it left out.
  const looked = foldForMatch(query.trim());
  const matches = (name: string) => looked === '' || foldForMatch(name).includes(looked);
  /*
    The lists people made, in one list: those pinned at its head in the order
    they were pinned, whatever the order chosen, Favorites first among them
    from the start; then the rest in the order chosen by the button on the
    bar (`lists/order.ts`). What kind each is, a followed tag or a smart
    list, is said by the mark before its name.
  */
  const pinnedLists = shownLists
    .filter((list) => list.pinnedAt != null)
    .sort((a, b) => a.pinnedAt! - b.pinnedAt! || a.id - b.id);
  const unpinned = orderLists(
    shownLists.filter((list) => list.pinnedAt == null),
    order,
    held,
    (list) => lengths.get(list.id) ?? null
  );
  const rows = [...pinnedLists, ...unpinned].filter((list) => matches(list.name));
  // An order of somebody's own is moved here, one place at a time, while every list is in sight to be moved among.
  const moving = order === 'manual' && looked === '';
  const move = (list: Playlist, by: -1 | 1) => {
    const ids = unpinned.map((each) => each.id);
    const at = ids.indexOf(list.id);
    const to = at + by;
    if (at < 0 || to < 0 || to >= ids.length) return;
    [ids[at], ids[to]] = [ids[to]!, ids[at]!];
    setListPositions(ids);
    load();
  };
  // Whether anybody has made a list at all: what the tab says while nobody has.
  const madeAny = shownLists.some((list) => list.kind !== 'favorites');
  // The lists made from listening that have something in them, as last worked out: an empty one is not offered.
  const heard = AUTO_LISTS.filter((list) => (autoCovers.get(list)?.length ?? 0) > 0 && matches(t.lists.auto[list].name));

  /*
    Lists ticked, to be merged, written out or deleted together: begun from a
    list's menu, a tap then ticking rather than opening, Back letting them go.
  */
  const choosing = useChoosing(rows.map((list) => String(list.id)));
  // Begun by the box on the bar or a list's menu, and ended by it or by Back once nothing is ticked.
  const ticking = selecting && view === 'lists';
  const stopSelecting = () => {
    setSelecting(false);
    choosing.clear();
  };
  useBack(ticking && choosing.count === 0, stopSelecting);
  const foot = useFootBar(ticking);
  const pageRoom = usePageRoom({ root: true, edge: true, foot: foot.height });
  const picked = () => choosing.picked().map(Number);
  const tracksOf = (id: number) => members.current.get(id) ?? [];

  /** Every song of [listIds], each once, in the order the lists are in and their songs are in them. */
  const songsOf = (listIds: readonly number[]) => listIds.flatMap((id) => tracksOf(id).map((track) => track.id));

  const asideRules = useSetAside();
  const aside = (list: Playlist) => asideRules.list.has(String(list.id));

  /** What the row and the menu say a list holds. */
  const detailOf = (list: Playlist) =>
    // Worth saying on the row: the two look alike here and behave differently once opened.
    list.kind === 'smart'
      ? [t.smart.detail(held(list)), lengthOf(list)].filter(Boolean).join(' · ')
      : list.tag
        ? t.lists.screen.followingTag(held(list), list.tag)
        : [t.common.tracks(held(list)), lengthOf(list)].filter(Boolean).join(' · ');

  const openList = (list: Playlist) => router.push({ pathname: '/playlist', params: { id: String(list.id) } });

  /** What the menu of a list was asked to do. */
  const chooseFor = (list: Playlist, action: ListAction) => {
    setMenuFor(null);
    const songs = tracksOf(list.id);
    if (action === 'play') {
      if (songs.length === 0) return;
      markListPlayed(list.id, Date.now());
      haptic('player', 'click');
      void playQueue([...songs], 0);
    } else if (action === 'shuffle') {
      shufflePlay(songs, list.id);
    } else if (action === 'next') {
      // Each put straight after the one playing, the last first, so that they play in the list's order.
      void (async () => {
        for (const track of [...songs].reverse()) await playNext(track);
      })();
      tell(t.library.menu.playNext.label);
    } else if (action === 'queue') {
      void (async () => {
        for (const track of songs) await addToQueue(track);
      })();
      tell(t.library.menu.addToQueue.label);
    } else if (action === 'computer') {
      setOnComputer({ title: list.name, detail: detailOf(list), art: <ListArt list={list} tracks={covers.get(list.id) ?? []} size={MENU_ART} />, tracks: songs });
    } else if (action === 'pin') {
      setPinned(list.id, list.pinnedAt == null, Date.now());
      haptic('results', list.pinnedAt == null ? 'confirm' : 'toggleOff');
      load();
    } else if (action === 'select') {
      setSelecting(true);
      choosing.toggle(String(list.id));
    } else if (action === 'rename') {
      setRenaming(list);
    } else if (action === 'rules') {
      router.push({ pathname: '/smart-list', params: { id: String(list.id) } });
    } else if (action === 'copy') {
      const copy = copyPlaylist(list.id, t.lists.menu.copyName(list.name), Date.now());
      load();
      if (copy != null) router.push({ pathname: '/playlist', params: { id: String(copy) } });
    } else if (action === 'export') {
      files.exportList({ kind: 'list', id: list.id });
    } else if (action === 'setAside' || action === 'bringBack') {
      setAside('list', String(list.id), action === 'setAside');
      haptic('results', action === 'setAside' ? 'confirm' : 'toggleOff');
    } else if (action === 'delete') {
      setDeleting(list);
    }
  };

  /** A list of what is in the queue now, read at the press: the one way of making a list that needs nothing chosen. */
  const fromQueue = () => {
    const queued = queueNow.get().filter((track) => !isTape(track));
    if (queued.length === 0) {
      tell(t.lists.screen.queueEmpty, { bad: true });
      return;
    }
    setNamingQueue(queued.map((track) => track.id));
  };

  if (!lists) return <View style={styles.screen} />;

  /*
    What the list and its walls of covers show, in the view chosen on the bar:
    the lists people made, or those made from listening.
  */
  const entries: Entry[] =
    view === 'lists'
      ? rows.map((list) => ({
          key: String(list.id),
          name: list.name,
          detail: detailOf(list),
          art: (size: number) => <ListArt list={list} tracks={covers.get(list.id) ?? []} size={size} pinned={list.pinnedAt != null} />,
          list,
        }))
      : heard.map((id) => ({
          key: id,
          name: t.lists.auto[id].name,
          detail: t.lists.auto[id].hint,
          art: (size: number) => <AutoArt tracks={autoCovers.get(id) ?? []} sign={AUTO_SIGNS[id]} size={size} />,
          auto: id,
        }));
  const openEntry = (entry: Entry) => {
    if (entry.list) {
      if (ticking) choosing.toggle(entry.key);
      else openList(entry.list);
    } else if (entry.auto) router.push({ pathname: '/playlist', params: { auto: entry.auto } });
  };
  // A list's hold is its menu, or a tick while lists are ticked; one made from listening's shuffles and plays it.
  const holdEntry = (entry: Entry) => {
    if (entry.list) {
      if (ticking) choosing.toggle(entry.key);
      else setMenuFor(entry.list);
    } else if (entry.auto) {
      haptic('holds', 'hold');
      shufflePlay(autoTracks(entry.auto));
    }
  };

  const empty =
    entries.length > 0 ? null : looked !== '' ? (
      <Text style={styles.empty}>{t.lists.screen.noMatch}</Text>
    ) : view === 'heard' ? (
      <Text style={styles.empty}>{t.lists.screen.heardEmpty}</Text>
    ) : madeAny ? null : (
      <Text style={styles.empty}>{t.lists.screen.empty}</Text>
    );
  // Under the bar: see `useTopBar`.
  const listTop = bar.room;
  const room = [pageRoom, { paddingTop: listTop }];

  return (
    <View style={styles.screen}>
      {/* The lists an area the bar over them blurs, in a theme of glass: see `Frosted`. */}
      <GlassScene scene={bar.scene}>
      {/* Not out of focus under a list's menu: only what is under the card is, as under every card (11 Dec, Kayra). */}
      <View style={landscape ? styles.sideways : styles.upright}>
      {/*
        The bar along the top, as the library's and the search's are, on up
        behind the phone's clock (`useLaidOver`): which lists are shown and
        making one; and looking for one by its name, their order, and ticking
        some to do something to together.
      */}
      <TopBar bar={bar}>
        <ControlRow>
          <View style={styles.grow}>
            <Segmented
              role="tab"
              layout="fill"
              // Past what fits, run on sideways at their size, with the signs that there is more, as the library's views do (26 Nov, Kayra).
              scrolls
              options={[
                { value: 'lists' as const, label: t.lists.screen.yours },
                { value: 'heard' as const, label: t.lists.screen.fromListening },
              ]}
              value={view}
              // Felt by the tray itself: a second here was two (28 Nov).
              onChange={(next) => {
                if (selecting) stopSelecting();
                setView(next);
              }}
            />
          </View>
          <LabelButton
            spoken={t.lists.screen.new.heading}
            onPress={() => {
              // A button on the bar, felt as the others there are (28 Nov).
              haptic('choices', 'tick');
              setNewOpen(true);
            }}>
            <PlusIcon size={ICON} color={c.text} />
          </LabelButton>
        </ControlRow>
        <ControlRow>
          <View style={styles.grow}>
            <SearchField
              value={query}
              onChangeText={setQuery}
              placeholder={t.lists.screen.search}
              accessibilityLabel={t.lists.screen.search}
            />
          </View>
          <LabelButton
            mark={(size, ink) => <SortIcon size={size} color={ink} />}
            spoken={t.lists.screen.order.spoken[order]}
            hint={t.lists.screen.order.hint}
            disabled={view !== 'lists'}
            onPress={() => {
              haptic('choices', 'tick');
              listsOrder.set(nextListOrder(order));
            }}>
            <OrderIcon by={ORDER_SIGNS[order]} size={VALUE_SIGN} color={c.text} />
          </LabelButton>
          <ControlIcon
            icon={(size, ink) => <SelectIcon size={size} color={ink} />}
            label={ticking ? t.library.screen.stopSelecting : t.lists.menu.select.label}
            on={ticking}
            disabled={view !== 'lists'}
            onPress={() => {
              haptic('choices', ticking ? 'toggleOff' : 'toggleOn');
              if (ticking) stopSelecting();
              else setSelecting(true);
            }}
          />
        </ControlRow>
      </TopBar>
      <BlurArea style={styles.middle}>
        {/* The list and the walls of covers it pinches out into, as the library's are (`ZoomStack`): not while lists are ticked. */}
        <ZoomStack
          zoom={ticking ? 0 : zooms[view]}
          onZoom={(level) => zoomTo(view, level)}
          enabled={!ticking}
          list={
            <ScrollView
              {...backUp}
              style={styles.fill}
              keyboardShouldPersistTaps="handled"
              // The skeleton of a tab's own page (`usePageRoom`), under the bar and clear of the bar of what is ticked.
              contentContainerStyle={[styles.content, room]}>
              {entries.length === 0 ? null : (
                // The rows straight on the page, to its edges, as the library's are: not in a card of their own (24 Nov, Kayra).
                <View style={landscape ? styles.grid : null}>
                  {entries.map((entry, at) => {
                    const list = entry.list;
                    const place = list ? unpinned.indexOf(list) : -1;
                    return (
                      <MediaRow
                        key={entry.key}
                        style={landscape ? styles.cell : null}
                        onPress={() => openEntry(entry)}
                        onLongPress={() => holdEntry(entry)}
                        holdLabel={list ? t.lists.screen.listMenu : t.lists.screen.holdToShuffle}
                        check={ticking ? choosing.has(entry.key) : undefined}
                        lead={entry.art(ROW_COVER)}
                        titleMark={
                          list?.tag ? (
                            <TagIcon size={ICON_SMALL} color={c.textSecondary} />
                          ) : list?.kind === 'smart' ? (
                            <View accessible accessibilityLabel={t.smart.sign}>
                              <SmartIcon size={ICON_SMALL} color={c.textSecondary} />
                            </View>
                          ) : undefined
                        }
                        title={entry.name}
                        subtitle={entry.detail}
                        // The pin is on the cover, which a screen reader does not see: said with the name.
                        accessibilityLabel={list?.pinnedAt != null ? `${t.lists.screen.pinned}, ${entry.name}, ${entry.detail}` : undefined}
                        trailing={
                          ticking ? undefined : list && moving && place >= 0 ? (
                            <OrderButtons name={list.name} first={place <= 0} last={place >= unpinned.length - 1} onMove={(by) => move(list, by)} />
                          ) : (
                            <RowControl
                              accessibilityLabel={t.lists.screen.shuffleList(entry.name)}
                              onPress={() => shufflePlay(list ? tracksOf(list.id) : autoTracks(entry.auto!), list?.id)}>
                              <ShuffleIcon size={ICON} color={c.textSecondary} />
                            </RowControl>
                          )
                        }
                        menu={list != null && !ticking}
                      />
                    );
                  })}
                </View>
              )}
              {empty}
            </ScrollView>
          }
          items={entries}
          keyOf={(entry) => entry.key}
          titleOf={(entry) => entry.name}
          detailOf={(entry) => entry.detail}
          renderCover={(entry, size) => entry.art(size)}
          empty={empty}
          top={listTop}
          bottom={pageRoom.paddingBottom}
          onPress={(entry) => openEntry(entry)}
          onLongPress={(entry) => holdEntry(entry)}
          holdLabel={view === 'lists' ? t.lists.screen.listMenu : t.lists.screen.holdToShuffle}
        />
      </BlurArea>
      </View>
      </GlassScene>

      {/* What is done to the lists ticked, along the foot: put together, written out, or deleted. */}
      {ticking ? (
        <FootBar
          foot={foot}
          bar={{
            text: t.lists.screen.chosen(choosing.count),
            actions: [
              { label: t.lists.menu.merge, disabled: choosing.count < 2, onPress: () => setMerging(true) },
              ...(files.available ? [{ label: t.lists.files.export, onPress: () => files.exportSome(picked()) }] : []),
              { label: t.common.delete, kind: 'danger' as const, onPress: () => setDeletingMany(true) },
            ],
          }}
        />
      ) : null}

      <OnComputerCard what={onComputer} onClose={() => setOnComputer(null)} />
      <ListMenu
        list={menuFor}
        tracks={menuFor ? (covers.get(menuFor.id) ?? []) : []}
        detail={menuFor ? detailOf(menuFor) : ''}
        aside={menuFor ? aside(menuFor) : false}
        exportable={files.available}
        onChoose={(action) => menuFor && chooseFor(menuFor, action)}
        onClose={() => setMenuFor(null)}
      />

      <TextPrompt
        visible={naming}
        heading={t.lists.naming.heading}
        placeholder={t.lists.naming.placeholder}
        confirmLabel={t.lists.naming.create}
        onSubmit={create}
        onClose={() => setNaming(false)}
      />
      {/* The queue kept as a list, under a name asked for as a new list's is. */}
      <TextPrompt
        visible={namingQueue != null}
        heading={t.lists.naming.heading}
        placeholder={t.lists.naming.placeholder}
        confirmLabel={t.lists.naming.create}
        onSubmit={(name) => {
          const id = playlistOf(name, namingQueue ?? [], Date.now());
          setNamingQueue(null);
          load();
          router.push({ pathname: '/playlist', params: { id: String(id) } });
        }}
        onClose={() => setNamingQueue(null)}
      />
      <TextPrompt
        visible={renaming != null}
        heading={t.lists.list.renameHeading}
        placeholder={t.lists.naming.placeholder}
        initial={renaming?.name ?? ''}
        confirmLabel={t.common.rename}
        onSubmit={(name) => {
          if (renaming) renamePlaylist(renaming.id, name, Date.now());
          setRenaming(null);
          load();
        }}
        onClose={() => setRenaming(null)}
      />
      {/* The lists ticked put together into a new one, each song once; the lists themselves are left as they were. */}
      <TextPrompt
        visible={merging}
        heading={t.lists.menu.mergeHeading}
        placeholder={t.lists.naming.placeholder}
        confirmLabel={t.lists.menu.merge}
        onSubmit={(name) => {
          const ids = picked();
          const id = playlistOf(name, songsOf(ids), Date.now());
          setMerging(false);
          choosing.clear();
          load();
          tell(t.lists.menu.merged(ids.length, name));
          router.push({ pathname: '/playlist', params: { id: String(id) } });
        }}
        onClose={() => setMerging(false)}
      />
      <ConfirmSheet
        visible={deleting != null}
        title={deleting ? t.lists.list.deleteQuestion(deleting.name) : ''}
        body={t.lists.list.deleteHint}
        confirmLabel={t.common.delete}
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) deletePlaylist(deleting.id);
          setDeleting(null);
          load();
        }}
      />
      <ConfirmSheet
        visible={deletingMany}
        title={t.lists.menu.deleteMany(choosing.count)}
        body={t.lists.list.deleteHint}
        confirmLabel={t.common.delete}
        danger
        onCancel={() => setDeletingMany(false)}
        onConfirm={() => {
          const ids = picked().filter((id) => all.find((list) => list.id === id)?.kind !== 'favorites');
          for (const id of ids) deletePlaylist(id);
          setDeletingMany(false);
          choosing.clear();
          load();
          tell(t.lists.menu.deleted(ids.length));
        }}
      />

      {/* Every way a list is made, behind the plus. */}
      <OptionSheet<NewKind>
        visible={newOpen}
        heading={t.lists.screen.new.heading}
        options={[
          { value: 'list', label: t.lists.screen.new.list.label, detail: t.lists.screen.new.list.detail },
          { value: 'smart', label: t.lists.screen.new.smart.label, detail: t.lists.screen.new.smart.detail },
          { value: 'tag', label: t.lists.screen.new.tag.label, detail: t.lists.screen.new.tag.detail },
          { value: 'queue', label: t.lists.screen.new.queue.label, detail: t.lists.screen.new.queue.detail },
          ...(files.available
            ? [{ value: 'import' as const, label: t.lists.screen.new.importFiles.label, detail: t.lists.screen.new.importFiles.detail }]
            : []),
          // And every list written out, the other way of the files, here with bringing them in.
          ...(files.available && all.length > 0 ? [{ value: 'export' as const, label: t.lists.files.exportAll }] : []),
        ]}
        chosen="none"
        onChoose={(what) => {
          setNewOpen(false);
          if (what === 'list') setNaming(true);
          else if (what === 'smart') router.push('/smart-list');
          else if (what === 'tag') {
            made.current = false;
            setFromTags(true);
          } else if (what === 'queue') fromQueue();
          else if (what === 'import') files.importFiles();
          else if (what === 'export') files.exportAll();
        }}
        onClose={() => setNewOpen(false)}
      />

      {/*
        A page of its own in the tab, as Settings asks its questions, and not a
        sheet over the screen: that one stood between the page and the bars,
        the tab bar and the bar of what is playing put out of focus under it.
      */}
      <OnAPage visible={fromTags} title={t.lists.screen.tagSheet.heading} onClose={() => setFromTags(false)}>
        <View style={card.card}>
          <View style={card.row}>
            <Segmented
              options={[
                { value: 'follows', label: t.lists.screen.tagSheet.follows },
                { value: 'copy', label: t.lists.screen.tagSheet.copy },
              ]}
              value={live ? 'follows' : 'copy'}
              onChange={(kind) => setLive(kind === 'follows')}
            />
            <Text style={card.muted}>
              {live ? t.lists.screen.tagSheet.followsHint : t.lists.screen.tagSheet.copyHint}
            </Text>
          </View>
        </View>
        <View style={[card.card, styles.tagCard]}>
          {tags.length === 0 ? (
            <View style={card.row}>
              <Text style={card.muted}>{t.lists.screen.tagSheet.noTags}</Text>
            </View>
          ) : (
            tags.map((entry, index) => (
              <View key={entry.tag}>
                {index > 0 ? <View style={card.rule} /> : null}
                <Pressable
                  accessibilityRole="button"
                  android_ripple={pressed}
                  style={card.row}
                  onPress={() => createFromTag(entry.tag, live)}>
                  <View style={card.line}>
                    <Text style={card.title} numberOfLines={1}>
                      {entry.tag}
                    </Text>
                    <Text style={card.value}>{t.format.number(entry.trackCount)}</Text>
                  </View>
                </Pressable>
              </View>
            ))
          )}
        </View>
      </OnAPage>

      {files.element}
    </View>
  );
}

/** Which lists the bar shows. */
type ListsView = 'lists' | 'heard';

/** One of what the list and its walls show: a list people made, or one made from listening. */
type Entry = {
  key: string;
  name: string;
  detail: string;
  art: (size: number) => ReactNode;
  list?: Playlist;
  auto?: AutoListId;
};

/** The square of a list made from listening: its first four with its sign over them, large and in the middle, as Favorites' heart is. */
function AutoArt({ tracks, sign: Sign, size }: { tracks: Track[]; sign: typeof FlameIcon; size: number }) {
  return <MarkedArt tracks={tracks} size={size} mark={(at, colour) => <Sign size={at} color={colour} />} />;
}

/** The ways of making a list behind the plus. */
type NewKind = 'list' | 'smart' | 'tag' | 'queue' | 'import' | 'export' | 'none';

const useStyles = makeStyles((c) => StyleSheet.create({
  screen: { flex: 1, ...scene(c) },
  upright: { flex: 1 },
  sideways: { flex: 1, flexDirection: 'row' },
  /* Takes what the rail and the player leave, rather than only what it needs. */
  middle: { flex: 1, minWidth: 0 },
  fill: { flex: 1 },
  content: { gap: SPACE.xs },


  // The pinned lists along their shelf, and each of them, a shelf's cover wide.
  grow: { flex: 1, minWidth: 0 },
  off: { opacity: DISABLED },



  // Sideways, two rows to a line where there is room, straight on the page as upright.
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { flexGrow: 1, flexBasis: '45%', minWidth: 240 },


  section: {
    color: c.textFaint,
    fontSize: TYPE.label,
    letterSpacing: 1,
    paddingTop: SPACE.xl,
    paddingBottom: SPACE.m,
  },
  // At the page's margin, the rows going to its edges.
  empty: { color: c.textFaint, fontSize: TYPE.small, lineHeight: LEADING.small, paddingVertical: SPACE.s, paddingHorizontal: PAGE.side },

  // The tags' card, under the card of how the list is to be made: apart, as cards are.
  tagCard: { marginTop: SPACE.xl },
}));
