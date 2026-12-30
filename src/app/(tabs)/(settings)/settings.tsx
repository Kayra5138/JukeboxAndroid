import { WithNowPlaying } from '../../../components/NowPlayingBar';
import { usePageRoom } from '../../../components/Page';
import { TopBar, useTopBar } from '../../../components/TopBar';
import { SearchField } from '../../../components/SearchField';
import { CARD_GAP, SPACE } from '../../../lib/theme/measures';
import { useCallback, useDeferredValue, useRef, useState } from 'react';
import { useFocusEffect, useIsFocused, useRouter, type Href } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { BlurArea, GlassScene } from '../../../components/Frosted';
import { FindIn, Text } from '../../../components/settings/Find';
import { SearchResults } from '../../../components/settings/SearchResults';
import { searchSettings, wayTo, type SettingsHit } from '../../../lib/settings/search';
import { useBack } from '../../../lib/ui/back';
import Constants from 'expo-constants';
import { DownloadsCategory } from '../../../components/downloads/SettingsRows';
import { Half, Halves, LinkRow, Rule, SectionLabel, useRows } from '../../../components/settings/rows';
import { UpdateRow } from '../../../components/support/UpdateRows';
import { LANGUAGES, useLanguage, useT } from '../../../lib/i18n/index';
import { pendingPairCount } from '../../../lib/identity/index';
import { useLandscape } from '../../../lib/ui/layout';
import { makeStyles, scene, useThemeChoice } from '../../../lib/theme/index';
import { themeOf } from '../../../lib/theme/registry';
import { useLibraryViews } from '../../../lib/ui/libraryViews';
import { useHaptics } from '../../../lib/ui/haptics';
import { syncNative } from '../../../lib/sync/native';
import { useTopOnReselect } from '../../../lib/ui/tabReselect';

/**
 * Settings, as a menu of what there is to set.
 *
 * It was every setting on one page, and the longest screen in the app: what
 * was wanted was found by scrolling past everything that was not. Then it
 * was ten categories in a column, some of them holding what nobody would
 * look for there. Now it is the language alone and then sixteen categories
 * under four headings, Look, Listening, Library and Other, each where
 * somebody would expect it (28 Nov, Kayra); a setting looked for in two
 * places is set in one, and the other has a way to it (`LinkRow`
 * `elsewhere`). Word of a newer version comes first while there is one.
 */
export default function SettingsScreen() {
  const t = useT();
  const styles = useStyles();
  const rows = useRows();
  /*
    Not read on focus, because they are not this screen's to keep: each is
    held where everything that depends on it is watching, and changing one
    redraws the app — this screen with it — on the spot.
  */
  const language = useLanguage();
  /** What is chosen, to be named on the row that opens how the app looks. */
  const themeChoice = useThemeChoice();
  const themeNameKey = themeChoice === 'system' ? 'system' : themeOf(themeChoice).nameKey;
  /**
   * How many pairs of files are waiting to be called one song or two.
   *
   * The row that asks is on the library's page and is only there when there
   * is something to ask, so nobody would go looking for it: the count is
   * said here, on the way to it.
   */
  const [pairs, setPairs] = useState(0);
  useFocusEffect(useCallback(() => {
    try {
      setPairs(pendingPairCount());
    } catch {
      setPairs(0);
    }
  }, []));
  const landscape = useLandscape();
  // The skeleton every page has, for the page a tab opens on: see `usePageRoom`.
  const room = usePageRoom({ root: true });
  // The bar along the top, with the search of Settings on it: see `TopBar`.
  const bar = useTopBar();
  const version = Constants.expoConfig?.version;
  const said = t.settings.categories;
  const views = useLibraryViews();
  const haptics = useHaptics();

  /*
    First and alone, because the language is the one setting somebody may
    have to find without being able to read the rest: its name is said in
    the language it is set to, in itself. Its page has the writing of
    songs' names and the lyrics' language with it (28 Nov, Kayra).
  */
  const speaking = (
    <View style={rows.card}>
      <LinkRow
        title={t.settings.language.title}
        value={LANGUAGES.find((entry) => entry.id === language)?.name ?? language}
        href="/settings-language"
      />
    </View>
  );
  /*
    Under the language and by itself, as Kayra put it (9 Dec): this phone and
    Jukebox on a computer kept in step. Beside it the computer it is paired
    with, or that it is not.
  */
  const pairedWith = syncNative?.syncPaired() ?? [];
  const syncing = syncNative ? (
    <View style={[rows.card, styles.apart]}>
      <LinkRow title={t.sync.title} value={pairedWith[0]?.name ?? t.sync.notPaired} href="/settings-sync" />
    </View>
  ) : null;
  /*
    The categories under four headings, each a card with a row apiece, by
    what somebody would expect to find where rather than by how the app is
    built (28 Nov, Kayra). Beside a name is how things stand there, where
    that is worth saying; the pages say the rest.
  */
  const look = (grow = false) => (
    <View style={grow ? styles.grow : undefined}>
      <SectionLabel>{t.settings.groups.look}</SectionLabel>
      <View style={[rows.card, grow && styles.grow]}>
        <LinkRow title={t.settings.theme.title} value={t.themes[themeNameKey]} href="/settings-look" />
        <Rule />
        <LinkRow title={t.settings.sections.layout} href="/settings-layout" />
        <Rule />
        <LinkRow title={t.settings.sections.rows} href="/settings-rows" />
        <Rule />
        <LinkRow title={t.settings.sections.motion} value={t.settings.haptics.modes[haptics.mode]} href="/settings-haptics" />
      </View>
    </View>
  );
  const listening = (grow = false) => (
    <View style={grow ? styles.grow : undefined}>
      {/* Sideways it heads the second column, level with the language at the top of the first. */}
      <SectionLabel after={!landscape}>{t.settings.groups.listening}</SectionLabel>
      <View style={[rows.card, grow && styles.grow]}>
        <LinkRow title={t.settings.sections.sound} href="/settings-sound" />
        <Rule />
        <LinkRow title={t.settings.sections.player} href="/settings-player" />
        <Rule />
        <LinkRow title={t.settings.sections.miniPlayer} href="/settings-miniplayer" />
        <Rule />
        <LinkRow title={t.settings.sections.queue} href="/settings-queue" />
        {/* Only while the library offers tapes: there is nothing for it to set otherwise. */}
        {views.includes('tapes') ? (
          <>
            <Rule />
            <LinkRow title={t.settings.sections.tapes} href="/settings-tapes" />
          </>
        ) : null}
      </View>
    </View>
  );
  const library = (grow = false) => (
    <View style={grow ? styles.grow : undefined}>
      <SectionLabel>{t.settings.sections.library}</SectionLabel>
      <View style={[rows.card, grow && styles.grow]}>
        <LinkRow
          title={t.settings.sections.library}
          value={pairs > 0 ? said.waiting(pairs) : undefined}
          href="/settings-library"
        />
        <Rule />
        <LinkRow title={t.settings.sections.lists} href="/settings-lists" />
        <Rule />
        <LinkRow title={t.settings.sections.storage} href="/settings-storage" />
      </View>
    </View>
  );
  const other = (grow = false) => (
    <View style={grow ? styles.grow : undefined}>
      <SectionLabel>{t.settings.groups.other}</SectionLabel>
      <View style={[rows.card, grow && styles.grow]}>
        {/*
          A component of its own, because it says how the queue stands and so
          is drawn again as often as the queue is read — which this screen
          should not be.
        */}
        <DownloadsCategory />
        <Rule />
        <LinkRow title={t.settings.sections.data} href="/settings-data" />
        <Rule />
        <LinkRow title={t.settings.sections.about} value={version} href="/settings-about" />
      </View>
    </View>
  );

  /*
    Any setting by a word it is shown with, however far in it is
    (`lib/settings/search.ts`): what is found stands in place of the
    categories while anything is typed, as the library's search does with
    its lists, and opens the page it is on with the word marked there
    (`FindIn`), by way of the pages it is in.
  */
  const [query, setQuery] = useState('');
  // Looked a moment behind the field: a letter typed is never held up by it.
  const looked = useDeferredValue(query);
  const searching = looked.trim().length > 0;
  const hits = searching ? searchSettings(t, looked) : [];
  const router = useRouter();
  const open = (hit: SettingsHit) => {
    if (hit.page === 'settings') {
      // On this page: the categories back, and the one found marked among them.
      setQuery('');
      router.setParams({ find: hit.text });
      return;
    }
    const way = wayTo(hit.page);
    way.forEach((page, index) => {
      const last = index === way.length - 1;
      router.push((last && !hit.isPage ? { pathname: `/${page}`, params: { find: hit.text } } : `/${page}`) as Href);
    });
  };
  // Back, and the tab pressed again, take the search away before anything else, as in the library.
  const focused = useIsFocused();
  useBack(query.length > 0 && focused, () => setQuery(''));

  // Its tab pressed again: back to the top of it, and then the search away.
  const backUp = useTopOnReselect(() => setQuery(''));
  // And for a row looked for from the search to be scrolled to: see `FindIn`.
  const findScroller = useRef<ScrollView | null>(null);

  return <View style={styles.screen}>
    <WithNowPlaying>
    <FindIn scroller={findScroller}>
    {/* The page an area the bar over it blurs, in a theme of glass: see `TopBar`. */}
    <GlassScene scene={bar.scene}>
    {/*
      Settings searched, from the bar along the top, held there while the page
      scrolls under it as the lists' and the stats' are (24 Nov, Kayra): the
      page's own name no longer over it. See `open` above.
    */}
    <TopBar bar={bar}>
      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder={t.settings.search.open}
        accessibilityLabel={t.settings.search.title}
      />
    </TopBar>
    <BlurArea style={styles.fill}>
    <ScrollView
      {...backUp}
      // A result tapped with the keyboard up opens at the first touch, rather than only putting the keyboard away.
      keyboardShouldPersistTaps="handled"
      ref={(view) => {
        findScroller.current = view;
        backUp.ref(view);
      }}
      contentContainerStyle={[room, { paddingTop: bar.room }]}>
      {/* Word of a newer version, at the top while there is one. */}
      <UpdateRow />
      {searching ? (
        <View style={styles.groups}>
          <SearchResults hits={hits} query={looked.trim()} onOpen={open} />
        </View>
      ) : null}
      {/*
        Upright, one column: the language, then the four headings. Sideways
        the frame is a third as tall, so there are two columns of as many
        rows each, the language, Look and Library in the first and Listening
        and Other in the second, and the last card of each runs down to the
        same line as the other's (28 Nov, Kayra: two of one length).
      */}
      {searching ? null : landscape ? (
        // Each column exactly half, measured, and as long as the other: see `Halves`.
        <Halves wide stretch gap={SPACE.xl}>
          <Half>
            {speaking}
            {syncing}
            {look()}
            {library(true)}
          </Half>
          <Half>
            {listening()}
            {other(true)}
          </Half>
        </Halves>
      ) : (
        <View style={styles.groups}>
          {speaking}
          {syncing}
          {look()}
          {listening()}
          {library()}
          {other()}
        </View>
      )}
    </ScrollView>
    </BlurArea>
    </GlassScene>
    </FindIn>
    </WithNowPlaying>
  </View>;
}

const useStyles = makeStyles((c) => StyleSheet.create({
  screen: { flex: 1, ...scene(c) },
  fill: { flex: 1 },

  // Straight under the bar, where the lists' and the stats' begin; the card of a newer version keeps its own distance.
  groups: {},
  // A card under another with no heading between them: the gap a heading would have left.
  apart: { marginTop: CARD_GAP },
  // The last group of a column, and its card, run down to the foot of the longer column.
  grow: { flexGrow: 1 },
}));
