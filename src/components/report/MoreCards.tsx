import { use } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FittedText } from '../FittedText';
import { Image } from '../Picture';

import { useT } from '../../lib/i18n/index';
import { narrowMonth } from '../../lib/stats/period';
import { pictureFor, type Covers, type Photos } from '../../lib/stats/photos';
import type { ReportCard } from '../../lib/stats/report';
import { ROUND } from '../../lib/theme/measures';
import { accentOn, Cover, inkOn, Look, PAPER, SOFT, styles, useSpoken, WHITE, type Stops } from './ReportCards';
import { LISTENER_ACCENTS } from '../../lib/stats/cardPalette';
import { ListenerEmblem } from './ListenerEmblem';

/*
  The recap's later cards (2 Dec, Kayra, from the previews): the first song,
  the obsession, the new faces, the album, the months and the listening type.
  In the recap's poster style as the others are: the heading small and spaced
  in the card's accent over the middle, large covers, the numbers in the
  poster type, the writing white; the card's frame draws its ground.

  Everything here is in the card's units (`unit`, a 360th of a story's width),
  and what is borrowed from `ReportCards` is only read while drawing: the two
  files import each other, so nothing of the other's is touched as either is
  first loaded.
*/

type Of<K extends ReportCard['kind']> = Extract<ReportCard, { kind: K }>;

/**
 * A card's heading as the podium's, the sounds' and the hours' are: small,
 * spaced capitals in the card's accent over the middle (2 Dec, Kayra).
 */
function CentredHeading({ text, unit, accent }: { text: string; unit: number; accent: string }) {
  const t = useT();
  return (
    <Text numberOfLines={1} style={[styles.bandLabel, styles.centredText, { color: accent, fontSize: 11 * unit, letterSpacing: 2.5 * unit }]}>
      {t.format.upper(text)}
    </Text>
  );
}

/** A song's name large and its artist under it, centred, the name never cut: smaller where two lines are not enough. */
function SongName({ title, artist, unit, top }: { title: string; artist: string | null; unit: number; top: number }) {
  return (
    <>
      <FittedText numberOfLines={2} textBreakStrategy="balanced" style={[styles.namedValue, more.wide, { fontSize: 22 * unit, marginTop: top * unit }]}>
        {title}
      </FittedText>
      {artist ? (
        <Text numberOfLines={1} style={[styles.lead, { fontSize: 13.5 * unit, marginTop: 2 * unit }]}>
          {artist}
        </Text>
      ) : null}
    </>
  );
}

/** A cover drawn large, square with soft corners, or an empty square of the same size where there is none. */
function BigCover({ uri, size, unit }: { uri: string | undefined; size: number; unit: number }) {
  const shape = { width: size * unit, height: size * unit, borderRadius: 14 * unit };
  return uri ? (
    <Image source={{ uri }} style={[styles.heroFlat, shape]} contentFit="cover" />
  ) : (
    <View style={[styles.cover, styles.coverEmpty, shape]} />
  );
}

/**
 * How the period began (2 Dec, Kayra): its first song as a polaroid, the
 * cover in a white frame a little turned, the day and the time it was played
 * written in the frame under the picture; its name under that, and on one
 * line the song it ended with and the day.
 */
export function FirstSong({ card, unit, covers, stops }: { card: Of<'first'>; unit: number; covers: Covers; stops: Stops }) {
  const t = useT();
  const accent = accentOn(stops);
  const ink = inkOn(stops);
  const art = covers.get(card.song.id);
  const picture = POLAROID * unit;
  return (
    <View style={styles.headed}>
      <CentredHeading text={card.heading} unit={unit} accent={accent} />
      <View style={[styles.under, more.middle]}>
        <View style={[more.polaroid, { backgroundColor: PAPER, padding: 12 * unit, paddingBottom: 0, borderRadius: 3 * unit }]}>
          {art ? (
            <Image source={{ uri: art }} style={{ width: picture, height: picture }} contentFit="cover" />
          ) : (
            <View style={[more.blank, { width: picture, height: picture }]} />
          )}
          {/* Written on the frame, in the card's darkest colour, as a date is on the white under a photograph. */}
          <Text numberOfLines={1} style={[styles.poster, more.written, { color: ink, fontSize: 19 * unit, lineHeight: 44 * unit, letterSpacing: 0.6 * unit }]}>
            {t.format.dateTime(new Date(card.at))}
          </Text>
        </View>
        <SongName title={card.song.title} artist={card.song.artist} unit={unit} top={26} />
        {card.last ? (
          <Text numberOfLines={2} style={[styles.lead, more.wide, { fontSize: 12.5 * unit, marginTop: 16 * unit }]}>
            {t.stats.cards.endedWith(card.last.title, t.stats.chart.date(new Date(card.last.at)))}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/**
 * The song played most in one day (2 Dec, Kayra): its cover, how many times
 * as a great figure in the poster type, its name, and the day said in a
 * sentence.
 */
export function Obsession({ card, unit, covers, stops }: { card: Of<'obsession'>; unit: number; covers: Covers; stops: Stops }) {
  const t = useT();
  const accent = accentOn(stops);
  return (
    <View style={styles.headed}>
      <CentredHeading text={card.heading} unit={unit} accent={accent} />
      <View style={[styles.under, more.middle]}>
        <BigCover uri={covers.get(card.song.id)} size={OBSESSION_COVER} unit={unit} />
        <Text style={[styles.poster, styles.centredText, { color: accent, fontSize: 116 * unit, lineHeight: 102 * unit, marginTop: 10 * unit }]}>
          {`${card.count}×`}
        </Text>
        <SongName title={card.song.title} artist={card.song.artist} unit={unit} top={6} />
        {/* Two sentences, each on its own line or lines, the second never run on from the first (3 Dec, Kayra). */}
        <Text style={[styles.lead, more.said, more.wide, { color: WHITE, fontSize: 14 * unit, lineHeight: 19 * unit, marginTop: 14 * unit }]} textBreakStrategy="balanced">
          {t.stats.cards.obsessionLine(t.stats.chart.date(new Date(card.day)), card.count)}
        </Text>
        <Text style={[styles.lead, more.said, more.wide, { color: WHITE, fontSize: 14 * unit, lineHeight: 19 * unit }]}>
          {t.stats.cards.obsessionOneDay}
        </Text>
      </View>
    </View>
  );
}

/**
 * The artists heard for the first time (2 Dec, Kayra): how many, as a great
 * figure, and the one of them listened to longest, round, with their time.
 */
export function NewFaces({ card, unit, covers, photos, stops }: { card: Of<'newFaces'>; unit: number; covers: Covers; photos: Photos; stops: Stops }) {
  const t = useT();
  const spoken = useSpoken();
  const accent = accentOn(stops);
  const stuck = card.stuck;
  const art = stuck ? pictureFor(stuck.sample, covers, photos.get(stuck.name)) : undefined;
  const round = STUCK_ROUND * unit;
  return (
    <View style={styles.headed}>
      <CentredHeading text={card.heading} unit={unit} accent={accent} />
      <View style={[styles.under, more.middle]}>
        <FittedText numberOfLines={1} style={[styles.poster, styles.centredText, { color: accent, fontSize: 150 * unit, lineHeight: 134 * unit, letterSpacing: -2 * unit }]}>
          {String(card.count)}
        </FittedText>
        <FittedText numberOfLines={2} textBreakStrategy="balanced" style={[styles.bandLabel, styles.centredText, { color: WHITE, fontSize: 12.5 * unit, lineHeight: 17 * unit, letterSpacing: 2.2 * unit }]}>
          {t.format.upper(t.stats.cards.newFacesWord(card.count))}
        </FittedText>
        {stuck ? (
          <>
            <Text numberOfLines={1} style={[styles.bandLabel, styles.centredText, { color: accent, fontSize: 11 * unit, letterSpacing: 2.5 * unit, marginTop: 34 * unit }]}>
              {t.format.upper(t.stats.cards.stuck)}
            </Text>
            <View style={{ width: round, height: round, borderRadius: round / 2, borderWidth: 3 * unit, borderColor: accent, overflow: 'hidden', marginTop: 12 * unit }}>
              {art ? <Image source={{ uri: art }} style={styles.shade} contentFit="cover" contentPosition="top" /> : <View style={[styles.shade, styles.coverEmpty]} />}
            </View>
            <SongName title={stuck.name} artist={null} unit={unit} top={10} />
            <Text style={[styles.leaderPlays, { fontSize: 14 * unit, marginTop: 2 * unit }]}>{spoken(stuck.seconds, 'whole')}</Text>
          </>
        ) : null}
      </View>
    </View>
  );
}

/**
 * The record listened to longest (2 Dec, Kayra): its cover large, its name,
 * who it is by and how long, and the next ones small in a row under it.
 */
export function Album({ card, unit, covers, stops }: { card: Of<'album'>; unit: number; covers: Covers; stops: Stops }) {
  const spoken = useSpoken();
  const accent = accentOn(stops);
  const said = [card.artist, spoken(card.seconds, 'whole')].filter(Boolean).join(' · ');
  return (
    <View style={styles.headed}>
      <CentredHeading text={card.heading} unit={unit} accent={accent} />
      <View style={[styles.under, more.middle]}>
        <BigCover uri={covers.get(card.sample)} size={ALBUM_COVER} unit={unit} />
        <FittedText numberOfLines={2} textBreakStrategy="balanced" style={[styles.namedValue, more.wide, { fontSize: 24 * unit, marginTop: 20 * unit }]}>
          {card.name}
        </FittedText>
        <Text numberOfLines={1} style={[styles.lead, { fontSize: 13.5 * unit, marginTop: 2 * unit }]}>
          {said}
        </Text>
        {card.rest.length > 0 ? (
          <View style={[more.row, { gap: 10 * unit, marginTop: 24 * unit }]}>
            {card.rest.map((album) => (
              <Cover key={album.key} uri={covers.get(album.sample)} size={REST_COVER * unit} round={false} />
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/**
 * The year a month at a time (2 Dec, Kayra): twelve columns of the time
 * listened, the busiest in the accent, said under them in words, and that
 * month's song with its cover.
 */
export function MonthByMonth({ card, unit, covers, stops }: { card: Of<'months'>; unit: number; covers: Covers; stops: Stops }) {
  const t = useT();
  const spoken = useSpoken();
  const accent = accentOn(stops);
  const most = Math.max(1, ...card.months.map((month) => month.seconds));
  const peak = card.months[card.peak]!;
  const peakName = t.stats.chart.monthName(new Date(peak.start));
  const tall = CHART_HEIGHT * unit;
  return (
    <View style={styles.headed}>
      <CentredHeading text={card.heading} unit={unit} accent={accent} />
      <View style={styles.under}>
        <View style={[more.chart, { height: tall + 18 * unit, gap: 5 * unit }]}>
          {card.months.map((month, index) => {
            const peaked = index === card.peak;
            /*
              The month the period is still in has only what has been heard so
              far, shown fainter and with three dots over it for the rest of
              it; the months after it, still to come, are a dot where a column
              will be (3 Dec, Kayra: the recap can be asked for before the year
              is out, and December looked like a month of nothing). The dots
              say it; no words under the chart (3 Dec, Kayra).
            */
            const going = index === card.going;
            const ahead = card.going != null && index > card.going;
            return (
              <View key={month.start} style={more.column}>
                {going ? (
                  <Text style={[styles.bandLabel, { color: peaked ? accent : SOFT, fontSize: 12 * unit, lineHeight: 12 * unit, letterSpacing: 1 * unit, marginBottom: 3 * unit }]}>
                    •••
                  </Text>
                ) : null}
                {ahead ? (
                  <View style={{ width: 4 * unit, height: 4 * unit, borderRadius: 2 * unit, backgroundColor: EMPTY_BAR }} />
                ) : (
                  // A stub for an empty month, so the twelve still read as a year.
                  <View
                    style={{
                      alignSelf: 'stretch',
                      height: Math.max(3 * unit, (month.seconds / most) * tall),
                      borderTopLeftRadius: 4 * unit,
                      borderTopRightRadius: 4 * unit,
                      backgroundColor: peaked ? accent : EMPTY_BAR,
                      opacity: going ? GOING_FAINT : 1,
                    }}
                  />
                )}
                <Text numberOfLines={1} style={[styles.bandLabel, { color: peaked ? accent : SOFT, fontSize: 9.5 * unit, lineHeight: 13 * unit, marginTop: 5 * unit }]}>
                  {narrowMonth(t.format.monthsShort[new Date(month.start).getMonth()]!)}
                </Text>
              </View>
            );
          })}
        </View>
        <Text style={[styles.namedValue, { fontSize: 16 * unit, lineHeight: 21 * unit, marginTop: 20 * unit }]}>
          {breakingAfterColon(t.stats.cards.biggestMonth(peakName, spoken(peak.seconds, 'whole')))}
        </Text>
        {card.song ? (
          <View style={[styles.rank, { gap: 12 * unit, marginTop: 24 * unit }]}>
            <Cover uri={covers.get(card.song.id)} size={MONTH_COVER * unit} round={false} />
            <View style={styles.fill}>
              <Text numberOfLines={1} style={[styles.bandLabel, { color: accent, fontSize: 10 * unit, letterSpacing: 2 * unit }]}>
                {t.format.upper(t.stats.cards.mostIn(peakName))}
              </Text>
              <FittedText numberOfLines={1} style={[styles.rankLabel, { fontSize: 16 * unit, marginTop: 3 * unit }]}>
                {card.song.title}
              </FittedText>
              {card.song.artist ? (
                <Text numberOfLines={1} style={[styles.rankDetail, { fontSize: 12 * unit }]}>
                  {card.song.artist}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/**
 * What kind of listener the period makes (2 Dec, Kayra): the kind's name in
 * the poster type, a line on why, and the three measures that say so as
 * chips, its own filled in the accent.
 */
export function Listener({ card, unit, stops, covers, photos }: { card: Of<'listener'>; unit: number; stops: Stops; covers: Covers; photos: Photos }) {
  const t = useT();
  const look = use(Look);
  // Its own accent with its own colours; the theme's, with the theme's.
  const accent = typeof look.colours === 'string' ? (LISTENER_ACCENTS[card.type] ?? accentOn(stops)) : accentOn(stops);
  const ink = inkOn(stops);
  const kind = t.stats.cards.listeners[card.type];
  return (
    <View style={styles.headed}>
      <CentredHeading text={card.heading} unit={unit} accent={accent} />
      {/* From under the heading down, not centred: a long name and its picture rose over the heading (3 Dec, Kayra). */}
      <View style={[styles.fromTop, more.middle, { marginTop: 14 * unit }]}>
        {/* Its picture, with something of the period's own in it (3 Dec, Kayra: the card was all words). */}
        <ListenerEmblem
          type={card.type}
          pictures={card.pictures}
          covers={covers}
          photos={photos}
          unit={unit}
          accent={accent}
          ground={stops[0]}
          times={card.times}
          share={card.chips.find((chip) => chip.measure === 'finished')?.share ?? 1}
        />
        <FittedText numberOfLines={2} textBreakStrategy="balanced" style={[styles.poster, styles.centredText, { color: accent, fontSize: 60 * unit, lineHeight: 56 * unit, marginTop: 14 * unit }]}>
          {t.format.upper(kind.name)}
        </FittedText>
        <Text style={[styles.namedValue, more.wide, { fontSize: 15 * unit, lineHeight: 20 * unit, marginTop: 10 * unit }]}>{kind.line}</Text>
        <View style={[more.chips, { gap: 8 * unit, marginTop: 18 * unit }]}>
          {card.chips.map((chip, index) => (
            <View
              key={chip.measure}
              style={[
                more.chip,
                { borderColor: accent, borderWidth: 1.5 * unit, paddingHorizontal: 12 * unit, paddingVertical: 6 * unit },
                index === 0 && { backgroundColor: accent },
              ]}>
              <Text numberOfLines={1} style={[styles.bandLabel, { color: index === 0 ? ink : WHITE, fontSize: 12.5 * unit, lineHeight: 17 * unit }]}>
                {t.stats.cards.listenerChips[chip.measure](t.format.percent(Math.round(chip.share * 100)))}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

/**
 * [text] that may go onto a second line only after its colon, every other
 * space in it one that does not break (3 Dec, Kayra: "Your biggest month:
 * November, 1847 / minutes" broke anywhere but where the sentence does).
 * On one line where it fits. Every language says this one with a colon.
 */
function breakingAfterColon(text: string): string {
  const at = text.search(/[:：]/);
  if (at < 0) return text;
  const keep = (part: string) => part.replace(/ /g, '\u00a0');
  // A space after the colon is where it breaks; a full-width colon has none, and is given a place to break without one.
  const rest = text.slice(at + 1);
  return `${keep(text.slice(0, at + 1))}${rest.startsWith(' ') ? ' ' : '\u200b'}${keep(rest.trimStart())}`;
}

/** The first song's picture, in the card's units, and the sizes of the other covers. */
const POLAROID = 196;
const OBSESSION_COVER = 150;
const ALBUM_COVER = 206;
const REST_COVER = 50;
const MONTH_COVER = 60;
const STUCK_ROUND = 104;
/** How faint the column of a month still going is: only part of it heard yet. */
const GOING_FAINT = 0.55;
/** How tall the months' tallest column is. */
const CHART_HEIGHT = 170;
/** A month that was not the busiest: white let partly through, as the hours' spokes are. */
const EMPTY_BAR = 'rgba(255,255,255,0.32)';

const more = StyleSheet.create({
  middle: { alignItems: 'center' },
  wide: { alignSelf: 'stretch', textAlign: 'center' },
  said: { fontWeight: '700' },
  // A polaroid, a little turned, its foot the wider margin the date is written on; the paper's colour given where it is drawn.
  polaroid: { transform: [{ rotate: '-4deg' }] },
  written: { textAlign: 'center', includeFontPadding: false },
  blank: { backgroundColor: 'rgba(0,0,0,0.12)' },
  row: { flexDirection: 'row', justifyContent: 'center' },
  chart: { flexDirection: 'row', alignItems: 'flex-end' },
  column: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  chip: { borderRadius: ROUND },
});
