import { memo, useMemo, useState, type Ref } from 'react';
import { FlatList, StyleSheet, Text, View, useWindowDimensions, type FlatListProps, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { Artwork } from '../Artwork';
import { Button } from '../Button';
import { PauseIcon, PlayIcon } from '../Icons';
import { Image } from '../Picture';
import { Pressable } from '../Pressable';
import { ProgressBar } from '../ProgressBar';
import type { SeriesShow } from './SeriesRow';
import { seededRandom } from '../../lib/chance';
import { useT } from '../../lib/i18n/index';
import type { EnrichedTrack } from '../../lib/media/enriched';
import { useTrackArtwork } from '../../lib/media/artwork';
import { usePlayingId } from '../../lib/player/current';
import { reading, type Heard } from '../../lib/tapes/shelves';
import { makeStyles } from '../../lib/theme/index';
import { ICON_SMALL, LEADING, lineFor, ROUND, SHELF_COVER, SPACE, TOUCH, TYPE } from '../../lib/theme/measures';

/**
 * The tapes as a bookcase (5 Dec, Kayra: "a physical feel", a shelf of
 * books and a shelf of tapes): the books stood on theirs as spines, each as
 * tall as it is long and as thick as it has parts, bound in its cover, a
 * band at its foot filling as it is heard; those being read stand first and
 * face out, as a shop shows a book, a ribbon out of the top and a button on
 * the cover that carries on from where it was left; the followed shows face
 * out in their cases, the show's picture behind the plastic, a note stuck on
 * saying how many episodes are new and the same button, which plays the one
 * part way through or the newest not heard; the other tapes spine
 * out. The case and the shelves are the theme's (Kayra's choice of two), the
 * things on them are things. A shelf runs on to the next plank when it is
 * full, as a real one does, and what has been heard to the end stands at
 * the end of its shelf.
 *
 * Pressed, a book, a show or a folder opens as its row in the list does and
 * a tape on its own plays; held, a tape on its own has its menu.
 */
export type ShelfItem = {
  kind: 'book' | 'show' | 'tape';
  key: string;
  title: string;
  /** Its parts, in their order: a book's, a show's episodes, a folder's tapes, or the one tape. */
  parts: readonly EnrichedTrack[];
  heard: Heard;
  /** What opens when it is pressed: a show's page or a folder's; null for a tape on its own, which plays. */
  show: SeriesShow | null;
};

export type Shelf = { key: string; title: string; items: readonly ShelfItem[] };

/** A book of an hour or less is this tall, of thirty hours or more the tallest; in between by the hours' logarithm, as a shelf of real ones looks. */
const BOOK_SHORT = SHELF_COVER;
const BOOK_TALL = Math.round(SHELF_COVER * 1.6);
const BOOK_LONGEST_HOURS = 30;
/** A book of one part is this thick, of forty or more the thickest. */
const BOOK_THIN = SPACE.xl + SPACE.s;
const BOOK_THICK = BOOK_THIN + SPACE.xl + SPACE.xs;
const BOOK_MOST_PARTS = 40;
/** A book face out is as tall as it would stand and this much as wide: a square cover, cut a little at its sides. */
const FRONT_SHAPE = 0.78;
/** How far the last book of a shelf with room beside it leans on the one before. */
const LEAN_DEGREES = 7;
/** A show's case, face out: its picture across, the window of its reels and its count under that. */
const CASE_WIDE = Math.round(SHELF_COVER * 0.82);
const CASE_PAD = SPACE.xs + SPACE.xxs;
const REELS = SPACE.l + SPACE.xs;
const CASE_TALL = CASE_WIDE + REELS + lineFor(TYPE.label) + SPACE.xs;
/** A tape's case, spine out; a folder of several is thicker by its parts. */
const SPINE_WIDE = Math.round(SHELF_COVER / 2);
const SPINE_TALL = SHELF_COVER;
/** Above the tallest thing on a shelf: the room a ribbon or a note stands up into. */
const HEADROOM = SPACE.l;
const PLANK = SPACE.s;

/** Lit from the left and shaded on the right, as a rounded spine is. */
const SPINE_SHADE = 'linear-gradient(90deg, rgba(255,255,255,0.18), rgba(255,255,255,0) 18%, rgba(0,0,0,0) 78%, rgba(0,0,0,0.35))';
/** The fold of a book's front at its spine, darker, and the light across the rest of it. */
const FRONT_FOLD = 'linear-gradient(90deg, rgba(0,0,0,0.35), rgba(0,0,0,0) 8%, rgba(255,255,255,0.1) 55%, rgba(255,255,255,0))';
/** Under a spine's title where the cover is bound round it, so that it reads on any picture. */
const TITLE_STRIP = 'rgba(0,0,0,0.45)';
/** The light across a plastic case's front. */
const CASE_SHINE = 'linear-gradient(160deg, rgba(255,255,255,0.32), rgba(255,255,255,0.04) 42%)';
const PLANK_LIGHT = 'linear-gradient(180deg, rgba(255,255,255,0.35), rgba(255,255,255,0) 55%, rgba(0,0,0,0.2))';
const PLANK_SHADOW = 'linear-gradient(180deg, rgba(0,0,0,0.3), rgba(0,0,0,0))';
/** The things on the shelves are things, in their own colours whatever the theme: cloth, gilt, plastic, paper. */
const GILT = 'rgba(255,215,120,0.45)';
const GILT_HEARD = 'rgba(255,215,120,0.95)';
const RIBBON = '#d64541';
const CASE_PLASTIC = '#1b1c24';
const CASE_EDGE = 'rgba(255,255,255,0.3)';
const REEL_WINDOW = '#0c0d16';
const REEL = '#8a7356';
const NOTE_PAPER = '#ffeaa7';
const NOTE_INK = '#3d2c00';
const CLOTH_INK = '#fff3dc';

type Placed = { item: ShelfItem; width: number; height: number; lean: number };
type Line =
  | { kind: 'heading'; key: string; title: string; first: boolean }
  | { kind: 'row'; key: string; items: Placed[]; height: number; gap: number; last: boolean };

/** One colour of cloth or label for [title], the same every time it is drawn. */
function hueOf(title: string): number {
  return Math.round(seededRandom(title)() * 360);
}

function sizeOf(item: ShelfItem): { width: number; height: number } {
  if (item.kind === 'show') return { width: CASE_WIDE, height: CASE_TALL };
  const parts = Math.min(item.parts.length, BOOK_MOST_PARTS);
  if (item.kind === 'tape') return { width: SPINE_WIDE + Math.min(parts - 1, 4) * SPACE.xs, height: SPINE_TALL };
  const hours = item.heard.seconds / 3600;
  const tall = Math.min(1, Math.log2(1 + hours) / Math.log2(1 + BOOK_LONGEST_HOURS));
  const height = Math.round(BOOK_SHORT + (BOOK_TALL - BOOK_SHORT) * tall);
  if (reading(item.heard)) return { width: Math.round(height * FRONT_SHAPE), height };
  return { width: Math.round(BOOK_THIN + ((BOOK_THICK - BOOK_THIN) * (parts - 1)) / (BOOK_MOST_PARTS - 1)), height };
}

/** The shelves laid on planks [wide] across: each run on to the next plank where the one before is full. */
function linesOf(shelves: readonly Shelf[], wide: number): Line[] {
  const lines: Line[] = [];
  shelves.forEach((shelf, at) => {
    if (shelf.items.length === 0) return;
    lines.push({ kind: 'heading', key: `heading:${shelf.key}`, title: shelf.title, first: at === 0 });
    const gap = shelf.items[0]?.kind === 'show' ? SPACE.m : shelf.items[0]?.kind === 'book' ? SPACE.xxs : SPACE.s;
    let row: Placed[] = [];
    let used = 0;
    const close = () => {
      if (row.length === 0) return;
      const height = Math.max(...row.map((one) => one.height));
      lines.push({ kind: 'row', key: `${shelf.key}:${row[0]!.item.key}`, items: row, height, gap, last: false });
      row = [];
      used = 0;
    };
    for (const item of shelf.items) {
      const size = sizeOf(item);
      const needs = (row.length > 0 ? gap : 0) + size.width;
      if (row.length > 0 && used + needs > wide) close();
      row.push({ item, ...size, lean: 0 });
      used += (row.length > 1 ? gap : 0) + size.width;
    }
    // The last book of a shelf with room beside it leans on the one before it, as one does.
    const leaner = row[row.length - 1];
    if (leaner && row.length > 1 && leaner.item.kind === 'book' && !reading(leaner.item.heard)) {
      const lean = Math.ceil(leaner.height * Math.sin((LEAN_DEGREES * Math.PI) / 180));
      if (used + lean <= wide) leaner.lean = lean;
    }
    close();
  });
  const last = lines[lines.length - 1];
  if (last?.kind === 'row') last.last = true;
  return lines;
}

export function TapeShelves({
  shelves,
  onOpen,
  onPlay,
  onHold,
  onCarryOn,
  ref,
  ...list
}: {
  shelves: readonly Shelf[];
  onOpen: (show: SeriesShow) => void;
  /** A book's or a show's button: carries on with the part it was left at, or pauses it where that is playing. */
  onCarryOn: (item: ShelfItem) => void;
  onPlay: (track: EnrichedTrack) => void;
  onHold: (track: EnrichedTrack) => void;
  ref?: Ref<FlatList<Line>>;
} & Omit<FlatListProps<Line>, 'data' | 'renderItem' | 'keyExtractor' | 'onLayout'>) {
  const t = useT();
  const styles = useStyles();
  const window = useWindowDimensions();
  // The width it is laid out in, known once it is; the window's until then, which it mostly is.
  const [width, setWidth] = useState(window.width);
  const wide = width - 2 * (SPACE.s + SPACE.l);
  const lines = useMemo(() => linesOf(shelves, wide), [shelves, wide]);
  const press = (item: ShelfItem) => {
    if (item.show) onOpen(item.show);
    else if (item.parts[0]) onPlay(item.parts[0]);
  };
  const hold = (item: ShelfItem) => {
    if (!item.show && item.parts[0]) onHold(item.parts[0]);
  };
  return (
    <FlatList
      ref={ref}
      {...list}
      data={lines}
      keyExtractor={(line) => line.key}
      onLayout={(event) => {
        const now = Math.round(event.nativeEvent.layout.width);
        if (now > 0 && now !== width) setWidth(now);
      }}
      renderItem={({ item: line }) =>
        line.kind === 'heading' ? (
          <View style={[styles.side, line.first && styles.top]}>
            <Text accessibilityRole="header" style={styles.heading}>
              {t.format.upper(line.title)}
            </Text>
          </View>
        ) : (
          <View style={[styles.side, line.last && styles.bottom]}>
            <View style={[styles.row, { height: line.height + HEADROOM, gap: line.gap }]}>
              {line.items.map((placed) => (
                <Thing key={placed.item.key} placed={placed} onPress={press} onLongPress={hold} onCarryOn={onCarryOn} />
              ))}
            </View>
            <View style={styles.plank} />
            <View style={styles.plankShadow} />
          </View>
        )
      }
    />
  );
}

/** One thing on a shelf, lifted a little off it while pressed. */
const Thing = memo(function Thing({
  placed,
  onPress,
  onLongPress,
  onCarryOn,
}: {
  placed: Placed;
  onPress: (item: ShelfItem) => void;
  onLongPress: (item: ShelfItem) => void;
  onCarryOn: (item: ShelfItem) => void;
}) {
  const t = useT();
  const styles = useStyles();
  const { item } = placed;
  const said =
    item.kind === 'show'
      ? t.library.tapes.seriesLine(item.parts.length, item.heard.fresh)
      : item.kind === 'book'
        ? t.library.tapes.bookLine(item.parts.length, item.heard.fresh)
        : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={said ? `${item.title}, ${said}` : item.title}
      onPress={() => onPress(item)}
      onLongPress={item.show ? undefined : () => onLongPress(item)}
      style={({ pressed }) => [
        placed.lean > 0 && { marginLeft: placed.lean, transform: [{ rotate: `-${LEAN_DEGREES}deg` }], transformOrigin: 'left bottom' },
        pressed && styles.lifted,
      ]}>
      {item.kind === 'book' ? (
        reading(item.heard) ? (
          <FrontOfBook placed={placed} onCarryOn={onCarryOn} />
        ) : (
          <Book placed={placed} />
        )
      ) : item.kind === 'show' ? (
        <ShowCase item={item} onCarryOn={onCarryOn} />
      ) : (
        <TapeSpine placed={placed} />
      )}
    </Pressable>
  );
});

/** A title [long] along the middle of a spine [tall] and [across] thick, read from the foot up as a shelf's are. */
function SpineTitle({ title, long, tall, across, style }: { title: string; long: number; tall: number; across: number; style: StyleProp<TextStyle> }) {
  return (
    <Text
      numberOfLines={across >= SPACE.xl + SPACE.l ? 2 : 1}
      // A title that runs to two lines broken near its middle rather than with one word left on the second (5 Dec, Kayra).
      textBreakStrategy="balanced"
      style={[
        style,
        {
          position: 'absolute',
          width: long,
          height: across,
          left: (across - long) / 2,
          top: (tall - across) / 2,
          transform: [{ rotate: '-90deg' }],
        },
      ]}>
      {title}
    </Text>
  );
}

/** The picture a book is bound in and a tape is labelled with: its first part's cover, which is the whole's. */
function useBookCover(item: ShelfItem): string | null {
  return useTrackArtwork(item.parts[0] ?? null);
}

/** A book spine out, bound in its cover (5 Dec, Kayra): a strip of the picture round it, its title on a darker strip down the middle. */
function Book({ placed }: { placed: Placed }) {
  const styles = useStyles();
  const { item, width, height } = placed;
  const cover = useBookCover(item);
  return (
    <View style={{ width, height }}>
      <View style={[styles.book, { width, height, backgroundColor: `hsl(${hueOf(item.title)}, 40%, 30%)` }]}>
        {cover ? (
          <>
            <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" drawnAt={height} />
            <View style={styles.titleStrip} />
          </>
        ) : null}
        <View style={[StyleSheet.absoluteFill, styles.spineShade]} />
        <View style={[styles.band, { top: SPACE.s }]} />
        <View style={[styles.band, { bottom: SPACE.s }]}>
          <View style={[styles.bandHeard, { width: `${Math.round(item.heard.share * 100)}%` }]} />
        </View>
        <SpineTitle title={item.title} long={height - 2 * SPACE.l} tall={height} across={width} style={styles.bookTitle} />
      </View>
    </View>
  );
}

/** A book being read, face out: its cover, the ribbon out of its top, how far in it is, and the button that carries on. */
function FrontOfBook({ placed, onCarryOn }: { placed: Placed; onCarryOn: (item: ShelfItem) => void }) {
  const styles = useStyles();
  const { item, width, height } = placed;
  const cover = useBookCover(item);
  return (
    <View style={{ width, height }}>
      {/* Out of the top of the book, from behind it. */}
      <Ribbon left={width - SPACE.xl} />
      <View style={[styles.front, { width, height, backgroundColor: `hsl(${hueOf(item.title)}, 40%, 30%)` }]}>
        {cover ? (
          <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" drawnAt={height} />
        ) : (
          <Text numberOfLines={4} textBreakStrategy="balanced" style={styles.frontTitle}>
            {item.title}
          </Text>
        )}
        <View style={[StyleSheet.absoluteFill, styles.frontFold]} />
        <ProgressBar value={item.heard.share} style={styles.frontHeard} />
      </View>
      <CarryOn item={item} onCarryOn={onCarryOn} style={styles.frontButton} />
    </View>
  );
}

/**
 * The button on a book being read and on a show's case: plays the part it
 * was left at (a show's, the one part way through or the newest not heard),
 * and is a pause while any of its parts is playing.
 */
function CarryOn({ item, onCarryOn, style }: { item: ShelfItem; onCarryOn: (item: ShelfItem) => void; style: StyleProp<ViewStyle> }) {
  const t = useT();
  const playingId = usePlayingId();
  const on = playingId != null && item.parts.some((part) => part.id === playingId);
  const verb = on ? t.common.pause : t.search.tapes.podcasts.continue;
  return (
    <View style={style}>
      <Button
        label={verb}
        accessibilityLabel={`${verb}, ${item.title}`}
        kind="go"
        size="small"
        mark={(ink) => (on ? <PauseIcon size={ICON_SMALL} color={ink} /> : <PlayIcon size={ICON_SMALL} color={ink} />)}
        onPress={() => onCarryOn(item)}
      />
    </View>
  );
}

/** A bookmark's ribbon, its end cut in a swallow's tail. */
function Ribbon({ left }: { left: number }) {
  const styles = useStyles();
  return (
    <View style={[styles.ribbon, { left }]}>
      <View style={styles.ribbonTailLeft} />
      <View style={styles.ribbonTailRight} />
    </View>
  );
}

function ShowCase({ item, onCarryOn }: { item: ShelfItem; onCarryOn: (item: ShelfItem) => void }) {
  const t = useT();
  const styles = useStyles();
  // A show without a picture of its own has its first episode's.
  const cover = useTrackArtwork(item.show?.image ? null : (item.parts[0] ?? null));
  return (
    <View style={styles.case}>
      <Artwork uri={item.show?.image ?? cover} size={CASE_WIDE - 2 * CASE_PAD} />
      <View style={styles.reels}>
        <View style={styles.reelBig} />
        <View style={styles.reelSmall} />
      </View>
      <Text numberOfLines={1} style={styles.caseLine}>
        {t.library.tapes.seriesLine(item.parts.length, 0)}
      </Text>
      {item.parts.length > 0 ? <CarryOn item={item} onCarryOn={onCarryOn} style={styles.caseButton} /> : null}
      {item.heard.fresh > 0 ? (
        <View style={styles.note}>
          <Text style={styles.noteText}>{t.library.tapes.shelfFresh(item.heard.fresh)}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** A tape spine out, its label its cover (5 Dec, Kayra), its title on a darker strip over it as a book's is. */
function TapeSpine({ placed }: { placed: Placed }) {
  const styles = useStyles();
  const { item, width, height } = placed;
  const begun = item.heard.begun && !item.heard.finished;
  const cover = useBookCover(item);
  // The label inside the case's edge, all its length but for a little at each end.
  const labelTall = height - 2 * SPACE.s;
  return (
    <View style={[styles.spine, { width, height }]}>
      <View style={[styles.label, { backgroundColor: `hsl(${hueOf(item.title)}, 55%, 42%)` }]}>
        {cover ? (
          <>
            <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" drawnAt={labelTall} />
            <View style={styles.labelStrip} />
          </>
        ) : null}
        <SpineTitle
          title={item.title}
          long={labelTall - 2 * SPACE.xs}
          tall={labelTall}
          across={width - 2 * SPACE.s}
          style={styles.labelTitle}
        />
      </View>
      {begun ? (
        <View style={styles.tapeHeard}>
          <View style={[styles.tapeHeardFill, { width: `${Math.round(item.heard.share * 100)}%` }]} />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    // The case the shelves stand in, the theme's own, drawn line by line down the list.
    side: {
      marginHorizontal: SPACE.s,
      paddingHorizontal: SPACE.xs,
      backgroundColor: c.surface,
      borderLeftWidth: StyleSheet.hairlineWidth,
      borderRightWidth: StyleSheet.hairlineWidth,
      borderColor: c.border,
    },
    top: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopLeftRadius: c.radius.card,
      borderTopRightRadius: c.radius.card,
    },
    bottom: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomLeftRadius: c.radius.card,
      borderBottomRightRadius: c.radius.card,
      paddingBottom: SPACE.s,
    },
    heading: {
      color: c.textFaint,
      fontSize: TYPE.label,
      lineHeight: lineFor(TYPE.label),
      fontWeight: '700',
      letterSpacing: 1.2,
      // Over the middle of its shelf, as a label on a bookcase is (5 Dec, Kayra).
      textAlign: 'center',
      paddingHorizontal: SPACE.m,
      paddingTop: SPACE.l,
    },
    row: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: SPACE.m },
    plank: {
      height: PLANK,
      borderRadius: c.radius.check,
      backgroundColor: c.surfaceRaised,
      experimental_backgroundImage: PLANK_LIGHT,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.borderStrong,
    },
    plankShadow: { height: SPACE.m, marginHorizontal: SPACE.xs, experimental_backgroundImage: PLANK_SHADOW },
    lifted: { transform: [{ translateY: -SPACE.s }] },

    book: {
      position: 'absolute',
      borderTopLeftRadius: c.radius.check,
      borderTopRightRadius: c.radius.check,
      overflow: 'hidden',
    },
    spineShade: { experimental_backgroundImage: SPINE_SHADE },
    titleStrip: { position: 'absolute', left: SPACE.xs, right: SPACE.xs, top: SPACE.l, bottom: SPACE.l, borderRadius: c.radius.check, backgroundColor: TITLE_STRIP },
    front: {
      position: 'absolute',
      borderTopLeftRadius: c.radius.check / 2,
      borderBottomLeftRadius: c.radius.check / 2,
      borderTopRightRadius: c.radius.check,
      borderBottomRightRadius: c.radius.check,
      overflow: 'hidden',
    },
    frontFold: { experimental_backgroundImage: FRONT_FOLD },
    frontTitle: {
      color: CLOTH_INK,
      fontFamily: 'serif',
      fontWeight: '700',
      fontSize: TYPE.heading,
      lineHeight: LEADING.body,
      margin: SPACE.m,
    },
    frontHeard: { position: 'absolute', left: SPACE.s, right: SPACE.s, bottom: SPACE.s },
    frontButton: { position: 'absolute', right: SPACE.s, bottom: SPACE.l + SPACE.xs },
    caseButton: { position: 'absolute', right: CASE_PAD + SPACE.xs, top: CASE_WIDE - TOUCH.small - SPACE.xxs },
    band: { position: 'absolute', left: 0, right: 0, height: SPACE.xxs + 1, backgroundColor: GILT },
    bandHeard: { height: '100%', backgroundColor: GILT_HEARD },
    bookTitle: {
      color: CLOTH_INK,
      fontFamily: 'serif',
      fontWeight: '700',
      fontSize: TYPE.hint,
      lineHeight: lineFor(TYPE.hint),
      textAlign: 'center',
      textAlignVertical: 'center',
    },
    ribbon: { position: 'absolute', top: -SPACE.m, width: SPACE.s, height: SPACE.l + SPACE.xs, backgroundColor: RIBBON },
    // The two points of its tail, standing up off its end.
    ribbonTailLeft: {
      position: 'absolute',
      top: -SPACE.xs,
      left: 0,
      borderBottomWidth: SPACE.xs,
      borderRightWidth: SPACE.xs,
      borderBottomColor: RIBBON,
      borderRightColor: 'transparent',
    },
    ribbonTailRight: {
      position: 'absolute',
      top: -SPACE.xs,
      right: 0,
      borderBottomWidth: SPACE.xs,
      borderLeftWidth: SPACE.xs,
      borderBottomColor: RIBBON,
      borderLeftColor: 'transparent',
    },

    case: {
      width: CASE_WIDE,
      height: CASE_TALL,
      padding: CASE_PAD,
      borderRadius: c.radius.check,
      backgroundColor: CASE_PLASTIC,
      experimental_backgroundImage: CASE_SHINE,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: CASE_EDGE,
    },
    reels: {
      marginTop: SPACE.xs,
      height: REELS - SPACE.xs,
      borderRadius: ROUND,
      backgroundColor: REEL_WINDOW,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: SPACE.xs + SPACE.xxs,
    },
    reelBig: { width: SPACE.m, height: SPACE.m, borderRadius: ROUND, borderWidth: SPACE.xxs, borderColor: REEL },
    reelSmall: { width: SPACE.s, height: SPACE.s, borderRadius: ROUND, borderWidth: SPACE.xxs, borderColor: REEL },
    caseLine: { color: CLOTH_INK, opacity: 0.8, fontSize: TYPE.label, lineHeight: lineFor(TYPE.label), fontWeight: '600', marginTop: SPACE.xxs },
    note: {
      position: 'absolute',
      top: -SPACE.s,
      right: -SPACE.xs,
      paddingHorizontal: SPACE.xs + SPACE.xxs,
      paddingVertical: SPACE.xxs,
      borderRadius: c.radius.check,
      backgroundColor: NOTE_PAPER,
      transform: [{ rotate: '6deg' }],
    },
    noteText: { color: NOTE_INK, fontSize: TYPE.label, lineHeight: lineFor(TYPE.label), fontWeight: '800' },

    spine: {
      borderRadius: c.radius.check,
      backgroundColor: CASE_PLASTIC,
      experimental_backgroundImage: SPINE_SHADE,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: CASE_EDGE,
      padding: SPACE.s,
    },
    label: { flex: 1, borderRadius: c.radius.check, overflow: 'hidden' },
    labelStrip: { position: 'absolute', left: SPACE.xxs, right: SPACE.xxs, top: SPACE.xs, bottom: SPACE.xs, borderRadius: c.radius.check, backgroundColor: TITLE_STRIP },
    labelTitle: {
      color: '#fff',
      fontWeight: '800',
      fontSize: TYPE.label,
      lineHeight: lineFor(TYPE.label),
      textAlign: 'center',
      textAlignVertical: 'center',
    },
    tapeHeard: { position: 'absolute', left: SPACE.s, right: SPACE.s, bottom: SPACE.xxs, height: SPACE.xxs, backgroundColor: c.borderStrong },
    tapeHeardFill: { height: '100%', backgroundColor: c.accent },
  })
);
