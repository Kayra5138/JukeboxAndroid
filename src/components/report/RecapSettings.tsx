import { useMemo, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Segmented } from '../Segmented';
import { FadingScroll } from '../FadingScroll';
import { LinkRow, SwitchRow, useRows } from '../settings/rows';
import { Button, TextButton } from '../Button';
import { ConfirmSheet } from '../ConfirmSheet';
import { TextPrompt } from '../TextPrompt';
import { useT } from '../../lib/i18n/index';
import {
  recapBackdrop,
  recapColours,
  recapDate,
  recapHome,
  recapMinutes,
  recapName,
  recapPhotos,
  recapPlays,
  recapTotals,
  recapCompare,
  recapDaily,
  recapRank,
  recapRows,
  recapSize,
  recapTapes,
  recapTime,
  recapWall,
  recapCards,
  useRecapCards,
  hideArtist,
  hideSong,
  resetRecapChoices,
  setRecapHeading,
  showArtist,
  showSong,
  useRecapHeadings,
  useRecapHiddenList,
} from '../../lib/stats/recapSettings';
import { HEADED, headingOf, type Headed } from '../../lib/stats/report';
import { MORE_CARDS, type MoreCard } from '../../lib/stats/recapMore';
import { hideMatches } from '../../lib/stats/hideSearch';
import { useLibraryTracks } from '../../lib/library/useLibrary';
import { SearchField } from '../SearchField';
import { PAGE, SPACE } from '../../lib/theme/measures';

/**
 * The recap's own choices, under the pencil beside its cards (2 Dec, Kayra):
 * what is chosen here holds for every card, and the cards above are drawn
 * again as it is chosen.
 */
export function RecapSettings() {
  const t = useT();
  const styles = useRows();
  const said = t.stats.customize;
  const rank = recapRank.useChoice();
  const rows = recapRows.useChoice();
  const time = recapTime.useChoice();
  const plays = recapPlays.useOn();
  const totals = recapTotals.useOn();
  const compare = recapCompare.useOn();
  const daily = recapDaily.useOn();
  const minutesShown = recapMinutes.useOn();
  const wall = recapWall.useChoice();
  const colours = recapColours.useChoice();
  const backdrop = recapBackdrop.useChoice();
  const size = recapSize.useChoice();
  const tapes = recapTapes.useOn();
  const photos = recapPhotos.useOn();
  const name = recapName.useOn();
  const date = recapDate.useOn();
  const home = recapHome.useOn();
  const cardsOn = useRecapCards();
  const headings = useRecapHeadings();
  const hidden = useRecapHiddenList();
  // Looked for and added (2 Dec, Kayra): songs and artists of the whole library, in one place.
  const library = useLibraryTracks();
  const [looking, setLooking] = useState('');
  const found = useMemo(
    () => hideMatches(looking, library, { songs: hidden.songs.map((song) => song.id), artists: hidden.artists }),
    [looking, library, hidden]
  );
  /** Whether putting every choice back is being asked about. */
  const [resetting, setResetting] = useState(false);
  /** The card whose heading is being written, while it is. */
  const [writing, setWriting] = useState<Headed | null>(null);

  return (
    <Inline
      sheets={
        // A page in the card, as everything opened from it is.
        <TextPrompt
          page
          visible={writing != null}
          heading={said.headings}
          hint={said.headingHint}
          placeholder={writing ? headingOf(writing, t) : ''}
          initial={writing ? (headings[writing] ?? '') : ''}
          optional
          onSubmit={(text) => {
            if (writing) setRecapHeading(writing, text);
            setWriting(null);
          }}
          onClose={() => setWriting(null)}
        />
      }>
      {/* How the cards look first, what they say after (3 Dec, Kayra). */}
      <Text accessibilityRole="header" style={styles.section}>
        {t.format.upper(said.look)}
      </Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.title}>{said.colours}</Text>
          <Segmented
            role="radio"
            accessibilityLabel={said.colours}
            options={[
              { value: 'cover', label: said.coloursCover },
              { value: 'palette', label: said.coloursPalette },
              { value: 'theme', label: said.coloursTheme },
            ]}
            value={colours}
            onChange={recapColours.set}
          />
        </View>
        <View style={styles.rule} />
        <View style={styles.row}>
          <Text style={styles.title}>{said.backdrop}</Text>
          {/* Four now, and longer words in some languages than fit across: they run sideways rather than shrink. */}
          <Segmented
            role="radio"
            scrolls
            accessibilityLabel={said.backdrop}
            options={[
              { value: 'gradient', label: said.backdropGradient },
              { value: 'stripes', label: said.backdropStripes },
              { value: 'grooves', label: said.backdropGrooves },
              { value: 'wave', label: said.backdropWave },
              { value: 'shapes', label: said.backdropShapes },
              { value: 'dots', label: said.backdropDots },
              { value: 'blurred', label: said.backdropBlurred },
            ]}
            value={backdrop}
            onChange={recapBackdrop.set}
          />
          <Text style={styles.muted}>{said.backdropNote}</Text>
        </View>
        <View style={styles.rule} />
        <View style={styles.row}>
          <Text style={styles.title}>{said.wall}</Text>
          <Segmented
            role="radio"
            accessibilityLabel={said.wall}
            options={[
              { value: 'off', label: said.wallOff },
              { value: 'faint', label: said.wallFaint },
              { value: 'normal', label: said.wallNormal },
              { value: 'strong', label: said.wallStrong },
            ]}
            value={wall}
            onChange={recapWall.set}
          />
        </View>
        <View style={styles.rule} />
        <SwitchRow title={said.photos} hint={said.photosNote} value={photos} onChange={recapPhotos.set} />
      </View>

      <Text accessibilityRole="header" style={[styles.section, styles.sectionAfter]}>
        {t.format.upper(said.content)}
      </Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.title}>{said.rank}</Text>
          <Segmented
            role="radio"
            accessibilityLabel={said.rank}
            options={[
              { value: 'time', label: said.rankTime },
              { value: 'plays', label: said.rankPlays },
            ]}
            value={rank}
            onChange={recapRank.set}
          />
        </View>
        <View style={styles.rule} />
        <View style={styles.row}>
          <Text style={styles.title}>{said.rows}</Text>
          <Segmented
            role="radio"
            accessibilityLabel={said.rows}
            options={[
              { value: '5', label: said.five },
              { value: '10', label: said.ten },
            ]}
            value={rows}
            onChange={recapRows.set}
          />
        </View>
        <View style={styles.rule} />
        <View style={styles.row}>
          <Text style={styles.title}>{said.time}</Text>
          <Segmented
            role="radio"
            accessibilityLabel={said.time}
            options={[
              { value: 'minutes', label: said.minutes },
              { value: 'hours', label: said.hours },
            ]}
            value={time}
            onChange={recapTime.set}
          />
        </View>
        <View style={styles.rule} />
        <SwitchRow title={said.minutesOnRows} hint={said.minutesNote} value={minutesShown} onChange={recapMinutes.set} />
        <View style={styles.rule} />
        <SwitchRow title={said.plays} hint={said.playsNote} value={plays} onChange={recapPlays.set} />
        <View style={styles.rule} />
        <SwitchRow title={said.totals} hint={said.totalsNote} value={totals} onChange={recapTotals.set} />
        <View style={styles.rule} />
        <SwitchRow title={said.compare} hint={said.compareNote} value={compare} onChange={recapCompare.set} />
        <View style={styles.rule} />
        <SwitchRow title={said.daily} hint={said.dailyNote} value={daily} onChange={recapDaily.set} />
      </View>

      {/* The later cards, one switch each (2 Dec, Kayra): on as the recap comes, each shown only where it has something to say. */}
      <Text accessibilityRole="header" style={[styles.section, styles.sectionAfter]}>
        {t.format.upper(said.cards)}
      </Text>
      <View style={styles.card}>
        {MORE_CARDS.map((card, index) => (
          <View key={card}>
            {index > 0 ? <View style={styles.rule} /> : null}
            <SwitchRow title={cardTitle(card, said)} value={cardsOn[card]} onChange={recapCards[card].set} />
          </View>
        ))}
      </View>
      <Text style={styles.aside}>{said.cardsNote}</Text>

      <Text accessibilityRole="header" style={[styles.section, styles.sectionAfter]}>
        {t.format.upper(said.hidden)}
      </Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <SearchField value={looking} onChangeText={setLooking} placeholder={said.findToHide} accessibilityLabel={said.findToHide} />
        </View>
        {found.map((match) =>
          match.kind === 'artist' ? (
            <Choice
              key={`a-${match.name}`}
              title={match.name}
              detail={said.anArtist}
              action={said.hide}
              onPress={() => {
                hideArtist(match.name);
                setLooking('');
              }}
            />
          ) : (
            <Choice
              key={`s-${match.id}`}
              title={match.title}
              detail={match.artist}
              action={said.hide}
              onPress={() => {
                hideSong({ id: match.id, title: match.title, artist: match.artist });
                setLooking('');
              }}
            />
          )
        )}
        {hidden.songs.length + hidden.artists.length > 0 ? <View style={styles.rule} /> : null}
        {hidden.artists.map((name) => (
          <Choice key={`ha-${name}`} title={name} detail={said.anArtist} action={said.show} onPress={() => showArtist(name)} />
        ))}
        {hidden.songs.map((song) => (
          <Choice key={`hs-${song.id}`} title={song.title} detail={song.artist} action={said.show} onPress={() => showSong(song.id)} />
        ))}
      </View>
      <Text style={styles.aside}>{said.hiddenNote}</Text>

      <Text accessibilityRole="header" style={[styles.section, styles.sectionAfter]}>
        {t.format.upper(said.words)}
      </Text>
      <View style={styles.card}>
        {HEADED.map((card) => (
          <View key={card}>
            <LinkRow title={headingOf(card, t)} value={headings[card] ?? null} onPress={() => setWriting(card)} />
            <View style={styles.rule} />
          </View>
        ))}
        <SwitchRow title={said.name} value={name} onChange={recapName.set} />
        <View style={styles.rule} />
        <SwitchRow title={said.date} value={date} onChange={recapDate.set} />
        <View style={styles.rule} />
        <SwitchRow title={said.home} value={home} onChange={recapHome.set} />
      </View>

      <Text accessibilityRole="header" style={[styles.section, styles.sectionAfter]}>
        {t.format.upper(said.size)}
      </Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <Segmented
            role="radio"
            scrolls
            accessibilityLabel={said.size}
            options={[
              { value: 'story', label: said.sizeStory },
              { value: 'post', label: said.sizePost },
              { value: 'square', label: said.sizeSquare },
            ]}
            value={size}
            onChange={recapSize.set}
          />
        </View>
      </View>

      <Text accessibilityRole="header" style={[styles.section, styles.sectionAfter]}>
        {t.format.upper(said.tapes)}
      </Text>
      <View style={styles.card}>
        <SwitchRow title={said.tapesCards} hint={said.tapesNote} value={tapes} onChange={recapTapes.set} />
      </View>

      {/* Everything back as it comes (2 Dec, Kayra), asked first: a page of choices made is a page to make again. */}
      <View style={styles.sectionAfter}>
        <Button kind="secondary" label={said.reset} onPress={() => setResetting(true)} />
      </View>
      <ConfirmSheet
        visible={resetting}
        title={said.resetAsk}
        body={said.resetNote}
        confirmLabel={said.resetYes}
        onConfirm={() => {
          resetRecapChoices();
          setResetting(false);
        }}
        onCancel={() => setResetting(false)}
      />
    </Inline>
  );
}

/** What a later card is called on the page: what it is, not its heading, which may be written over. */
function cardTitle(card: MoreCard, said: ReturnType<typeof useT>['stats']['customize']): string {
  return {
    first: said.cardFirst,
    obsession: said.cardObsession,
    newFaces: said.cardNewFaces,
    album: said.cardAlbum,
    months: said.cardMonths,
    listener: said.cardListener,
  }[card];
}

/** A song or an artist, and the one thing to do with it here: hide it, or show it again. */
function Choice({ title, detail, action, onPress }: { title: string; detail?: string | null; action: string; onPress: () => void }) {
  const styles = useRows();
  return (
    <View style={styles.row}>
      <View style={styles.line}>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={styles.title}>
            {title}
          </Text>
          {detail ? (
            <Text numberOfLines={1} style={styles.muted}>
              {detail}
            </Text>
          ) : null}
        </View>
        <TextButton label={action} accessibilityLabel={`${action}: ${title}`} onPress={onPress} />
      </View>
    </View>
  );
}

/**
 * Where the choices are drawn: in the recap's own page, under its cards, and
 * not as a card over them (2 Dec, Kayra), so that what is chosen is seen on
 * the cards as it is chosen. A scroll of its own, at the page's margins.
 */
function Inline({ sheets, children }: { sheets: ReactNode; children: ReactNode }) {
  return (
    <>
      <FadingScroll contentContainerStyle={INLINE}>{children}</FadingScroll>
      {sheets}
    </>
  );
}

const INLINE = { paddingHorizontal: PAGE.side, paddingTop: SPACE.m, paddingBottom: SPACE.m };
