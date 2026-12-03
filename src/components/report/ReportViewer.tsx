import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  FlatList,
  Modal,
  PixelRatio,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Button } from '../Button';
import { DownloadIcon, PencilIcon, ShareIcon } from '../Icons';
import { OnAPage } from '../OnAPage';
import { RecapSettings } from './RecapSettings';
import { Pressable } from '../Pressable';
import { usePageRoom } from '../Page';
import { captureRef } from 'react-native-view-shot';

import { ReportCardView, type Covers, type Photos, type Tints } from './ReportCards';
import type { CardGrounds } from './CardGround';
import { listeningStripes, stripeOf } from '../../lib/stats/ground';
import type { CoverReading } from '../../lib/theme/coverAccent';
import { useT } from '../../lib/i18n/index';
import { usePosterFont } from '../../lib/theme/fonts';
import { buildReport, namedNow, RECAP_SIZES, wallOf, wallRows, type RecapSize, type RecapSource } from '../../lib/stats/report';
import { tapesHeardIn, summarize, topArtists, topTracks, type ListeningSummary, type TopEntry } from '../../lib/db/history';
import { previousRange, type Listen } from '../../lib/stats/period';
import { isTape } from '../../lib/tapes/tape';
import { useTapePlaces } from '../../lib/tapes/places';
import { tapeGroupsOf } from '../../lib/tapes/groups';
import { tapesRecapOf } from '../../lib/stats/tapesRecap';
import { seriesByFolder, seriesOf } from '../../lib/podcasts/series';
import { subscriptions } from '../../lib/podcasts/store';
import { topGenres } from '../../lib/db/metadata';
import { artistPhotoFor } from '../../lib/media/artistPhotos';
import { artworkNowFor, coverOfHeard } from '../../lib/media/artwork';
import { songKey } from '../../lib/identity/plan';
import { useLibraryTracks } from '../../lib/library/useLibrary';
import { recapPhotos, recapRank, recapTapes, useRecapCards, useRecapHeadings, useRecapHidden, useRecapLook } from '../../lib/stats/recapSettings';
import { firstHeardByCredit, heardIn } from '../../lib/db/recapQueries';
import { currentCreditReader } from '../../lib/db/credits';
import { albumKey } from '../../lib/media/albums';
import { recapMoreOf, type CreditFirst, type HeardPlay } from '../../lib/stats/recapMore';
import JukeboxAudio from '../../../modules/jukebox-audio';
import type { ReportCard } from '../../lib/stats/report';
import { ICON, PAGE, ROUND, SPACE } from '../../lib/theme/measures';
import { makeStyles } from '../../lib/theme/index';
import { CLIP_SUBVIEWS } from '../../lib/ui/lists';
import { useLandscape } from '../../lib/ui/layout';
import { tell } from '../../lib/ui/undo';
import { useBack } from '../../lib/ui/back';
import { haptic } from '../../lib/ui/haptics';

/**
 * The written-out card: the picture of the size chosen (`RECAP_SIZES`), a
 * story's 1080 by 1920 unless another is.
 *
 * Drawn again off to the side at that size and that copy is what gets
 * captured, rather than the card on the page, which is smaller and may be
 * caught mid-swipe. Drawn in points, as everything is, so as many as make
 * those pixels on this phone.
 */
function posterSize(size: RecapSize): { width: number; height: number; pixels: { width: number; height: number } } {
  const pixels = RECAP_SIZES[size];
  const ratio = PixelRatio.get();
  return { width: pixels.width / ratio, height: pixels.height / ratio, pixels };
}

/** The widest a card is drawn on screen, on a tablet or a phone on its side. */
const WIDEST = 380;

/** How wide the column of buttons beside the cards is, sideways. */
const SIDE_FOOT = 200;

/** The narrowest a card is drawn: anything less has no room for its writing. */
const SMALLEST = 120;

/**
 * A card laid out at [drawnAt], the size of the picture written out, and
 * shrunk or grown to [width]: on the page and over the whole screen alike, so
 * that each is the file to the line (2 Dec, Kayra: the credit broke its lines
 * differently in each). Laid out at the size it is shown, the writing was set
 * again at each size, rounded to its pixels and fitted afresh, and a card made
 * small with the choices open under it came apart.
 */
function Scaled({
  width,
  height,
  shape,
  drawnAt,
  children,
}: {
  width: number;
  height: number;
  shape: number;
  drawnAt: number;
  children: (width: number, height: number) => ReactNode;
}) {
  const scale = width / drawnAt;
  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      <View style={{ width: drawnAt, height: drawnAt * shape, transform: [{ scale }], transformOrigin: 'top left' }}>
        {children(drawnAt, drawnAt * shape)}
      </View>
    </View>
  );
}

/** How many of each chart are read: ten shown at most, and room for some to be hidden from them. */
const CHART_MOST = 30;

/** No photographs, for cards drawn without them. */
const NO_PHOTOS: Photos = new Map();

/** Behind the cards over the whole screen, as a phone's own picture viewer has it. */
const BLACK = '#000000';

/** The dots that say which card is showing. */
const DOT = 6;

/**
 * The cards, on a page of their own in the tab they were opened from (1 Dec,
 * Kayra): laid over that tab's page as a card, they darkened the top of the
 * screen and sat on it out of place. Gone back from like any other page; the
 * bars stay.
 */
export function ReportViewer({
  source,
  stamp,
  visible,
  onClose,
}: {
  /** The period as the statistics read it, for the recap to make its cards from (`RecapSource`). */
  source: RecapSource | null;
  stamp: string;
  visible: boolean;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <OnAPage visible={visible && source != null} title={t.stats.screen.recap} onClose={onClose} bare>
      {source ? <Recap source={source} stamp={stamp} /> : null}
    </OnAPage>
  );
}

/**
 * The cards, and the room they are shown in.
 *
 * Everything held here and not in [ReportViewer]: this is drawn on the page,
 * and the screen that opened it is put to sleep behind it, so what that
 * screen held -- the covers as they came in, the room measured -- reached the
 * page only once it woke, and the cards were drawn late or not at all.
 *
 * Two things with two looks. Everything this file draws for itself — the page
 * behind the card, the dots, the note and the two buttons — is the app, and
 * follows the theme like any other screen. The card is `ReportCardView`,
 * which is the same in every theme and keeps its own colours; the line
 * between them is exactly the edge of that component, on screen and in the
 * copy that is written out.
 */
function Recap({ source, stamp }: { source: RecapSource; stamp: string }) {
  const t = useT();
  const fontReady = usePosterFont();
  const library = useLibraryTracks();
  /*
    The cards are made here, from the period and the recap's own choices, and
    made again as a choice is made (2 Dec, Kayra: ten chosen and five shown,
    hidden songs still there, when they were made by the screen asleep behind).
    The charts are read in the order chosen, more of each than are shown, for
    some to be hidden from them and ten still to be left.
  */
  const rankBy = recapRank.useChoice();
  const headings = useRecapHeadings();
  const hidden = useRecapHidden();
  /*
    The tapes are kept out of every card but their own (2 Dec, Kayra): the
    period is read again here for its music alone, its totals, its hours and
    its charts, and the tapes on their own for the cards of them at the end.
  */
  const tapeParts = useMemo(() => library.filter((track) => isTape(track)), [library]);
  const tapeIds = useMemo(() => tapeParts.map((track) => track.id), [tapeParts]);
  const [charts, setCharts] = useState<{
    tracks: TopEntry[];
    artists: TopEntry[];
    genres: TopEntry[];
    summary: ListeningSummary;
    before: ListeningSummary | null;
    listens: Listen[];
    tapesHeard: Map<string, { plays: number; seconds: number }>;
    /** The period's listens with their tracks, and when each credit was first heard, for the later cards (`recapMore`). */
    heard: HeardPlay[];
    firsts: CreditFirst[];
  } | null>(null);
  useEffect(() => {
    let gone = false;
    const earlier = previousRange(source.period, source.at, source.which);
    void Promise.all([
      topTracks(CHART_MOST, source.range, rankBy, tapeIds),
      topArtists(CHART_MOST, source.range, rankBy, tapeIds),
      topGenres(CHART_MOST, source.range, rankBy, tapeIds),
      summarize(source.range, tapeIds),
      earlier ? summarize(earlier, tapeIds) : Promise.resolve(null),
      tapesHeardIn(source.range),
      // The listens with their tracks, which are the hours' listens as well: read once for both.
      heardIn(source.range, tapeIds),
      // All time has nothing before it to be new against: not read for it.
      source.period === 'all' ? Promise.resolve([]) : firstHeardByCredit(tapeIds),
    ]).then(([tracks, artists, genres, summary, before, tapesHeard, heard, firsts]) => {
      if (gone) return;
      setCharts({
        tracks,
        artists,
        genres: genres.map((row) => ({ key: row.key, label: row.genre, playCount: row.playCount, totalSeconds: row.totalSeconds, sample: row.sample ?? null })),
        summary,
        before,
        listens: heard,
        tapesHeard: new Map(tapesHeard.map((row) => [row.id, { plays: row.plays, seconds: row.seconds }])),
        heard,
        firsts,
      });
    });
    return () => {
      gone = true;
    };
  }, [source.range, source.period, source.at, source.which, rankBy, tapeIds]);
  // Where each part of a tape was left, which says how far through it the tape is.
  const places = useTapePlaces(true);
  const withTapes = recapTapes.useOn();
  const tapes = useMemo(() => {
    if (!charts || !withTapes) return null;
    let series: ReturnType<typeof seriesByFolder>;
    try {
      series = seriesByFolder(subscriptions());
    } catch {
      // No podcasts table yet: no shows followed.
      series = new Map();
    }
    const groups = tapeGroupsOf(tapeParts, (track) => {
      const show = seriesOf(track, series);
      return show ? { feedUrl: show.feedUrl, title: show.title, author: show.author, image: show.image } : null;
    });
    return tapesRecapOf(groups, charts.tapesHeard, (id) => places.get(id) ?? null);
  }, [charts, withTapes, tapeParts, places]);
  // What the songs on the cards were called when last played, for a cover where the file has gone.
  const names = useMemo(() => {
    const known = new Map<string, { title: string; artist: string | null }>();
    // The later cards' songs as well, which need not be on any chart: the newest name each was played under.
    for (const play of charts?.heard ?? []) known.set(play.id, { title: play.title ?? '', artist: play.artist });
    for (const entry of [...source.played, ...(charts?.tracks ?? [])]) known.set(entry.key, { title: entry.label, artist: entry.detail ?? null });
    return known;
  }, [source.played, charts]);
  const styles = useStyles();
  const landscape = useLandscape();
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState<'save' | 'share' | null>(null);
  // The cards over the whole screen, as the picture will be seen posted.
  const [full, setFull] = useState(false);
  // The recap's choices, open under the cards; going back puts them away first.
  const [editing, setEditing] = useState(false);
  const [opened, setOpened] = useState(false);
  if (editing && !opened) setOpened(true);
  useBack(editing, () => setEditing(false));
  const list = useRef<FlatList<ReportCard>>(null);
  const [covers, setCovers] = useState<Covers>(() => new Map());
  // How the cards are drawn, as chosen on the recap's page.
  const look = useRecapLook();
  const cardsOn = useRecapCards();
  const cards = useMemo(() => {
    if (!charts) return [];
    const byId = new Map(library.map((track) => [track.id, track]));
    const albums = new Map<string, string>();
    for (const track of library) {
      if (track.album) albums.set(track.id, `${track.albumArtist ?? track.artist ?? ''}\u0001${track.album}`);
    }
    // One cover to an album, as many as a wall the shape of the cards holds.
    const notTapes = new Set(tapeIds);
    const wall = wallOf(
      source.played.map((entry) => entry.sample ?? entry.key).filter((id) => !notTapes.has(id)),
      (id) => albums.get(id) ?? null,
      3 * wallRows(RECAP_SIZES[look.size].height / RECAP_SIZES[look.size].width)
    );
    const now = (id: string) => {
      const track = byId.get(id);
      return track ? { title: track.title, artist: track.artist ?? null } : null;
    };
    const more = recapMoreOf({
      plays: charts.heard,
      firsts: charts.firsts,
      range: source.range,
      at: source.at,
      period: source.period,
      namesOn: currentCreditReader(),
      // A record as the library keys it, by its album artist where it names one, as the wall's are told apart.
      albumOf: (id) => {
        const track = byId.get(id);
        if (!track?.album) return null;
        const artist = track.albumArtist ?? track.artist ?? null;
        return { key: albumKey(track.album, artist), name: track.album, artist };
      },
      now,
      hidden,
    });
    return buildReport(
      {
        ...source,
        summary: charts.summary,
        before: charts.before,
        listens: charts.listens,
        tracks: namedNow(charts.tracks, now),
        artists: charts.artists,
        genres: charts.genres,
        rankBy,
        look,
        headings,
        hidden,
        wall,
        tapes,
        more,
        cardsOn,
      },
      t
    );
  }, [charts, library, source, rankBy, look, headings, hidden, t, tapes, cardsOn]);
  const [photos, setPhotos] = useState<Photos>(() => new Map());
  const [tints, setTints] = useState<Tints>(() => new Map());
  // And the families of colour on them, for a card drawn on the mesh.
  /*
    The period's listening a stripe at a time, for a card drawn on the
    stripes: a week to a stripe of a year, a day of a week or a month
    (`stripeOf`), up to the moment the period was read.
  */
  const stripes = useMemo(
    () => (charts ? listeningStripes(charts.listens, source.range, stripeOf(source.period), source.at) : []),
    [charts, source.range, source.period, source.at]
  );
  const grounds = useMemo<CardGrounds>(() => ({ stripes }), [stripes]);
  /*
    An artist drawn by a cover rather than a photograph, where that is
    chosen: with no photograph on a card there is no credit owed under it.
  */
  const withPhotos = recapPhotos.useOn();
  const shownPhotos = withPhotos ? photos : NO_PHOTOS;

  /*
    Every cover the cards ask for, found once when the recap opens rather than
    a lookup per row. Reading a picture out of an audio file means opening it,
    and the same track turns up on the wall, in a chart and on the closing card.
  */
  useEffect(() => {
    const wanted = new Set<string>();
    for (const card of cards) {
      if (card.kind === 'opening') card.wall.forEach((id) => wanted.add(id));
      if (card.kind === 'ranking') {
        card.entries.forEach((entry) => entry.sample && wanted.add(entry.sample));
      }
      if (card.kind === 'closing' && card.sample) wanted.add(card.sample);
      if (card.kind === 'tapes') card.lines.forEach((line) => wanted.add(line.sample));
      if (card.kind === 'tape') wanted.add(card.line.sample);
      if (card.kind === 'first' || card.kind === 'obsession') wanted.add(card.song.id);
      if (card.kind === 'newFaces' && card.stuck?.sample) wanted.add(card.stuck.sample);
      if (card.kind === 'album') {
        wanted.add(card.sample);
        card.rest.forEach((album) => wanted.add(album.sample));
      }
      if (card.kind === 'months' && card.song) wanted.add(card.song.id);
      if (card.kind === 'listener') card.pictures.forEach((picture) => picture.sample && wanted.add(picture.sample));
    }

    /*
      What is already known drawn at once, and the rest as each is found. All
      of them used to wait for the slowest, a file or two still to be opened,
      and covers the library had long since drawn came in seconds late (1 Dec,
      Kayra).
    */
    const now = new Map<string, string>();
    const asking: string[] = [];
    for (const id of wanted) {
      const uri = artworkNowFor(id);
      if (uri) now.set(id, uri);
      else asking.push(id);
    }
    setCovers(now);
    /*
      Never a song without a cover (2 Dec, Kayra): one whose file has gone
      takes the cover of the song in the library it is likely to be, or a
      paper sleeve made from its name (`coverOfHeard`).
    */
    const here = new Map(library.map((track) => [track.id, track]));
    const twins = new Map<string, (typeof library)[number] | null>();
    for (const track of library) {
      const key = songKey(track.title, track.artist);
      if (key) twins.set(key, twins.has(key) ? null : track);
    }
    let gone = false;
    for (const id of asking) {
      const song = names.get(id) ?? null;
      const key = song ? songKey(song.title, song.artist) : null;
      void coverOfHeard(id, song, here.get(id), (key && twins.get(key)) || undefined).then((uri) => {
        if (!gone && uri) setCovers((have) => new Map(have).set(id, uri));
      });
    }
    return () => {
      gone = true;
    };
  }, [cards, names, library]);

  /*
    And a photograph of each artist the recap names, where the encyclopaedias
    have one. Only the artists actually drawn — the chart's five and whoever
    the closing card ends on — because the first one costs three requests to a
    service that asks for a second between them.

    One after another rather than all at once: that pause is counted in a
    single clock inside the MusicBrainz client, and firing five lookups
    together would have them all read it before any of them had moved it on.

    Each answer is published as it lands instead of waiting for the set, which
    is what makes the gap invisible — a row shows its album cover until its
    photograph arrives, and never a blank.
  */
  useEffect(() => {
    const named: string[] = [];
    for (const card of cards) {
      if (card.kind === 'ranking' && card.of === 'artists') {
        card.entries.forEach((entry) => named.push(entry.key));
      }
      if (card.kind === 'closing' && card.artist) named.push(card.artist);
      if (card.kind === 'newFaces' && card.stuck) named.push(card.stuck.name);
      if (card.kind === 'listener') card.pictures.forEach((picture) => picture.name && named.push(picture.name));
    }
    const wanted = [...new Set(named)];
    if (wanted.length === 0) return;

    let gone = false;
    void (async () => {
      for (const name of wanted) {
        const photo = await artistPhotoFor(name).catch(() => null);
        if (gone) return;
        if (photo) setPhotos((have) => new Map(have).set(name, photo));
      }
    })();
    return () => {
      gone = true;
    };
  }, [cards]);

  /*
    And the colours those covers are made of, each once its cover is in. Only
    for the ones a card is actually dressed in, which is a handful rather than
    every cover on the wall; asked once each, as the covers come in one by one.
  */
  const tinted = useRef(new Set<string>());
  useEffect(() => {
    /*
      The whole reading where the build has it, the stops alone on a build
      from before it.
    */
    const reading = JukeboxAudio.coverReadingAsync;
    const colours = JukeboxAudio.coverColoursAsync;
    if (!reading && !colours) return;
    const read = (uri: string): Promise<CoverReading | string[] | null> => (reading ? reading(uri) : colours!(uri));
    let gone = false;
    for (const id of new Set(cards.map((card) => card.tint))) {
      const uri = id ? covers.get(id) : undefined;
      if (!id || !uri || tinted.current.has(id)) continue;
      tinted.current.add(id);
      void read(uri)
        .catch(() => null)
        .then((got) => {
          if (gone || !got) return;
          const stops = Array.isArray(got) ? got : got.stops;
          if (stops.length === 3) setTints((have) => new Map(have).set(id, [stops[0], stops[1], stops[2]] as const));
        });
    }
    return () => {
      gone = true;
    };
  }, [cards, covers]);

  /*
    The copy that gets captured, drawn at poster size behind everything and
    never seen. Capturing what is on screen instead would write out whatever
    the card happened to measure on this phone, and a card mid-swipe at that.
  */
  const poster = useRef<View>(null);

  /*
    The room the cards are given: what the page leaves between the dots and
    the buttons, measured, so that a card is as big as the page it is on
    whatever bars are kept over it. Nothing is drawn in it until it has been
    measured, rather than a card of a guessed size that then jumps.
  */
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  // As tall as the room, unless that would make it wider than the page leaves it at its shape: sideways, height decides.
  // The shape of what is written out, so that the card seen is the picture shared.
  const whole = useMemo(() => posterSize(look.size), [look.size]);
  const shape = whole.height / whole.width;
  const cardHeight = area ? Math.max(0, Math.min(area.height, Math.min(area.width - 2 * PAGE.side, WIDEST) * shape)) : 0;
  const cardWidth = cardHeight / shape;
  /*
    And not drawn at all in a room too small for one. Going back from the page,
    and turning the phone, it is laid out for a moment with no height, and a
    card of nought has writing of size nought, which Android does not draw but
    stops the app over.
  */
  const drawn = area != null && cardWidth >= SMALLEST;

  const showing = cards[Math.min(at, cards.length - 1)];

  const settle = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setAt(Math.round(event.nativeEvent.contentOffset.x / event.nativeEvent.layoutMeasurement.width));
  }, []);

  // Back from the whole screen on the card it was left on there.
  const closeFull = useCallback(() => {
    setFull(false);
    list.current?.scrollToIndex({ index: at, animated: false });
  }, [at]);

  const write = useCallback(async (how: 'save' | 'share') => {
    if (busy || !poster.current) return;
    setBusy(how);
    try {
      /*
        PNG rather than JPEG: these are flat colour and large type, which is
        exactly what a photographic codec smears.
      */
      const file = await captureRef(poster, { format: 'png', quality: 1, result: 'tmpfile', ...whole.pixels });
      // Both arrive with the native module, so an older APK under a newer
      // bundle says so rather than failing as though the picture were at fault.
      if (how === 'save') {
        if (!JukeboxAudio.saveImageAsync) throw new Error(t.stats.viewer.cannotSave);
        await JukeboxAudio.saveImageAsync(file);
        // Told at the foot of the screen and gone, as every result of the kind is: the row of buttons keeps its room for the dots.
        tell(t.stats.viewer.saved, { crossed: true });
      } else {
        if (!JukeboxAudio.shareImageAsync) throw new Error(t.stats.viewer.cannotShare);
        await JukeboxAudio.shareImageAsync(file);
      }
    } catch (failure) {
      // Sharing hands the picture to the phone's own sheet, which answers for itself.
      if (how === 'save') tell(failure instanceof Error ? failure.message : t.stats.viewer.failed, { bad: true });
    } finally {
      setBusy(null);
    }
  }, [busy, t, whole]);

  /*
    The dots are a way along the cards as well (2 Dec, Kayra): held and slid
    along, the card under the finger is the one shown, without swiping
    through each of them on the way.
  */
  const scrub = useRef<View>(null);
  const scrubFrom = useRef({ x: 0, width: 1 });
  const scrubTo = (pageX: number) => {
    const { x, width } = scrubFrom.current;
    const to = Math.max(0, Math.min(cards.length - 1, Math.floor(((pageX - x) / width) * cards.length)));
    if (to === at) return;
    haptic('player', 'tick');
    setAt(to);
    list.current?.scrollToIndex({ index: to, animated: false });
  };
  const dots = (
    <View
      ref={scrub}
      style={styles.scrub}
      accessibilityRole="adjustable"
      accessibilityLabel={t.stats.viewer.which(at + 1, cards.length)}
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => {
        const pageX = event.nativeEvent.pageX;
        // Where the dots are on the screen is asked as the finger lands: the page may have moved since it was laid out.
        scrub.current?.measureInWindow((x, _y, width) => {
          scrubFrom.current = { x, width: Math.max(1, width) };
          scrubTo(pageX);
        });
      }}
      onResponderMove={(event) => scrubTo(event.nativeEvent.pageX)}>
      <View style={styles.dots}>
        {cards.map((card, index) => (
          <View key={`${card.kind}-${index}`} style={[styles.dot, index === at && styles.dotOn]} />
        ))}
      </View>
    </View>
  );

  // Nothing to show until the charts are read, which is a moment, and the poster type is in: a card drawn without it is written out without it.
  if (cards.length === 0 || !fontReady) return <RecapPage>{null}</RecapPage>;

  return (
    <RecapPage>
      {/* Sideways the buttons stand beside the cards rather than under them: height is what is short there. */}
      <View style={[styles.body, landscape && styles.bodySideways]}>
        <View
          style={[styles.cards, editing && styles.cardsEditing]}
          onLayout={(event) => {
            const { width: w, height: h } = event.nativeEvent.layout;
            if (area?.width !== w || area?.height !== h) setArea({ width: w, height: h });
          }}>
          {drawn ? (
            <FlatList
              ref={list}
              // Laid out afresh at a new width, the phone turned, on the card it was showing rather than wherever the old offset now falls.
              key={area.width}
              initialScrollIndex={at}
              removeClippedSubviews={CLIP_SUBVIEWS}
              data={cards}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={settle}
              keyExtractor={(card, index) => `${card.kind}-${index}`}
              getItemLayout={(_, index) => ({ length: area.width, offset: area.width * index, index })}
              // The cards are drawn again when what they are drawn with changes, not only when the list of them does.
              extraData={[cardHeight, covers, shownPhotos, tints, look]}
              renderItem={({ item }) => (
                <View style={[styles.page, { width: area.width, height: area.height }]}>
                  <Pressable accessibilityRole="button" accessibilityLabel={t.stats.viewer.whole} onPress={() => setFull(true)}>
                    <Scaled width={cardWidth} height={cardHeight} shape={shape} drawnAt={whole.width}>
                      {(width, height) => (
                        <ReportCardView look={look} card={item} width={width} height={height} stamp={stamp} covers={covers} photos={shownPhotos} tints={tints} grounds={grounds} />
                      )}
                    </Scaled>
                  </Pressable>
                </View>
              )}
            />
          ) : null}
        </View>

        {/* The recap's own choices, in the cards' place while they are open. */}
        {/*
          Kept once opened, out of sight while it is put away, so that it opens
          again where it was left rather than at its top (2 Dec, Kayra).
        */}
        {opened ? (
          <View style={[styles.choices, !editing && styles.away]}>
            <RecapSettings />
          </View>
        ) : null}

        {/*
          Marks rather than words (2 Dec, Kayra), as Play, Shuffle and Queue
          are: what the cards are made of on the left, which card it is in the
          middle, and keeping and sending the one showing on the right.
        */}
        <View style={[styles.footer, landscape && styles.footerSideways]}>
          {landscape ? dots : null}
          <View style={[styles.marks, landscape && styles.marksSideways]}>
            {/* The recap's own choices, opened and put away again, marked while they are open. */}
            <View style={[styles.marksStart, landscape && styles.marksSidewaysEnd]}>
              <Button
                kind={editing ? 'primary' : 'secondary'}
                label={t.stats.viewer.customize}
                mark={(ink) => <PencilIcon size={ICON} color={ink} />}
                onPress={() => setEditing((now) => !now)}
              />
            </View>
            {landscape ? null : dots}
            <View style={[styles.marksEnd, landscape && styles.marksSidewaysEnd]}>
              <Button
                kind="secondary"
                label={t.common.save}
                mark={(ink) => <DownloadIcon size={ICON} color={ink} />}
                busy={busy === 'save'}
                disabled={busy !== null}
                onPress={() => void write('save')}
              />
              <Button
                kind="secondary"
                label={t.stats.viewer.share}
                mark={(ink) => <ShareIcon size={ICON} color={ink} />}
                busy={busy === 'share'}
                disabled={busy !== null}
                onPress={() => void write('share')}
              />
            </View>
          </View>
        </View>
      </View>

      <WholeScreen
        visible={full}
        cards={cards}
        at={at}
        shape={shape}
        onAt={setAt}
        onClose={closeFull}
        draw={(card, width, height) => (
          <Scaled width={width} height={height} shape={shape} drawnAt={whole.width}>
            {(drawnWidth, drawnHeight) => (
              <ReportCardView look={look} card={card} width={drawnWidth} height={drawnHeight} stamp={stamp} covers={covers} photos={shownPhotos} tints={tints} grounds={grounds} whole />
            )}
          </Scaled>
        )}
      />

      {/*
        Off the side of the screen rather than hidden: a view with no size,
        or one the platform has decided not to draw, captures blank.
      */}
      {drawn ? (
        <View style={styles.offstage} pointerEvents="none">
          <View ref={poster} collapsable={false}>
            <ReportCardView look={look}
              card={showing}
              width={whole.width}
              height={whole.height}
              whole
              stamp={stamp}
              covers={covers}
              photos={shownPhotos}
              tints={tints}
              grounds={grounds}
            />
          </View>
        </View>
      ) : null}
    </RecapPage>
  );
}

/**
 * The cards over the whole screen, bars, clock and all, as the picture is seen
 * once it is posted (1 Dec, Kayra): swiped through as on the page, and closed
 * by a touch anywhere on them or by going back, on whichever card it was left.
 * As big as the window holds at the card's shape, so on its side as well.
 */
function WholeScreen({
  visible,
  cards,
  at,
  shape,
  onAt,
  onClose,
  draw,
}: {
  visible: boolean;
  cards: ReportCard[];
  at: number;
  shape: number;
  onAt: (at: number) => void;
  onClose: () => void;
  draw: (card: ReportCard, width: number, height: number) => ReactNode;
}) {
  const t = useT();
  const styles = useStyles();
  const window = useWindowDimensions();
  const height = Math.min(window.height, window.width * shape);
  const width = height / shape;
  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.whole}>
        {visible ? (
          <FlatList
            data={cards}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={at}
            getItemLayout={(_, index) => ({ length: window.width, offset: window.width * index, index })}
            onMomentumScrollEnd={(event) =>
              onAt(Math.round(event.nativeEvent.contentOffset.x / event.nativeEvent.layoutMeasurement.width))
            }
            keyExtractor={(card, index) => `${card.kind}-${index}`}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.common.close}
                onPress={onClose}
                style={[styles.page, { width: window.width, height: window.height }]}>
                {draw(item, width, height)}
              </Pressable>
            )}
          />
        ) : null}
      </View>
    </Modal>
  );
}

/**
 * The page the cards are on: the tab's own room, edge to edge so that they
 * page across all of it, and a page that does not scroll (`still`), so that
 * its buttons sit a margin over the bars and not a scroll's room over them.
 */
function RecapPage({ children }: { children: ReactNode }) {
  const room = usePageRoom({ edge: true, still: true });
  return <View style={{ flex: 1, paddingTop: room.paddingTop, paddingBottom: room.paddingBottom }}>{children}</View>;
}

const useStyles = makeStyles((c) => StyleSheet.create({
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: SPACE.xs, height: DOT, paddingVertical: SPACE.s },
  dot: { width: DOT, height: DOT, borderRadius: ROUND, backgroundColor: c.borderStrong },
  dotOn: { backgroundColor: c.text, width: 3 * DOT },

  body: { flex: 1 },
  bodySideways: { flexDirection: 'row' },
  // Into the page's margin over it and a little toward the buttons, for a larger card (1 Dec, Kayra).
  cards: { flex: 1, marginTop: -PAGE.top, marginBottom: -SPACE.s },
  /*
    Out of the way while the choices are open, which take the whole room
    (2 Dec, Kayra: a card above them took too much of it); the pencil again
    shows the cards as chosen. Kept, not taken down, so it is the same card
    and the same place in them when it comes back.
  */
  cardsEditing: { display: 'none' },
  choices: { flex: 1 },
  away: { display: 'none' },
  // The dots, with room round them to be held and slid along.
  scrub: { paddingVertical: SPACE.m, paddingHorizontal: SPACE.s },
  page: { alignItems: 'center', justifyContent: 'center' },

  footer: { paddingHorizontal: PAGE.side, paddingTop: SPACE.m },
  // Sideways a column at the foot of the room beside the cards, the dots over the marks.
  footerSideways: { justifyContent: 'flex-end', gap: SPACE.m, paddingTop: 0, width: SIDE_FOOT },
  // Customize at one end, Save and Share at the other, and the dots between them.
  marks: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.s },
  marksSideways: { justifyContent: 'center' },
  // The two ends the same width, so the dots are in the middle of the row and not of what is left of it.
  marksStart: { flex: 1, flexDirection: 'row', justifyContent: 'flex-start' },
  marksEnd: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: SPACE.s },
  marksSidewaysEnd: { flex: 0 },

  whole: { flex: 1, backgroundColor: BLACK },

  offstage: { position: 'absolute', left: -10000, top: 0 },
}));
