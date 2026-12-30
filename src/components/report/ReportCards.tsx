import { createContext, use, useRef, useState } from 'react';
import { FittedText } from '../FittedText';
import { Image } from '../Picture';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { useT } from '../../lib/i18n/index';
import { formatDuration, formatHour } from '../../lib/stats/period';
import { creditsOn, photoFor, pictureFor } from '../../lib/stats/photos';
import type { Covers, Photos } from '../../lib/stats/photos';
import type { RankedEntry, ReportCard } from '../../lib/stats/report';
import type { TapeLine } from '../../lib/stats/tapesRecap';
import { CARD_PALETTES, CARD_SOFT_ALPHA, legibleStops, LISTENER_PALETTES } from '../../lib/stats/cardPalette';
import { minutesIn, PLAIN_LOOK, RANKED, STORY_SHAPE, wallRows, type RecapLook } from '../../lib/stats/report';
import { ThemeScope } from '../../lib/theme/index';
import { contrast, fromLch, mix, toLch, withAlpha } from '../../lib/theme/colour';
import { POSTER_FONT } from '../../lib/theme/fonts';
import { hasOwnGround } from '../../lib/stats/ground';
import { CardGround, NO_GROUNDS, type CardGrounds } from './CardGround';
import { requireNativeViewManager } from 'expo-modules-core';
import { Album, FirstSong, Listener, MonthByMonth, NewFaces, Obsession } from './MoreCards';
import type { TextLayoutEvent, ViewProps } from 'react-native';

/** The golden spiral, drawn by the phone as one line: see `SpiralView.kt`. */
const NativeSpiral = requireNativeViewManager<ViewProps & { turns: number; inset: number; line: number; gold: string; glow: string; light: string }>('JukeboxAudio', 'SpiralView');

export type { Covers, Photos };

/** A palette per card, and the rule its writing is held to: see `cardPalette`. */
const PALETTES: Record<string, readonly [string, string, string]> = CARD_PALETTES;

export type Tints = ReadonlyMap<string, readonly [string, string, string]>;

/**
 * The colours a card is drawn in.
 *
 * Taken from the cover it is about where one could be read, so a card wears
 * the record it is describing. The fixed palettes stay as the answer for a
 * cover with no picture or none worth reading — and they are still what keeps
 * two cover-less cards from looking alike.
 */
/** A card's three colours, darkest first, each one white writing reads on. */
export type Stops = readonly [string, string, string];

function paletteFor(card: ReportCard, tints: Tints, look: RecapLook): Stops {
  // The theme's, or the card's own, where one of those is chosen over the cover's (`RecapLook.colours`).
  if (typeof look.colours !== 'string') return look.colours;
  // A kind of listener in its own colours, which its picture is drawn for (3 Dec, Kayra).
  if (card.kind === 'listener') return legibleStops(LISTENER_PALETTES[card.type] ?? PALETTES.listener);
  const fromCover = look.colours === 'cover' && card.tint ? tints.get(card.tint) : undefined;
  // A cover can be as light as it likes; the writing on its card cannot.
  if (fromCover) return legibleStops(fromCover);
  if (card.kind === 'ranking') return PALETTES[card.of];
  return PALETTES[card.kind];
}

/**
 * One card of the report, drawn at whatever size it is given.
 *
 * Sized by the caller rather than by itself: the same card is both the thing
 * on screen and the thing written to a file, and those are not the same number
 * of points.
 *
 * Its colours are its own, written out at the foot of this file, and are the
 * same in every theme: a card is a designed thing that ends up as a picture in
 * somebody's gallery, and it should not come out pale because the app was. The
 * scope around it says so to anything inside that might ask. Its words do
 * follow the language, since they are read by whoever it is shared with.
 */
export function ReportCardView({
  card,
  width,
  height,
  stamp,
  covers,
  photos,
  tints,
  whole = false,
  look = PLAIN_LOOK,
  grounds = NO_GROUNDS,
}: {
  card: ReportCard;
  width: number;
  height: number;
  /** The period, said once in the corner, the way a recap signs its cards. */
  stamp: string;
  /** Cover for a track id, for the rows and walls that borrow one. */
  covers: Covers;
  /** Photograph for an artist, where one has been found for them. */
  photos: Photos;
  /** Colours read out of those covers, for the card to be drawn in. */
  tints: Tints;
  /** The card as it is written out, a whole screen: square at its corners. */
  whole?: boolean;
  /** As chosen on the recap's page: how time is written, whether plays are said, how many rows (`recapSettings.ts`). */
  look?: RecapLook;
  /** What the mesh and the stripes are drawn from, as the recap has read them (`CardGrounds`). */
  grounds?: CardGrounds;
}) {
  // Everything scales off the card's width so a card written out at twice the
  // size is the same design rather than the same design with bigger margins.
  const t = useT();
  /*
    The card's measures, from its width on a story's shape; on a shorter one
    from its height instead, everything smaller with room at the sides, so
    that what fills a story fits a post or a square.
  */
  const unit = Math.min(width / 360, height / (360 * STORY_SHAPE));
  const pad = PAD * unit;
  // Every word of the signature at the foot alike: the name's size, spacing and weight.
  const signed = { fontSize: SIGNED * unit, letterSpacing: 2.7 * unit };
  // A soft dark round the writing laid over pictures and grounds, which can be as light as anything: kept when the card is written out.
  const lifted = { textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 * unit, textShadowOffset: { width: 0, height: 0 } };
  // Only a story has a name over its top and a box over its foot to keep clear of.
  const story = look.size === 'story';
  const credits = creditsOn(card, photos, t);
  // The room under the name and the period: a story's foot, or on a shorter card a margin and room for any credit.
  const foot = story ? Math.max(pad, NAME_AT * height) : pad + (credits ? CREDIT_ROOM * unit : 0);

  /*
    The photographs come from Wikimedia Commons under licences that ask to be
    acknowledged, and this card is about to become a file in somebody's gallery
    and then a post. So the acknowledgement is drawn onto the picture itself
    rather than left to whatever the app could say around it, which does not
    survive being shared. Empty on every card that shows only album covers.
  */
  const stops = paletteFor(card, tints, look);
  // Clear of what a story lays over its top (`HEAD_AT`).
  const top = story ? Math.max(pad, HEAD_AT * height) : pad * 1.4;
  /*
    A chart's leader as the poster (2 Dec, Kayra, "B"): its picture across the
    top of the card, half its height or a little over a third for a chart of
    ten, the card's darkest colour coming up into it from below, and the
    colours running straight down under it so that what it fades into is the
    colour it meets.
  */
  const leader = card.kind === 'ranking' && card.of === 'tracks' && card.entries[0] ? pictureFor(card.entries[0].sample, covers, photoFor(card.of, card.entries[0].key, photos)) : undefined;
  const artHeight = leader ? Math.min(width, height * (look.rows > RANKED ? LEADER_ART_TEN : LEADER_ART)) : 0;
  /*
    The figures and the last card as posters (2 Dec, Kayra, "A"): a field of
    one bright colour over the top of the card and the card's darkest under
    it, a second ink rather than everything in white.
  */
  const fielded = card.kind === 'numbers' || card.kind === 'closing';
  const fieldHeight = fielded ? height * (card.kind === 'closing' ? FIELD_CLOSING : FIELD) : 0;
  const edge = (leader ? artHeight : fieldHeight) - top;

  return (
    <Look value={look}>
    <ThemeScope theme="dark">
      <View
        style={[
          styles.card,
          {
            width,
            height,
            // Square at its corners written out: the file is a whole screen, and round corners would be cut out of it.
            borderRadius: whole ? 0 : 26 * unit,
            paddingHorizontal: pad,
            // Clear of what a story lays over its top and its foot, as far as Kayra would have it (`HEAD_AT`, `NAME_AT`).
            paddingTop: top,
            paddingBottom: foot,
          },
        ]}>
        {/*
          What the card is drawn on (`CardGround`): the ground chosen on the
          recap's page, but for the cards with one of their own, which keep
          their gradient under it (`hasOwnGround`).
        */}
        <CardGround
          ground={hasOwnGround(card) ? 'gradient' : look.backdrop}
          stops={fielded ? [stops[0], stops[0], stops[0]] : leader ? [stops[0], stops[0], stops[1]] : stops}
          down={leader ? artHeight / height : undefined}
          cover={card.tint ? covers.get(card.tint) : undefined}
          stripes={grounds.stripes}
          seed={card.tint ?? card.kind}
          unit={unit}
        />
        {/*
          The wall sits inside the gradient rather than under it, so the colour
          still carries the card and the covers only give it texture.
        */}
        {leader ? <LeaderArt uri={leader} height={artHeight} colour={stops[0]} /> : null}
        {fielded ? <View style={[styles.field, { height: fieldHeight, backgroundColor: fieldOf(stops, look.accent) }]} pointerEvents="none" /> : null}
        {card.kind === 'opening' && card.wall.length > 0 && look.wall > 0 ? (
          <ToneWall ids={card.wall} covers={covers} rows={wallRows(height / width)} stops={stops} strength={look.wall} />
        ) : null}
        {/*
          Where the app is to be found, at the very top and small (2 Dec,
          Kayra): over the ends of a story's bar of progress, which it is no
          worse for.
        */}
        {/*
          Readable on whatever is under it (3 Dec, Kayra: lost on some cards):
          in the card's darkest colour over a bright field, and in white with
          a shadow of dark round it over a picture or a ground.
        */}
        {look.home ? (
          <Text style={[styles.home, fielded ? { color: stops[0] } : lifted, { fontSize: 8.5 * unit, top: 9 * unit, left: pad, right: pad }]}>{HOME}</Text>
        ) : null}
        <View style={[styles.body, { paddingBottom: 12 * unit }]}>{body(card, unit, covers, photos, stops, edge / unit)}</View>
        {/*
          The name and the period at the foot, just above the box a story lays there:
          at the top they ran into the name and picture of whoever posted it
          (1 Dec, Kayra). The period on the left and the name on the right (2 Dec, Kayra).
        */}
        {look.name || look.date ? (
          /*
            One line in the middle, every word alike, dots between: JUKEBOX,
            RECAP, the period (2 Dec, Kayra). Smaller where it will not fit
            on one line inside the card's margins, which are its padding.
          */
          <View style={[styles.signature, { marginTop: 12 * unit }]}>
            <FittedText numberOfLines={1} style={[styles.wordmark, styles.signed, signed, lifted]}>
              {[...(look.name ? ['JUKEBOX', t.format.upper(t.stats.screen.recap)] : []), ...(look.date ? [t.format.upper(stamp)] : [])].join(' · ')}
            </FittedText>
          </View>
        ) : null}
        {/*
          At the very foot, under the box a story lays there (1 Dec, Kayra):
          what is owed to the photographers, small, where it can never land on
          top of a name.
        */}
        {credits ? (
          /*
            In a box of its own under the name, however many photographs it
            owes: three lines at most, and smaller where they will not fit
            (2 Dec, Kayra: ten artists ran it up into the name).
          */
          <View style={[styles.creditBox, { left: pad, right: pad, bottom: CREDIT_BELOW * unit, height: foot - (CREDIT_BELOW + CREDIT_ABOVE) * unit }]}>
            <FittedText numberOfLines={3} style={[styles.credit, lifted, { fontSize: 7.5 * unit, lineHeight: 10 * unit }]}>
              {credits}
            </FittedText>
          </View>
        ) : null}
      </View>
    </ThemeScope>
    </Look>
  );
}

/** [artTo] is where the leader's picture or the bright field ends, in the card's units from the top of what it says. */
function body(card: ReportCard, unit: number, covers: Covers, photos: Photos, stops: Stops, artTo: number) {
  switch (card.kind) {
    case 'opening':
      return <Opening card={card} unit={unit} stops={stops} />;
    case 'ranking':
      // Each chart its own look (2 Dec, Kayra: the three were one): the songs as a poster of the first, the artists on a podium, the sounds in the golden rectangle.
      if (card.of === 'artists') return <Podium card={card} unit={unit} covers={covers} photos={photos} stops={stops} />;
      if (card.of === 'genres') return <Golden card={card} unit={unit} stops={stops} covers={covers} />;
      return <Ranking card={card} unit={unit} covers={covers} photos={photos} stops={stops} artTo={artTo} />;
    case 'clock':
      return <Clock card={card} unit={unit} art={card.tint ? covers.get(card.tint) : undefined} stops={stops} />;
    case 'numbers':
      return <Numbers card={card} unit={unit} stops={stops} edge={artTo} covers={covers} />;
    case 'closing':
      return <Closing card={card} unit={unit} covers={covers} photos={photos} stops={stops} edge={artTo} />;
    case 'tapes':
      return <Tapes card={card} unit={unit} covers={covers} />;
    case 'tape':
      return <TopTape card={card} unit={unit} covers={covers} />;
    // The later cards (2 Dec, Kayra), drawn in `MoreCards.tsx`.
    case 'first':
      return <FirstSong card={card} unit={unit} covers={covers} stops={stops} />;
    case 'obsession':
      return <Obsession card={card} unit={unit} covers={covers} stops={stops} />;
    case 'newFaces':
      return <NewFaces card={card} unit={unit} covers={covers} photos={photos} stops={stops} />;
    case 'album':
      return <Album card={card} unit={unit} covers={covers} stops={stops} />;
    case 'months':
      return <MonthByMonth card={card} unit={unit} covers={covers} stops={stops} />;
    case 'listener':
      return <Listener card={card} unit={unit} stops={stops} covers={covers} photos={photos} />;
  }
}

/** A tape's picture: its show's own, or the cover of a part of it. */
const tapeArt = (line: TapeLine, covers: Covers) => line.image ?? covers.get(line.sample);

/** Where a tape had got to, in words, or nothing where that is not known. */
function useTapeStatus(): (status: TapeLine['status']) => string | null {
  const t = useT();
  return (status) =>
    !status
      ? null
      : status.kind === 'finished'
        ? t.stats.cards.tapeFinished
        : status.kind === 'episodes'
          ? t.stats.cards.episodes(status.count)
          : t.stats.cards.progressIn(t.format.percent(Math.round(status.share * 100)));
}

/**
 * The period's tapes as a list (2 Dec, Kayra, "A"): the time they took, how
 * many were listened to and finished, and the three listened to longest, each
 * with its time and where it had got to.
 */
function Tapes({ card, unit, covers }: { card: Extract<ReportCard, { kind: 'tapes' }>; unit: number; covers: Covers }) {
  const t = useT();
  const spoken = useSpoken();
  const statusOf = useTapeStatus();
  const inHours = use(Look).time === 'hours';
  return (
    <View style={styles.headed}>
      <Heading heading={card.heading} lead={card.lead} unit={unit} />
      <View style={styles.under}>
        <View style={{ alignItems: 'center' }}>
          <Text style={[styles.hero, { fontSize: 52 * unit, lineHeight: 60 * unit }]}>
            {inHours ? formatDuration(card.seconds, t) : String(minutesIn(card.seconds))}
          </Text>
          {inHours ? null : (
            <Text style={[styles.heroWord, { fontSize: 18 * unit, lineHeight: 24 * unit }]}>
              {t.stats.cards.minutesWord(minutesIn(card.seconds))}
            </Text>
          )}
          <Text style={[styles.lead, { fontSize: 13 * unit, marginTop: 6 * unit }]}>{t.stats.cards.tapesCount(card.heard, card.finished)}</Text>
        </View>
        <View style={[styles.rows, { gap: 12 * unit, marginTop: 26 * unit }]}>
          {card.lines.map((line) => (
            <View key={line.key} style={[styles.rank, { gap: 10 * unit }]}>
              <Cover uri={tapeArt(line, covers)} size={40 * unit} round={false} />
              <View style={styles.fill}>
                <Text numberOfLines={1} style={[styles.rankLabel, { fontSize: 16 * unit }]}>
                  {line.name}
                </Text>
                {line.by ? (
                  <Text numberOfLines={1} style={[styles.rankDetail, { fontSize: 12 * unit }]}>
                    {line.by}
                  </Text>
                ) : null}
              </View>
              <View style={styles.counts}>
                <Text style={[styles.minutes, { fontSize: 13 * unit }]}>{spoken(line.seconds, 'short')}</Text>
                {statusOf(line.status) ? (
                  <Text style={[styles.plays, { fontSize: 11 * unit, marginTop: 2 * unit }]}>{statusOf(line.status)}</Text>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

/**
 * The tape listened to longest, as itself (2 Dec, Kayra, "B"): its own picture
 * large rather than a drawing of a cassette, its name, the time, and the rest
 * of the period's tapes named under it.
 */
function TopTape({ card, unit, covers }: { card: Extract<ReportCard, { kind: 'tape' }>; unit: number; covers: Covers }) {
  const t = useT();
  const spoken = useSpoken();
  const statusOf = useTapeStatus();
  const art = tapeArt(card.line, covers);
  const big = 170 * unit;
  const status = statusOf(card.line.status);
  return (
    <View style={styles.headed}>
      <Heading heading={card.heading} lead={card.lead} unit={unit} />
      <View style={[styles.under, { alignItems: 'center' }]}>
        {art ? (
          <Image source={{ uri: art }} style={[styles.heroFlat, { width: big, height: big, borderRadius: 18 * unit }]} contentFit="cover" />
        ) : (
          <View style={[styles.cover, styles.coverEmpty, { width: big, height: big, borderRadius: 18 * unit }]} />
        )}
        <FittedText numberOfLines={2} textBreakStrategy="balanced" style={[styles.namedValue, { fontSize: 22 * unit, marginTop: 18 * unit }]}>
          {card.line.name}
        </FittedText>
        {card.line.by ? <Text style={[styles.lead, { fontSize: 13.5 * unit, marginTop: 2 * unit }]}>{card.line.by}</Text> : null}
        <Text style={[styles.closingTime, { fontSize: 34 * unit, lineHeight: 40 * unit, marginTop: 14 * unit }]}>
          {spoken(card.line.seconds, 'whole')}
        </Text>
        {status ? <Text style={[styles.leaderPlays, { fontSize: 13 * unit, marginTop: 2 * unit }]}>{status}</Text> : null}
        {card.rest.length > 0 ? (
          <Text numberOfLines={2} style={[styles.lead, { fontSize: 12.5 * unit, marginTop: 16 * unit }]}>
            {t.stats.cards.andMore(card.rest.slice(0, 3).join(', '))}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** A row's cover, square for a track or a genre and round for a person. */
export function Cover({ uri, size, round }: { uri: string | undefined; size: number; round: boolean }) {
  const shape = { width: size, height: size, borderRadius: round ? size / 2 : size * 0.16 };
  return uri ? (
    <Image source={{ uri }} style={[styles.cover, shape]} contentFit="cover" />
  ) : (
    <View style={[styles.cover, styles.coverEmpty, shape]} />
  );
}

/**
 * The opening card (2 Dec, Kayra, "E"): the period's covers at full strength
 * behind it, toned to the card's colours (`ToneWall`), and across the middle a
 * band of paper from edge to edge with the time on it in the poster type, as
 * wide as the band. The comparison with the period before, where it is said,
 * is a slip under the band.
 */
function Opening({ card, unit, stops }: { card: Extract<ReportCard, { kind: 'opening' }>; unit: number; stops: Stops }) {
  const t = useT();
  const look = use(Look);
  const inHours = look.time === 'hours';
  const minutes = minutesIn(card.seconds);
  const ink = inkOn(stops);
  return (
    <View style={styles.centred}>
      <View style={[styles.band, { marginHorizontal: -PAD * unit, paddingHorizontal: PAD * unit, paddingVertical: 18 * unit }]}>
        <Text style={[styles.bandLabel, { color: ink, fontSize: 12 * unit, letterSpacing: 2.6 * unit }]}>
          {t.format.upper(t.stats.cards.listenedFor)}
        </Text>
        {/*
          The one number the card exists for, in minutes: the figure people
          post (1 Dec, Kayra), as wide as the band and smaller where it is long
          ("80" and "132040" want the same line and not the same size).
        */}
        <FittedText numberOfLines={1} style={[styles.poster, { color: ink, fontSize: 176 * unit, lineHeight: 160 * unit, letterSpacing: -2 * unit }]}>
          {inHours ? formatDuration(card.seconds, t) : String(minutes)}
        </FittedText>
        {/* What the number is, and the other way of saying it: the hours under the minutes, or the minutes under the hours. */}
        <Text style={[styles.bandLabel, { color: ink, fontSize: 12.5 * unit, letterSpacing: 2.6 * unit }]}>
          {t.format.upper(
            inHours ? t.stats.cards.minutes(minutes) : `${t.stats.cards.minutesWord(minutes)} · ${formatDuration(card.seconds, t)}`
          )}
        </Text>
      </View>
      {/* Against the period before, where the recap is set to say it (2 Dec, Kayra: off as it comes). */}
      {card.change == null || !look.compare ? null : (
        <View style={[styles.slip, { backgroundColor: PAPER, marginTop: 18 * unit, paddingHorizontal: 12 * unit, paddingVertical: 6 * unit }]}>
          <Text style={[styles.slipText, { color: ink, fontSize: 13 * unit }]}>{t.stats.cards.change(card.change, card.comparison)}</Text>
        </View>
      )}
    </View>
  );
}

/**
 * The writing on paper: the card's darkest colour, darker still until it
 * reads on the paper as well as white reads on the colour (`contrast`).
 */
export function inkOn(stops: Stops): string {
  let ink = stops[0];
  for (let step = 0; step < 6 && contrast(ink, PAPER) < 7; step += 1) ink = mix(ink, '#000000', 0.25);
  return ink;
}

/**
 * The opening's wall (2 Dec, Kayra, "E"): the covers at full strength, without
 * their colours and harder (`filter`), then the card's middle colour
 * multiplied in and its light colour laid on thinly, so that every cover is
 * one of the card's and the wall is a picture of the year rather than a
 * texture. Fainter as the wall is set fainter, by the card's colour laid over
 * it, and never by its own opacity: a see-through view is drawn again in
 * software when the card is written out, and loses its filter.
 */
function ToneWall({ ids, covers, rows: count, stops, strength }: { ids: string[]; covers: Covers; rows: number; stops: Stops; strength: number }) {
  const known = ids.map((id) => covers.get(id)).filter((uri): uri is string => !!uri);
  if (known.length === 0) return null;
  // As in `Wall`: rows of three sharing the width, each a different album where there are enough.
  const rows = Array.from({ length: count }, (_, row) =>
    Array.from({ length: 3 }, (_, column) => known[(row * 3 + column) % known.length])
  );
  // Strong is the wall as it is; medium and faint have the card's colour over it.
  const veil = Math.max(0, 1 - strength / STRONG_WALL) * 0.75;
  return (
    <View style={styles.shade} pointerEvents="none">
      <View style={[styles.shade, styles.toned]}>
        {rows.map((row, index) => (
          <View key={index} style={styles.wallRow}>
            {row.map((uri, column) => (
              <Image key={column} source={{ uri }} style={styles.tileArt} contentFit="cover" />
            ))}
          </View>
        ))}
      </View>
      <View style={[styles.shade, { backgroundColor: stops[1], mixBlendMode: 'multiply' }]} />
      <View style={[styles.shade, { backgroundColor: withAlpha(mix(stops[2], '#ffffff', 0.4), 0.28), mixBlendMode: 'screen' }]} />
      {veil > 0 ? <View style={[styles.shade, { backgroundColor: withAlpha(stops[0], veil) }]} /> : null}
    </View>
  );
}

function Ranking({
  card,
  unit,
  covers,
  photos,
  stops,
  artTo,
}: {
  card: Extract<ReportCard, { kind: 'ranking' }>;
  unit: number;
  covers: Covers;
  photos: Photos;
  stops: Stops;
  artTo: number;
}) {
  /*
    A row about a person would rather be a person than one of their records,
    and falls back to the record where there is no photograph of them — which
    for most of a personal library is every row, so the two cannot be allowed
    to look like different things.
  */
  const compact = use(Look).rows > RANKED;
  const accent = accentOn(stops);
  const art = (entry: RankedEntry) =>
    pictureFor(entry.sample, covers, photoFor(card.of, entry.key, photos));
  const one = compact ? ONE_TEN : ONE;
  // The rows drawn smaller where they would run past the foot, the leader as it is: see `useFitted`.
  const fitted = useFitted();
  const rowUnit = unit * fitted.fit;

  return (
    <View style={styles.fromTop} onLayout={fitted.room}>
    <View onLayout={fitted.whole}>
      {/* Down to a little over the foot of the leader's picture, where its name begins. */}
      <View style={{ height: Math.max(0, artTo - (compact ? 52 : 64)) * unit }} />
      {card.entries[0] ? <Leader entry={card.entries[0]} heading={card.heading} unit={unit} accent={accent} one={one} /> : null}
      <View onLayout={fitted.part} style={[styles.rows, { marginTop: (compact ? 8 : 14) * rowUnit }]}>
        {/*
          In and out by turns, one a little to the left and the next a little
          to the right, each on a stripe of its own across the card, the
          stripes in two colours by turns (2 Dec, Kayra).
        */}
        {card.entries.slice(1).map((entry, index) => (
          <Rank
            key={entry.key}
            entry={entry}
            unit={rowUnit}
            art={art(entry)}
            round={card.of === 'artists'}
            shifted={index % 2 === 1}
            band={index % 2 === 0 ? withAlpha(accent, 0.1) : withAlpha(accent, 0.03)}
          />
        ))}
      </View>
      {/* The time in all, just under the rows, where asked for (2 Dec, Kayra). */}
      <Total seconds={card.total} unit={unit} />
    </View>
    </View>
  );
}

/**
 * The colour the numbers of a chart are drawn in: the card's lightest, paler
 * until it stands out from the darkest as much as writing must.
 */
export function accentOn(stops: Stops): string {
  let accent = mix(stops[2], '#ffffff', 0.35);
  for (let step = 0; step < 6 && contrast(accent, stops[0]) < 4.5; step += 1) accent = mix(accent, '#ffffff', 0.3);
  return accent;
}

/** The leader's picture across the top of a chart's card, faded into the card's darkest colour below and a little at the top for the address. */
function LeaderArt({ uri, height, colour }: { uri: string; height: number; colour: string }) {
  return (
    <View style={[styles.leaderArt, { height }]} pointerEvents="none">
      {/* Cut from its top where it is cut: a face, a name on a sleeve, is nearer the top than the foot (2 Dec, Kayra). */}
      <Image source={{ uri }} style={styles.shade} contentFit="cover" contentPosition="top" />
      <LinearGradient colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0)']} locations={[0, 0.2]} style={styles.shade} />
      {/*
        From the colour itself unseen, not from a clear black: Android runs a
        gradient between the colours as they are, and from black to the colour
        the middle came out darker than either, ending in a line at the foot.
      */}
      <LinearGradient colors={[withAlpha(colour, 0), colour]} locations={[0.5, 1]} style={styles.shade} />
    </View>
  );
}

/**
 * The artists on podiums (2 Dec, Kayra): the first three on theirs, the
 * first in the middle and highest; the fourth and fifth on a smaller one under
 * it, and with ten, the sixth to the tenth on a smaller one still. Each one's
 * photograph, name and time over its step and its place on the step in the
 * poster type, so that nobody is shown twice and none is a mere row.
 */
function Podium({
  card,
  unit,
  covers,
  photos,
  stops,
}: {
  card: Extract<ReportCard, { kind: 'ranking' }>;
  unit: number;
  covers: Covers;
  photos: Photos;
  stops: Stops;
}) {
  const t = useT();
  const compact = use(Look).rows > RANKED;
  const accent = accentOn(stops);
  const art = (entry: RankedEntry) => pictureFor(entry.sample, covers, photoFor(card.of, entry.key, photos));
  // A little smaller all through with ten, for the third podium to fit, and smaller again where they would still run past the foot (`useFitted`).
  const fitted = useFitted();
  const scale = (compact ? 0.86 : 1) * fitted.fit;
  const tier = (places: readonly number[], sizes: Tier) =>
    places
      .map((place) => ({ place, entry: card.entries[place - 1] }))
      .filter((step): step is { place: number; entry: RankedEntry } => step.entry != null)
      .map(({ place, entry }) => (
        <PodiumStep key={entry.key} entry={entry} place={place} size={sizes[place]} unit={unit * scale} art={art(entry)} accent={accent} ink={stops[0]} stops={stops} />
      ));
  return (
    <View style={styles.fill} onLayout={fitted.room}>
    <View onLayout={fitted.whole}>
      {/* Up off the first's photograph, which is the tallest thing under it (2 Dec, Kayra). */}
      <Text numberOfLines={1} style={[styles.bandLabel, styles.centredText, { color: accent, fontSize: 11 * unit, letterSpacing: 2.5 * unit, marginTop: -12 * unit }]}>
        {t.format.upper(card.heading)}
      </Text>
      <View onLayout={fitted.part}>
        <View style={[styles.podium, { gap: 6 * unit, marginTop: 20 * unit }]}>{tier([2, 1, 3], FIRST_TIER)}</View>
        {card.entries.length > 3 ? <View style={[styles.podium, styles.lesser, { gap: 10 * unit, marginTop: 14 * unit }]}>{tier([4, 5], SECOND_TIER)}</View> : null}
        {compact && card.entries.length > 5 ? (
          <View style={[styles.podium, { gap: 4 * unit, marginTop: 12 * unit }]}>{tier([6, 7, 8, 9, 10], THIRD_TIER)}</View>
        ) : null}
      </View>
      <Total seconds={card.total} unit={unit} />
    </View>
    </View>
  );
}

/** Each place's photograph, step, name and how wide its column is against the others, in the card's units. */
type Step = { photo: number; step: number; name: number; share: number };
type Tier = Partial<Record<number, Step>>;
const FIRST_TIER: Tier = {
  1: { photo: 132, step: 70, name: 16, share: 1.5 },
  2: { photo: 86, step: 44, name: 13.5, share: 1 },
  3: { photo: 78, step: 30, name: 13.5, share: 1 },
};
const SECOND_TIER: Tier = {
  4: { photo: 68, step: 26, name: 12.5, share: 1 },
  5: { photo: 64, step: 18, name: 12.5, share: 1 },
};
const THIRD_TIER: Tier = {
  6: { photo: 50, step: 24, name: 10.5, share: 1 },
  7: { photo: 50, step: 20, name: 10.5, share: 1 },
  8: { photo: 50, step: 16, name: 10.5, share: 1 },
  9: { photo: 50, step: 12, name: 10.5, share: 1 },
  10: { photo: 50, step: 9, name: 10.5, share: 1 },
};

function PodiumStep({
  entry,
  place,
  size,
  unit,
  art,
  accent,
  ink,
  stops,
}: {
  entry: RankedEntry;
  place: number;
  size: Step | undefined;
  unit: number;
  art: string | undefined;
  accent: string;
  ink: string;
  stops: Stops;
}) {
  const t = useT();
  const look = use(Look);
  const spoken = useSpoken();
  if (!size) return null;
  const { photo, step, name } = size;
  const did = [look.minutes ? spoken(entry.seconds, 'short') : null, look.plays ? t.stats.cards.plays(entry.plays) : null].filter(Boolean).join(' · ');
  return (
    <View style={[styles.podiumStep, { flex: size.share }]}>
      <View style={{ width: photo * unit, height: photo * unit, borderRadius: (photo * unit) / 2, borderWidth: Math.max(1.5, photo * 0.03) * unit, borderColor: accent, overflow: 'hidden' }}>
        {art ? <Image source={{ uri: art }} style={styles.shade} contentFit="cover" contentPosition="top" /> : <View style={[styles.shade, styles.coverEmpty]} />}
      </View>
      <FittedText numberOfLines={place > 5 ? 1 : 2} textBreakStrategy="balanced" style={[styles.stepName, { fontSize: name * unit, lineHeight: name * 1.2 * unit, marginTop: 4 * unit }]}>
        {entry.label}
      </FittedText>
      {did && place <= 5 ? <Text numberOfLines={1} style={[styles.rankDetail, styles.centredText, { fontSize: (name - 1) * unit }]}>{did}</Text> : null}
      {/* The step, the first's in the accent and each after it a little further into the card's colour, its place on it. */}
      <View
        style={[
          styles.step,
          {
            height: step * unit,
            marginTop: 4 * unit,
            borderTopLeftRadius: 5 * unit,
            borderTopRightRadius: 5 * unit,
            backgroundColor: place === 1 ? accent : mix(accent, stops[1], Math.min(0.6, 0.12 + place * 0.06)),
          },
        ]}>
        <Text style={[styles.poster, { color: ink, fontSize: Math.min(step * 0.62, 40) * unit, lineHeight: Math.min(step * 0.8, 46) * unit }]}>{place}</Text>
      </View>
    </View>
  );
}

/**
 * The sounds in the golden rectangle (2 Dec, Kayra): the first the largest
 * square, each after it the last's 1/φ, turning inwards as the golden spiral
 * does, which is drawn through them. A square's size says where the sound
 * came, not its share: its minutes say that.
 */
function Golden({ card, unit, stops, covers }: { card: Extract<ReportCard, { kind: 'ranking' }>; unit: number; stops: Stops; covers: Covers }) {
  const t = useT();
  const look = use(Look);
  const accent = accentOn(stops);
  const [room, setRoom] = useState<{ width: number; height: number } | null>(null);
  const field = fieldOf(stops, look.accent);
  // As large as the room allows (2 Dec, Kayra: the margins were too wide), less the time in all only where it is said.
  const tiles = room ? goldenTiles(room.width, room.height - (look.totals ? TOTAL_ROOM : 0) * unit, card.entries.length) : [];
  return (
    <View style={styles.fill}>
      <Text numberOfLines={1} style={[styles.bandLabel, styles.centredText, { color: accent, fontSize: 11 * unit, letterSpacing: 2.5 * unit, marginTop: -12 * unit }]}>
        {t.format.upper(card.heading)}
      </Text>
      <View
        style={[styles.fill, { marginTop: 10 * unit }]}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          if (room?.width !== width || room?.height !== height) setRoom({ width, height });
        }}>
        {tiles.length > 0 ? (
          <View style={{ width: tiles[0].frame.width, height: tiles[0].frame.height, alignSelf: 'center', backgroundColor: stops[0] }}>
            {tiles.map((tile, index) => {
              const entry = card.entries[index];
              const fill = mix(field, stops[0], index / Math.max(1, tiles.length));
              const art = entry.sample ? covers.get(entry.sample) : undefined;
              return <GoldenTile key={entry.key} entry={entry} tile={tile} unit={unit} fill={fill} art={art} line={stops[0]} />;
            })}
            {/*
              The golden spiral over them all, as one line in gold that shines
              (`SpiralView.kt`), turning on past the last sound (2 Dec, Kayra:
              drawn a quarter to a square, it broke where they met and ended
              with the fifth).
            */}
            <NativeSpiral
              pointerEvents="none"
              style={{ position: 'absolute', left: -SPIRAL_ROOM * unit, top: -SPIRAL_ROOM * unit, width: tiles[0].frame.width + SPIRAL_ROOM * 2 * unit, height: tiles[0].frame.height + SPIRAL_ROOM * 2 * unit }}
              turns={SPIRAL_TURNS}
              inset={SPIRAL_ROOM * unit}
              line={2.6 * unit}
              gold="#f2b632"
              glow="#a0ffc440"
              light="#fff4c2"
            />
            {/* The names and the times over the spiral, which runs under them. */}
            {tiles.map((tile, index) => (
              <GoldenTile key={card.entries[index].key} entry={card.entries[index]} tile={tile} unit={unit} fill="" art={undefined} line={stops[0]} words />
            ))}
          </View>
        ) : null}
        <Total seconds={card.total} unit={unit} />
      </View>
    </View>
  );
}

/** One square of the golden rectangle: where it is, and the corner its quarter of the spiral turns about. */
type GoldenSquare = { x: number; y: number; size: number; turn: 'top' | 'right' | 'bottom' | 'left'; frame: { width: number; height: number } };

/**
 * [count] squares cut from the largest golden rectangle, upright, that fits in
 * [width] by [height]: from its top, then its right, its foot, its left, and
 * round again, as a golden rectangle is cut into its squares.
 */
function goldenTiles(width: number, height: number, count: number): GoldenSquare[] {
  const phi = (1 + Math.sqrt(5)) / 2;
  let w = Math.min(width, height / phi);
  let h = w * phi;
  const frame = { width: w, height: h };
  let x = 0;
  let y = 0;
  const out: GoldenSquare[] = [];
  const turns = ['top', 'right', 'bottom', 'left'] as const;
  for (let at = 0; at < count; at += 1) {
    const turn = turns[at % 4];
    if (turn === 'top') {
      out.push({ x, y, size: w, turn, frame });
      y += w;
      h -= w;
    } else if (turn === 'right') {
      out.push({ x: x + w - h, y, size: h, turn, frame });
      w -= h;
    } else if (turn === 'bottom') {
      out.push({ x, y: y + h - w, size: w, turn, frame });
      h -= w;
    } else {
      out.push({ x, y, size: h, turn, frame });
      x += h;
      w -= h;
    }
  }
  return out;
}

/**
 * One sound's square: the cover of its first song in its own colours (2 Dec,
 * Kayra), and its name and time in white on the card's colour coming up from
 * its foot. The spiral is over all of them (`SpiralView.kt`).
 */
function GoldenTile({
  entry,
  tile,
  unit,
  fill,
  art,
  line,
  words = false,
}: {
  entry: RankedEntry;
  tile: GoldenSquare;
  unit: number;
  fill: string;
  art: string | undefined;
  line: string;
  /** Only its words, for laying over the spiral (2 Dec, Kayra: the spiral ran over them); otherwise only its picture. */
  words?: boolean;
}) {
  const t = useT();
  const look = use(Look);
  const spoken = useSpoken();
  const { size } = tile;
  // Named only where a name can be read, and its time only where that can be too.
  const named = size >= 40 * unit;
  const timed = size >= 58 * unit && look.minutes;
  const ink = WHITE;
  if (!words) {
    return (
      <View style={[styles.goldenTile, { left: tile.x, top: tile.y, width: size, height: size, backgroundColor: fill, borderColor: line, borderWidth: 1.5 * unit }]}>
        {art ? <Image source={{ uri: art }} style={styles.shade} contentFit="cover" /> : null}
        {/* The square's colour, darker, from its foot, under its words. */}
        {named ? <LinearGradient colors={[withAlpha(line, 0), withAlpha(line, 0.75)]} locations={[0.45, 1]} style={styles.shade} /> : null}
      </View>
    );
  }
  return (
    <View pointerEvents="none" style={[styles.goldenTile, { left: tile.x, top: tile.y, width: size, height: size, borderWidth: 1.5 * unit, borderColor: 'transparent', padding: Math.max(4 * unit, size * 0.07) }]}>
      {named ? (
        <FittedText numberOfLines={1} style={[styles.poster, { color: ink, fontSize: size * 0.17, lineHeight: size * 0.18 }]}>
          {t.format.upper(entry.label)}
        </FittedText>
      ) : null}
      {timed ? <Text style={[styles.bandLabel, { color: ink, fontSize: Math.max(8 * unit, size * 0.07) }]}>{spoken(entry.seconds, 'short')}</Text> : null}
    </View>
  );
}

/** How many times [useFitted] may make its part larger or smaller before it may only make it smaller. */
const FREE_GOES = 3;

/**
 * How large a part of a card is drawn so that all of it fits the room the
 * card gives it (4 Dec, Kayra: a chart of ten ran down over the name at the
 * foot). Measures three things: the room ([room], on what fills the card's
 * body), everything in it ([whole]) and the part that can give ([part]:
 * the rows of a chart, the podiums); where the whole is taller than the
 * room, the part is drawn at the share of its size that leaves it fitting,
 * the rest as it is. Never smaller than [least], and back up to its own
 * size where there is room again.
 *
 * A part does not grow and shrink exactly with the share it is drawn at (its
 * lines are whole pixels, its pictures sized apart), and worked out again from
 * what that came to, the share could go back and forth for good: the rows of
 * the chart of songs went up and down on the card (11 Dec, Kayra). After a
 * few goes it only shrinks, which comes to rest, the part still fitting; a
 * new room lets it grow again.
 */
export function useFitted(least = 0.5) {
  const [fit, setFit] = useState(1);
  const heights = useRef({ room: 0, whole: 0, part: 0 });
  /** How many times it has been changed since the room was last another height. */
  const goes = useRef(0);
  const settle = () => {
    const { room, whole, part } = heights.current;
    if (room <= 0 || whole <= 0 || part <= 0) return;
    setFit((now) => {
      // The part as it would be at its own size, and what is left for it beside everything else.
      const own = part / now;
      const left = room - (whole - part);
      const wanted = Math.max(least, Math.min(1, left / own));
      const next = goes.current >= FREE_GOES ? Math.min(now, wanted) : wanted;
      if (Math.abs(next - now) < 0.005) return now;
      goes.current += 1;
      return next;
    });
  };
  return {
    fit,
    room: (event: LayoutChangeEvent) => {
      const height = event.nativeEvent.layout.height;
      if (Math.abs(height - heights.current.room) >= 1) goes.current = 0;
      heights.current.room = height;
      settle();
    },
    whole: (event: LayoutChangeEvent) => {
      heights.current.whole = event.nativeEvent.layout.height;
      settle();
    },
    part: (event: LayoutChangeEvent) => {
      heights.current.part = event.nativeEvent.layout.height;
      settle();
    },
  };
}

/** The period's time in all, small and under what the card says, where the recap is set to say it. */
function Total({ seconds, unit }: { seconds: number; unit: number }) {
  const t = useT();
  const look = use(Look);
  const spoken = useSpoken();
  if (!look.totals || seconds <= 0) return null;
  return <Text style={[styles.lead, styles.total, { fontSize: 13 * unit, marginTop: 14 * unit }]}>{t.stats.cards.total(spoken(seconds, 'whole'))}</Text>;
}

/**
 * The chart's winner (2 Dec, Kayra, "B"): a great 1 in the poster type over
 * the foot of its picture, and beside it the card's heading, its name on up to
 * two even lines, and what it did.
 */
function Leader({ entry, heading, unit, accent, one }: { entry: RankedEntry; heading: string; unit: number; accent: string; one: number }) {
  const t = useT();
  const look = use(Look);
  const spoken = useSpoken();
  const did = [entry.detail, look.minutes ? spoken(entry.seconds, 'short') : null, look.plays ? t.stats.cards.plays(entry.plays) : null].filter(Boolean).join(' · ');
  /*
    The 1 as tall as what is beside it (2 Dec, Kayra): its top level with the
    top of the heading's capitals and its foot on the line the last of the
    words stands on. Measured: the heading's capitals and the last line's
    standing as they are laid out, and the poster type's figure at a size of
    one, then the 1 drawn at the size that spans the one to the other.
  */
  const [fit, setFit] = useState<{ top: number; size: number; width: number; above: number } | null>(null);
  const seen = useRef<{ capTop?: number; lastY?: number; lastBase?: number; cap?: number; asc?: number; wide?: number }>({});
  const settle = () => {
    const { capTop, lastY, lastBase, cap, asc, wide } = seen.current;
    if (capTop == null || lastY == null || lastBase == null || !cap || asc == null || wide == null) return;
    const size = (lastY + lastBase - capTop) / cap;
    if (size <= 0) return;
    const next = { top: capTop, size, width: wide * size, above: (asc - cap) * size };
    setFit((before) => (before && Math.abs(before.size - next.size) < 0.5 && Math.abs(before.top - next.top) < 0.5 ? before : next));
  };
  const lastLine = (event: TextLayoutEvent) => {
    const lines = event.nativeEvent.lines;
    const line = lines[lines.length - 1];
    if (!line) return;
    seen.current.lastBase = line.y + line.ascender;
    settle();
  };
  return (
    <View style={styles.leader}>
      {/* The figure at the size of one point, unseen, for how tall it stands and how far its capitals are under its top. */}
      <Text
        style={[styles.poster, styles.unseenFigure, { fontSize: FIGURE_PROBE }]}
        importantForAccessibility="no"
        accessibilityElementsHidden
        onTextLayout={(event) => {
          const line = event.nativeEvent.lines[0];
          if (!line) return;
          seen.current.cap = line.capHeight / FIGURE_PROBE;
          seen.current.asc = line.ascender / FIGURE_PROBE;
          seen.current.wide = line.width / FIGURE_PROBE;
          settle();
        }}>
        1
      </Text>
      {fit ? (
        <View style={{ width: fit.width, alignSelf: 'stretch', marginRight: 8 * unit }}>
          <Text style={[styles.poster, styles.figureOver, { color: accent, fontSize: fit.size, top: fit.top - fit.above }]}>1</Text>
        </View>
      ) : (
        <Text style={[styles.poster, { color: accent, fontSize: one * unit, lineHeight: one * 0.86 * unit, marginRight: 8 * unit }]}>1</Text>
      )}
      <View style={styles.fill}>
        <Text
          numberOfLines={1}
          style={[styles.leaderPlace, styles.tight, { color: accent, fontSize: 10 * unit, letterSpacing: 2 * unit }]}
          onTextLayout={(event) => {
            const line = event.nativeEvent.lines[0];
            if (!line) return;
            seen.current.capTop = line.y + line.ascender - line.capHeight;
            settle();
          }}>
          {t.format.upper(heading)}
        </Text>
        {/*
          Two lines at the most, broken where they come out evenest rather than
          as full as the first will go, and smaller where two are not enough
          (2 Dec, Kayra).
        */}
        <FittedText
          numberOfLines={2}
          textBreakStrategy="balanced"
          style={[styles.leaderLabel, styles.tight, { fontSize: 20 * unit, lineHeight: 23 * unit }]}
          onLayout={did ? undefined : (event) => {
            seen.current.lastY = event.nativeEvent.layout.y;
            settle();
          }}
          onTextLayout={did ? undefined : lastLine}>
          {entry.label}
        </FittedText>
        {did ? (
          <Text
            numberOfLines={1}
            style={[styles.rankDetail, styles.tight, { fontSize: 12 * unit, marginTop: 2 * unit }]}
            onLayout={(event) => {
              seen.current.lastY = event.nativeEvent.layout.y;
              settle();
            }}
            onTextLayout={lastLine}>
            {did}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/**
 * One under the leader (2 Dec, Kayra): no number, the order being the list's
 * own; its cover large, its name, a little smaller where it does not fit, and
 * the time and the times as chosen. [shifted] is set in from the left rather
 * than the right, so that the rows go in and out by turns.
 */
function Rank({
  entry,
  unit,
  art,
  round,
  shifted,
  band,
}: {
  entry: RankedEntry;
  unit: number;
  art: string | undefined;
  round: boolean;
  shifted: boolean;
  /** The colour of its stripe, which runs across the whole card. */
  band: string;
}) {
  const look = use(Look);
  const spoken = useSpoken();
  // A chart of ten in rows of one line each, small enough for nine of them under the leader.
  const compact = look.rows > RANKED;
  const inset = (compact ? 20 : 30) * unit;
  const side = PAD * unit;
  const t = useT();
  const did = [entry.detail, look.minutes ? spoken(entry.seconds, 'short') : null, look.plays ? t.stats.cards.plays(entry.plays) : null].filter(Boolean).join(' · ');
  return (
    <View
      style={[
        styles.rank,
        {
          backgroundColor: band,
          gap: (compact ? 9 : 12) * unit,
          marginHorizontal: -side,
          paddingVertical: (compact ? 3 : 6) * unit,
          paddingLeft: side + (shifted ? inset : 0),
          paddingRight: side + (shifted ? 0 : inset),
        },
      ]}>
      <Cover uri={art} size={(compact ? 30 : 46) * unit} round={round} />
      <View style={styles.fill}>
        <FittedText numberOfLines={1} style={[styles.rankLabel, { fontSize: (compact ? 12.5 : 14.5) * unit }]}>
          {entry.label}
        </FittedText>
        {/* Who, and how long, on one line as the first's (2 Dec, Kayra): the time and the times as chosen. */}
        {did ? (
          <Text numberOfLines={1} style={[styles.rankDetail, { fontSize: (compact ? 10 : 11.5) * unit }]}>
            {did}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/**
 * The day as a dial rather than as a row of columns.
 *
 * A day is a circle — midnight is next to midnight — and a bar chart cuts it
 * at an arbitrary place and asks the reader to join the ends up again. Drawn
 * round, the shape of somebody's day is a thing you recognise at a glance:
 * one lobe for an evening, two for a commute.
 *
 * Drawn as a record (2 Dec, Kayra, "F"): a dark disc with its grooves, the
 * cover as its label, the busiest hour's spoke in the card's accent, and that
 * hour under it large in the poster type.
 */
function Clock({
  card,
  unit,
  art,
  stops,
}: {
  card: Extract<ReportCard, { kind: 'clock' }>;
  unit: number;
  art: string | undefined;
  stops: Stops;
}) {
  const t = useT();
  const look = use(Look);
  const spoken = useSpoken();
  const most = Math.max(...card.hours, 1);

  /*
    Every measurement is from the middle of the box, and every spoke is placed
    so that its own middle starts there before it is turned. Anchored anywhere
    else, each spoke pivots about a point that moves with its own length and
    the ring comes apart — which is exactly what it did.
  */
  const box = 300 * unit;
  const centre = box / 2;
  const face = 46 * unit;
  const inner = 62 * unit;
  const reach = 66 * unit;
  const labelAt = 141 * unit;
  const thick = 8 * unit;
  const markWidth = 46 * unit;
  const markHeight = 15 * unit;
  const accent = accentOn(stops);
  // The record under the spokes, out to just inside the hours written round it, and its grooves.
  const disc = labelAt - 12 * unit;
  const grooves = Array.from({ length: Math.floor((disc - face - 8 * unit) / (9 * unit)) }, (_, at) => face + 8 * unit + at * 9 * unit);

  return (
    <View style={styles.headed}>
      {/* Its name as the podium's and the sounds' are: small, spaced, in the accent, over the middle (2 Dec, Kayra: it stood like a paragraph's heading). */}
      <Text numberOfLines={1} style={[styles.bandLabel, styles.centredText, { color: accent, fontSize: 11 * unit, letterSpacing: 2.5 * unit }]}>
        {t.format.upper(card.heading)}
      </Text>
      {/* What the card says, in the middle of what the heading leaves. */}
      <View style={styles.under}>
        <View style={styles.dialWrap}>
          <View style={{ width: box, height: box }}>
            <View style={[styles.disc, { width: disc * 2, height: disc * 2, borderRadius: disc, left: centre - disc, top: centre - disc }]} />
            {grooves.map((radius) => (
              <View
                key={radius}
                style={[styles.groove, { width: radius * 2, height: radius * 2, borderRadius: radius, borderWidth: Math.max(0.5, 0.6 * unit), left: centre - radius, top: centre - radius }]}
              />
            ))}
            {card.hours.map((seconds, hour) => {
              // A stub for the empty hours, so the ring stays a ring rather
              // than breaking into islands of spokes.
              const length = Math.max(4 * unit, (seconds / most) * reach);
              return (
                <View
                  key={hour}
                  style={[
                    styles.spoke,
                    {
                      width: thick,
                      height: length,
                      borderRadius: thick / 2,
                      left: centre - thick / 2,
                      top: centre - length / 2,
                      // Turned to the hour, then pushed out along that turn.
                      transform: [
                        { rotate: `${hour * 15}deg` },
                        { translateY: -(inner + length / 2) },
                      ],
                    },
                    hour === card.peak && { backgroundColor: accent },
                  ]}
                />
              );
            })}

            {/* The cover in the middle, so the dial has a face. */}
            {art ? (
              <Image
                source={{ uri: art }}
                style={[
                  styles.dialFace,
                  { width: face * 2, height: face * 2, borderRadius: face, left: centre - face, top: centre - face },
                ]}
                contentFit="cover"
              />
            ) : null}

            {[0, 6, 12, 18].map((hour) => (
              <Text
                key={hour}
                style={[
                  styles.dialMark,
                  {
                    fontSize: 10.5 * unit,
                    lineHeight: markHeight,
                    width: markWidth,
                    height: markHeight,
                    left: centre - markWidth / 2,
                    top: centre - markHeight / 2,
                    // Out to the hour's place, then turned back so the writing
                    // is level wherever on the dial it ends up.
                    transform: [
                      { rotate: `${hour * 15}deg` },
                      { translateY: -labelAt },
                      { rotate: `${-hour * 15}deg` },
                    ],
                  },
                ]}>
                {formatHour(hour)}
              </Text>
            ))}
          </View>
        </View>
        {/* The busiest hour, large, and what it is. */}
        {card.peak != null ? (
          <>
            <Text style={[styles.poster, styles.centredText, { color: accent, fontSize: 66 * unit, lineHeight: 64 * unit, marginTop: 6 * unit }]}>
              {formatHour(card.peak)}
            </Text>
            <Text style={[styles.bandLabel, styles.centredText, { color: SOFT, fontSize: 11 * unit, letterSpacing: 2.4 * unit, marginTop: 4 * unit }]}>
              {t.format.upper(t.stats.figures.peakHour)}
            </Text>
          </>
        ) : null}
        {/* How long a day came to, under the dial, in the recap's time (2 Dec, Kayra). */}
        {card.daily != null && look.daily ? (
          <Text style={[styles.lead, { fontSize: 14 * unit, marginTop: 10 * unit }]}>{t.stats.cards.perDay(spoken(card.daily, 'whole'))}</Text>
        ) : null}
        <Total seconds={card.total} unit={unit} />
      </View>
    </View>
  );
}

/**
 * The figures (2 Dec, Kayra, "A"): the first, the time, in the poster type
 * across the bright field in the card's darkest colour; the rest under it on
 * the dark, two to a row, in the field's colour.
 */
function Numbers({
  card,
  unit,
  stops,
  edge,
  covers,
}: {
  card: Extract<ReportCard, { kind: 'numbers' }>;
  unit: number;
  stops: Stops;
  edge: number;
  covers: Covers;
}) {
  const t = useT();
  const [first, ...rest] = card.items;
  const ink = stops[0];
  const accent = fieldOf(stops, use(Look).accent);
  // The period's albums in a strip across where the two colours meet, over both (2 Dec, Kayra: the card was all flat colour).
  const strip = card.wall.map((id) => covers.get(id)).filter((uri): uri is string => !!uri).slice(0, STRIP);
  const half = strip.length > 0 ? STRIP_SIZE / 2 : 0;
  return (
    <View style={styles.fromTop}>
      <View style={[styles.onField, { height: edge * unit, paddingBottom: (16 + half) * unit }]}>
        <Text numberOfLines={1} style={[styles.bandLabel, { color: ink, fontSize: 12 * unit, letterSpacing: 2.6 * unit }]}>
          {t.format.upper(card.heading)}
        </Text>
        {first ? (
          <>
            <FittedText numberOfLines={1} style={[styles.poster, { color: ink, fontSize: 136 * unit, lineHeight: 126 * unit, letterSpacing: -2 * unit }]}>
              {first.value}
            </FittedText>
            <Text style={[styles.bandLabel, { color: ink, fontSize: 12.5 * unit, letterSpacing: 2.6 * unit }]}>{t.format.upper(first.label)}</Text>
          </>
        ) : null}
      </View>
      {strip.length > 0 ? (
        <View style={[styles.strip, { top: (edge - half) * unit, height: STRIP_SIZE * unit, marginHorizontal: -PAD * unit, gap: 6 * unit }]} pointerEvents="none">
          {strip.map((uri, index) => (
            <Image key={index} source={{ uri }} style={{ width: STRIP_SIZE * unit, height: STRIP_SIZE * unit, borderRadius: 6 * unit, borderWidth: 2 * unit, borderColor: accent }} contentFit="cover" />
          ))}
        </View>
      ) : null}
      <View style={[styles.figures, { paddingTop: (22 + half) * unit, rowGap: 14 * unit }]}>
        {rest.map((item) => (
          <View key={item.label} style={styles.figure}>
            <FittedText numberOfLines={1} style={[styles.poster, { color: accent, fontSize: 34 * unit, lineHeight: 36 * unit }]}>
              {item.value}
            </FittedText>
            <Text style={[styles.bandLabel, { color: SOFT, fontSize: 10 * unit, letterSpacing: 1.8 * unit }]}>{t.format.upper(item.label)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * The last card (2 Dec, Kayra, "A"): on the bright field the cover of the
 * period's song with its artist beside it, and the whole time in the poster
 * type; on the dark under it, the song and the artist named.
 */
function Closing({
  card,
  unit,
  covers,
  photos,
  stops,
  edge,
}: {
  card: Extract<ReportCard, { kind: 'closing' }>;
  unit: number;
  covers: Covers;
  photos: Photos;
  stops: Stops;
  edge: number;
}) {
  const art = card.sample ? covers.get(card.sample) : undefined;
  /*
    A photograph makes the round half a picture of somebody rather than a
    second record, so it is preferred and it also revives the pair in the case
    the model collapses: `artistSample` is deliberately null when the artist's
    best track is the period's best track, since the same cover twice is not a
    pair — but a photograph of them never was that cover.
  */
  const second = pictureFor(
    card.artistSample,
    covers,
    card.artist ? photos.get(card.artist) : undefined
  );
  /*
    The pictures on the right, one under the other, each beside its name on
    the left (2 Dec, Kayra, "B", made larger: the top was empty and all of it
    small): the cover over where the two colours meet, the artist's round
    picture under it, over its foot.
  */
  const big = CLOSING_COVER * unit;
  const round = CLOSING_ROUND * unit;
  const coverTop = edge * unit - CLOSING_OVER * unit;
  const roundTop = coverTop + big - 18 * unit;
  const beside = { position: 'absolute' as const, left: 0, right: big + 14 * unit };
  const t = useT();
  const look = use(Look);
  const spoken = useSpoken();
  const inHours = look.time === 'hours';
  const minutes = minutesIn(card.seconds);
  const ink = stops[0];
  const accent = fieldOf(stops, look.accent);

  return (
    <View style={styles.fromTop}>
      <View style={[styles.onField, { height: edge * unit, paddingBottom: (art ? CLOSING_OVER + 14 : 16) * unit }]}>
        {/* In hours or minutes as the recap is set, as every other card's time (2 Dec, Kayra). */}
        <FittedText numberOfLines={1} style={[styles.poster, { color: ink, fontSize: 140 * unit, lineHeight: 128 * unit, letterSpacing: -2 * unit }]}>
          {inHours ? formatDuration(card.seconds, t) : String(minutes)}
        </FittedText>
        <Text style={[styles.bandLabel, { color: ink, fontSize: 12.5 * unit, letterSpacing: 2.6 * unit }]}>
          {t.format.upper(inHours ? t.stats.cards.minutes(minutes) : `${t.stats.cards.minutesWord(minutes)} · ${formatDuration(card.seconds, t)}`)}
        </Text>
      </View>
      {art ? (
        <Image source={{ uri: art }} style={[styles.heroFlat, styles.atRight, { top: coverTop, width: big, height: big, borderRadius: 14 * unit }]} contentFit="cover" />
      ) : null}
      {second ? (
        <Image
          source={{ uri: second }}
          style={[styles.heroRound, styles.atRight, { top: roundTop, right: (big - round) / 2, width: round, height: round, borderRadius: round / 2, borderWidth: 3 * unit, borderColor: accent }]}
          contentFit="cover"
        />
      ) : null}
      {/* The two names one under the other beside the pictures, however many lines the first takes. */}
      <View style={[beside, { top: edge * unit + 14 * unit, gap: 20 * unit }]}>
        {card.track ? <Named label={t.stats.cards.mostPlayed} value={card.track} note={spoken(card.trackSeconds, 'whole')} unit={unit} accent={accent} /> : null}
        {card.artist ? <Named label={t.stats.cards.mostPlayedArtist} value={card.artist} note={spoken(card.artistSeconds, 'whole')} unit={unit} accent={accent} /> : null}
      </View>
    </View>
  );
}

function Named({ label, value, note, unit, accent }: { label: string; value: string; note: string; unit: number; accent: string }) {
  const t = useT();
  return (
    <View>
      <Text style={[styles.namedLabel, { color: accent, fontSize: 11.5 * unit, letterSpacing: 2 * unit }]}>
        {t.format.upper(label)}
      </Text>
      {/* No line height of its own: made smaller to fit, its lines kept apart at the larger size's (2 Dec). */}
      <FittedText numberOfLines={2} textBreakStrategy="balanced" style={[styles.namedValue, { textAlign: 'left', fontSize: 24 * unit }]}>
        {value}
      </FittedText>
      <Text style={[styles.leaderPlays, { fontSize: 14 * unit, marginTop: 2 * unit }]}>{note}</Text>
    </View>
  );
}

/**
 * The bright field of the figures and the last card: the card's lightest
 * colour made vivid and light, lighter still until the card's darkest reads
 * on it as writing must, so that each is the other's ink. A colourless
 * cover has no colour to make vivid, and its field came out all but white:
 * the theme's [accent] is made the field instead (3 Dec, Kayra).
 */
function fieldOf(stops: Stops, accent: string): string {
  const own = toLch(stops[2]);
  const { l, c, h } = own.c < GREY_CHROMA ? toLch(accent) : own;
  // A grey theme stays grey: a hue it does not have would be made up.
  let field = fromLch({ l: Math.max(l, 70), c: c < GREY_CHROMA ? c : Math.max(c * 1.6, 48), h });
  for (let step = 0; step < 8 && contrast(stops[0], field) < 4.5; step += 1) field = mix(field, '#ffffff', 0.2);
  return field;
}

function Heading({ heading, lead, unit }: { heading: string; lead: string; unit: number }) {
  return (
    <View style={{ marginBottom: 16 * unit }}>
      <Text style={[styles.heading, { fontSize: 27 * unit, lineHeight: 32 * unit }]}>{heading}</Text>
      {lead ? <Text style={[styles.lead, { fontSize: 14 * unit, marginTop: 4 * unit }]}>{lead}</Text> : null}
    </View>
  );
}

export const WHITE = '#ffffff';
/** The paper the opening's band is: a little warm, so that it is paper and not a hole in the card. */
export const PAPER = '#f6f3ec';
/** The card's margin at its sides, in its units. */
const PAD = 26;
/** How much of the figures' and the last card's height is their bright field: less than half, the dark under it having more to say (2 Dec, Kayra). */
const FIELD = 0.47;
/** Below this chroma a card's colour is a grey, with no hue of its own to make a field of. */
const GREY_CHROMA = 6;
const FIELD_CLOSING = 0.4;
/** The last card's cover, the artist's round picture under it, and how far the cover stands up into the bright field. */
const CLOSING_COVER = 144;
const CLOSING_ROUND = 112;
const CLOSING_OVER = 46;
/** How many quarters the golden spiral turns, and the room round the rectangle for its glow. */
const SPIRAL_TURNS = 14;
const SPIRAL_ROOM = 8;
/** The size the poster type's 1 is measured at, unseen, for how tall it stands (`Leader`). */
const FIGURE_PROBE = 100;
/** The room the time in all takes under a chart, where it is said. */
const TOTAL_ROOM = 30;
/** The albums in the figures' strip, and their size. */
const STRIP = 5;
const STRIP_SIZE = 64;
/** How much of a chart's card its leader's picture takes from the top, for five and for ten; and the size of its great 1. */
const LEADER_ART = 0.47;
const LEADER_ART_TEN = 0.34;
const ONE = 150;
const ONE_TEN = 112;
/** The wall's strength when it is set strongest (`recapSettings` WALL_STRENGTH): the toned wall at full. */
const STRONG_WALL = 0.3;

/** How the cards under it are drawn: see [RecapLook]. Read by each part that writes a time or a count. */
export const Look = createContext<RecapLook>(PLAIN_LOOK);

/** A time listened as the look says: minutes, or hours and minutes. Short beside a row, whole under a name. */
export function useSpoken(): (seconds: number, form: 'short' | 'whole') => string {
  const t = useT();
  const look = use(Look);
  return (seconds, form) =>
    look.time === 'hours'
      ? formatDuration(seconds, t)
      : form === 'short'
        ? t.stats.cards.minutesShort(minutesIn(seconds))
        : t.stats.cards.minutes(minutesIn(seconds));
}

/**
 * Where a card's heading begins and its name and period stand, as shares of
 * its height from the top and from the foot. Into the ends a story lays its
 * name and its reply box over (`STORY_TOP`, `STORY_FOOT`, 250 of 1920 each)
 * by a little, the heading up and the name down, which left the middle of the
 * card cramped between them (2 Dec, Kayra). On Kayra's phone a story's name
 * ends 7.5% of the way down it; the heading starts at 12%, which leaves room
 * for a phone that draws it lower.
 */
const HEAD_AT = 0.12;

/** The credit's box at the foot: how far it is off the edge and under the name, and the room a shorter card makes for it. */
const CREDIT_BELOW = 8;
const CREDIT_ABOVE = 20;
const CREDIT_ROOM = 44;
const NAME_AT = 0.075;

/** Where the app is to be found: the same in every language, so not one of the strings. */
const HOME = 'github.com/Kayra5138/JukeboxAndroid';

/** The app's mark, the jukebox of its themed icon (`android-icon-monochrome.png`), cut to its own edges. */
/** The size of the signature's words, where they fit. */
const SIGNED = 18;

/*
  Every quieter line is this one strength of white, which the palettes are
  measured against (see `cardPalette`). The places, the labels and the
  credit once had fainter strengths of their own, and those were the lines
  that could not be read.
*/
export const SOFT = `rgba(255,255,255,${CARD_SOFT_ALPHA})`;

export const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  shade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  wallRow: { flex: 1, flexDirection: 'row' },
  tileArt: { flex: 1 },
  cover: { backgroundColor: 'rgba(255,255,255,0.12)' },
  coverEmpty: { borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.18)' },
  signature: { alignSelf: 'stretch' },
  signed: { alignSelf: 'stretch', textAlign: 'center' },
  total: { fontWeight: '700' },
  wordmark: { color: WHITE, fontWeight: '800' },

  body: { flex: 1, justifyContent: 'center' },
  fill: { flex: 1, justifyContent: 'center' },
  /*
    From the top down, for a card whose parts stand by the picture or the
    field over it (`edge`): centred, a card with less to say than its room
    came down off the seam, and one whose parts are laid out apart from the
    rest had what was left centred under them (2 Dec, Kayra).
  */
  fromTop: { flex: 1 },
  /*
    A card with a heading: the heading at the top of the room it has, where a
    story's name leaves it (2 Dec, Kayra: in the middle with the rest it left
    the top of the card empty), and what it says centred under it.
  */
  headed: { flex: 1 },
  under: { flex: 1, justifyContent: 'center' },
  centred: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  band: { alignSelf: 'stretch', backgroundColor: PAPER },
  bandLabel: { fontWeight: '800', includeFontPadding: false },
  // The poster type has its own weight; asked for a bold one as well, Android would thicken it again.
  poster: { fontFamily: POSTER_FONT, fontWeight: 'normal', includeFontPadding: false },
  slip: { transform: [{ rotate: '-3deg' }] },
  slipText: { fontWeight: '800' },
  toned: { filter: [{ grayscale: 1 }, { contrast: 1.35 }] },

  lead: { color: SOFT, fontWeight: '500', textAlign: 'center' },
  hero: { color: WHITE, fontWeight: '800', textAlign: 'center' },
  heroWord: { color: WHITE, fontWeight: '700', textAlign: 'center' },

  heading: { color: WHITE, fontWeight: '800' },

  rows: { justifyContent: 'center' },
  rank: { flexDirection: 'row', alignItems: 'center' },
  rankLabel: { color: WHITE, fontWeight: '600' },
  rankDetail: { color: SOFT, marginTop: 1 },
  counts: { alignItems: 'flex-end' },
  minutes: { color: WHITE, fontWeight: '700', fontVariant: ['tabular-nums'] },
  plays: { color: SOFT, fontWeight: '600', fontVariant: ['tabular-nums'] },

  // Its own height and no more, so that the heading and the dial are centred on the card together, as every other card's are.
  dialWrap: { alignItems: 'center' },
  spoke: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.5)' },
  disc: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.3)' },
  groove: { position: 'absolute', borderColor: 'rgba(255,255,255,0.1)' },
  centredText: { textAlign: 'center', alignSelf: 'stretch' },
  field: { position: 'absolute', left: 0, right: 0, top: 0 },
  // What stands on the field, from its foot up.
  onField: { justifyContent: 'flex-end' },
  figures: { flexDirection: 'row', flexWrap: 'wrap' },
  strip: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', transform: [{ rotate: '-4deg' }] },
  atRight: { position: 'absolute', right: 0 },
  podium: { flexDirection: 'row', alignItems: 'flex-end' },
  podiumStep: { alignItems: 'center' },
  // The smaller podium, narrower than the one over it.
  lesser: { alignSelf: 'center', width: '76%' },
  stepName: { color: WHITE, fontWeight: '800', textAlign: 'center', alignSelf: 'stretch' },
  step: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-start' },
  goldenTile: { position: 'absolute', overflow: 'hidden', justifyContent: 'flex-end' },
  figure: { width: '50%', paddingRight: 8 },
  dialFace: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.14)' },
  dialMark: { position: 'absolute', color: SOFT, textAlign: 'center' },


  closingTime: { color: WHITE, fontWeight: '800', textAlign: 'center' },

  // The great 1 and what is beside it standing on one line, its foot.
  leader: { flexDirection: 'row', alignItems: 'flex-end' },
  // Lines as tall as their letters, so that where the capitals and the feet are is where the measures say.
  tight: { includeFontPadding: false },
  unseenFigure: { position: 'absolute', opacity: 0, left: 0, top: 0 },
  figureOver: { position: 'absolute', left: 0, includeFontPadding: false },
  leaderArt: { position: 'absolute', left: 0, right: 0, top: 0 },
  leaderPlace: { fontWeight: '800' },
  leaderLabel: { color: WHITE, fontWeight: '800', marginTop: 3 },
  leaderPlays: { color: SOFT, fontWeight: '600' },

  /*
    The artist's cover is round and set behind and to the side of the track's,
    which is square — two squares of the same size read as a mistake, and the
    overlap is what makes them a pair rather than a row.
  */
  // Bottoms aligned, so the round one sits into the corner of the square.
  heroFlat: { backgroundColor: 'rgba(255,255,255,0.12)' },
  heroRound: { backgroundColor: 'rgba(255,255,255,0.12)', borderColor: 'rgba(255,255,255,0.45)' },
  /*
    Bottom left, under everything, quiet enough to read past and dark enough to
    read. Wraps rather than truncating: an attribution cut off in the middle of
    a name is not an attribution.
  */
  creditBox: { position: 'absolute', justifyContent: 'flex-end' },
  credit: { color: SOFT, fontWeight: '500', textAlign: 'center' },
  home: { position: 'absolute', color: SOFT, fontWeight: '600', textAlign: 'center', letterSpacing: 0.3 },
  namedLabel: { color: SOFT, fontWeight: '700' },
  namedValue: { color: WHITE, fontWeight: '700', textAlign: 'center', marginTop: 4 },
});
