import { memo, useState, useSyncExternalStore } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Artwork } from '../Artwork';
import { Button } from '../Button';
import { BackIcon, OrderIcon, PlayIcon, SortIcon } from '../Icons';
import { LabelButton, VALUE_SIGN } from '../LabelButton';
import { MediaRow } from '../MediaRow';
import { Pressable } from '../Pressable';
import { ScreenState } from '../ScreenState';
import { SearchField } from '../SearchField';
import { Chip } from '../Segmented';
import { toggleInCrate, useCrate, usePlayedThisSet } from '../../lib/dj/crate';
import type { Side } from '../../lib/dj/native';
import { useSavedBpms } from '../../lib/dj/saved';
import { useDeck, useLeadSide } from '../../lib/dj/status';
import { syncShare } from '../../lib/dj/sync';
import { tempoOf, useFoundKeys, useFoundTempos, useScanned } from '../../lib/dj/tempos';
import { camelotLabel, inKey, keyDistance } from '../../lib/dj/keys';
import { autoListTrackIds } from '../../lib/db/autoLists';
import { playlist, playlists, playlistTrackIds } from '../../lib/db/playlists';
import { useT } from '../../lib/i18n';
import { smartListTracks } from '../../lib/lists/smartLive';
import { useTrackArtwork } from '../../lib/media/artwork';
import type { EnrichedTrack } from '../../lib/media/merge';
import { search } from '../../lib/media/search';
import { sortTracks } from '../../lib/media/sort';
import { favorites } from '../../lib/playlists/favorites';
import { formatRemaining } from '../../lib/player/sleep';
import { isTape } from '../../lib/tapes/tape';
import { makeStyles, useColours } from '../../lib/theme';
import { PAGE, ROW_COVER_COMPACT, SPACE, TYPE } from '../../lib/theme/measures';
import { createStore } from '../../lib/ui/store';
import { tell } from '../../lib/ui/undo';
import { CLIP_SUBVIEWS, LIST_WINDOW } from '../../lib/ui/lists';

/** Where the songs come from, down the side (8 Dec, Kayra). */
const SOURCES = ['suggested', 'crate', 'allSongs', 'favorites', 'myLists', 'mostPlayed', 'recentlyAdded', 'genres', 'artists', 'folders', 'playedSet'] as const;
type Source = (typeof SOURCES)[number];

/** The sources that are first a list of groups, a group then its songs. */
const GROUPED: ReadonlySet<Source> = new Set(['myLists', 'genres', 'artists', 'folders']);

/** The orders the songs can be put in: the source's own (the crate's as gathered, a list's as made), by name, by when they came, by tempo. */
const ORDERS = ['own', 'name', 'added', 'bpm'] as const;
type Order = (typeof ORDERS)[number];

/** No listening history is asked for: no order here needs it. */
const NOTHING_PLAYED: ReadonlyMap<string, number> = new Map();

const NAMES = ['A', 'B'] as const;

/** The column of sources down the side: room for the longest of their names in a few languages. */
const SOURCES_WIDTH = 170;

type Group = { key: string; name: string; count: number };
type Place = { source: Source; group: Group | null; order: Order; fits: Side | null; inKey: boolean };

/** Where the chooser was left, so that it opens there again: the source, the group in it, the order and what is let through. */
const place = createStore<Place>({ source: 'allSongs', group: null, order: 'own', fits: null, inKey: false });

/**
 * Every song, and no tape, to put on a deck (8 Dec, Kayra: quickly, and the
 * whole library within reach). Down the side where they come from: the
 * songs that go with the deck that leads in tempo and key, the crate, all
 * of them, Favorites, the lists, the most played and the newest,
 * by genre, artist or folder, and what has been played this set; across the
 * top a search, an order (by tempo among them), and "goes with A" or "with
 * B", which lets through only the songs Sync could keep to that deck, and
 * "in key", only those in a key that goes with it. Each
 * song with its tempo, green where it goes with the deck that leads, and at
 * its end a play button for each deck; held, it goes into the crate or out.
 *
 * Kept drawn while it is shut ([visible]), so that it opens where it was
 * left, scrolled as it was.
 */
export function MusicPicker({
  visible,
  library,
  range,
  onChoose,
  onClose,
}: {
  visible: boolean;
  library: EnrichedTrack[];
  /** How far the tempo faders reach, as a share: what "goes with" is counted within. */
  range: number;
  onChoose: (side: Side, track: EnrichedTrack) => void;
  onClose: () => void;
}) {
  const t = useT();
  const c = useColours();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const here = useSyncExternalStore(place.subscribe, place.get);
  const [query, setQuery] = useState('');
  const crate = useCrate();
  const played = usePlayedThisSet();
  const found = useFoundTempos();
  const keys = useFoundKeys();
  const scanned = useScanned();
  const lead = useLeadSide();
  const deckTempo = [useDeck(0, (one) => one?.playingBpm ?? 0), useDeck(1, (one) => one?.playingBpm ?? 0)] as const;
  const deckKey = [useDeck(0, (one) => one?.key ?? -1), useDeck(1, (one) => one?.key ?? -1)] as const;
  const said = useSavedBpms();

  // Worked out again only as what they come from changes: the compiler keeps them between drawings.
  const songs = library.filter((track) => !isTape(track));
  const byId = new Map(songs.map((track) => [track.id, track]));
  const pick = (ids: readonly string[]) => ids.flatMap((id) => byId.get(id) ?? []);

  // The groups of a grouped source, by name.
  const groups = ((): Group[] => {
    if (!GROUPED.has(here.source) || here.group) return [];
    if (here.source === 'myLists') {
      const heart = favorites();
      return playlists()
        .filter((list) => list.id !== heart)
        .map((list) => ({ key: String(list.id), name: list.name, count: list.trackCount }));
    }
    const counts = new Map<string, number>();
    for (const track of songs) {
      const key = here.source === 'genres' ? (track.genre ?? '') : here.source === 'artists' ? (track.artist ?? '') : (track.folder ?? '');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([key, count]) => ({
        key,
        name: here.source === 'folders' ? (key.split('/').filter(Boolean).pop() ?? key) : key || (here.source === 'genres' ? t.dj.noGenre : t.common.unknownArtist),
        count,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  })();

  // The songs of the source, in its own order.
  const own = ((): EnrichedTrack[] => {
    const group = here.group;
    switch (here.source) {
      case 'suggested': {
        // What goes with the deck that leads, in tempo and in key, not played yet this set: nearest in tempo and key first.
        const tempo = deckTempo[lead];
        const key = deckKey[lead];
        if (!(tempo > 0)) return [];
        const near = (track: EnrichedTrack) => {
          const bpm = tempoOf(track.id, found, said);
          const share = bpm == null ? null : syncShare(bpm, tempo, range);
          const keyed = key >= 0 ? keyDistance(keys[track.id] ?? -1, key) : 0;
          if (share == null || keyed == null || keyed > 1 || played.has(track.id)) return null;
          return Math.abs(share - 1) * 100 + keyed;
        };
        return songs
          .map((track) => ({ track, near: near(track) }))
          .filter((one): one is { track: EnrichedTrack; near: number } => one.near != null)
          .sort((a, b) => a.near - b.near)
          .map((one) => one.track);
      }
      case 'crate':
        return pick(crate);
      case 'allSongs':
        return sortTracks(songs, 'name', NOTHING_PLAYED);
      case 'favorites': {
        const heart = favorites();
        return heart == null ? [] : pick(playlistTrackIds(heart));
      }
      case 'mostPlayed':
      case 'recentlyAdded':
        return pick(autoListTrackIds(here.source, Date.now(), songs));
      case 'playedSet':
        return pick([...played]);
      case 'myLists': {
        if (!group) return [];
        const list = playlist(Number(group.key));
        if (!list) return [];
        if (list.kind === 'smart') return smartListTracks(songs, list.rules);
        if (list.tag) return songs.filter((track) => track.tags.includes(list.tag!));
        return pick(playlistTrackIds(list.id));
      }
      case 'genres':
        return group ? songs.filter((track) => (track.genre ?? '') === group.key) : [];
      case 'artists':
        return group ? songs.filter((track) => (track.artist ?? '') === group.key) : [];
      case 'folders':
        return group ? songs.filter((track) => (track.folder ?? '') === group.key) : [];
    }
  })();

  const shown = (() => {
    const searched = query.trim() ? search(own, query).tracks : own;
    const with2 = here.fits != null ? deckTempo[here.fits] : 0;
    const tempoFits = here.fits == null ? searched : searched.filter((track) => syncShare(tempoOf(track.id, found, said) ?? 0, with2, range) != null);
    // In a key that goes with the deck asked about, or the one that leads.
    const keyWith = deckKey[here.fits ?? lead];
    const fitting = here.inKey && keyWith >= 0 ? tempoFits.filter((track) => inKey(keys[track.id] ?? -1, keyWith)) : tempoFits;
    if (here.order === 'own') return fitting;
    if (here.order === 'bpm') {
      const tempo = (track: EnrichedTrack) => tempoOf(track.id, found, said) ?? Number.POSITIVE_INFINITY;
      return [...fitting].sort((a, b) => tempo(a) - tempo(b));
    }
    return sortTracks(fitting, here.order, NOTHING_PLAYED);
  })();

  const go = (next: Partial<Place>) => place.set({ ...place.get(), ...next });
  const against = here.fits ?? lead;
  const showingGroups = GROUPED.has(here.source) && !here.group;

  return (
    <View
      style={[
        styles.picker,
        !visible && styles.shut,
        {
          paddingTop: insets.top + SPACE.s,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left + PAGE.side,
          paddingRight: insets.right + PAGE.side,
        },
      ]}
      pointerEvents={visible ? 'auto' : 'none'}>
      <View style={styles.head}>
        <Button kind="secondary" size="small" label={t.common.back} onPress={onClose} mark={(ink) => <BackIcon size={20} color={ink} />} />
        <View style={styles.search}>
          <SearchField value={query} onChangeText={setQuery} placeholder={t.lists.trackPicker.search} />
        </View>
        <LabelButton
          mark={(size, ink) => <SortIcon size={size} color={ink} />}
          spoken={here.order === 'bpm' ? t.dj.byBpm : t.library.screen.sortedBy[here.order === 'own' ? 'name' : here.order]}
          hint={t.library.screen.sortHint}
          onPress={() => go({ order: ORDERS[(ORDERS.indexOf(here.order) + 1) % ORDERS.length]! })}>
          {here.order === 'bpm' ? (
            <Text style={styles.bpmSign}>BPM</Text>
          ) : (
            <OrderIcon by={here.order === 'own' ? 'manual' : here.order} size={VALUE_SIGN} color={c.text} />
          )}
        </LabelButton>
        <Chip label={t.dj.inKey} on={here.inKey} disabled={deckKey[here.fits ?? lead] < 0} onPress={() => go({ inKey: !here.inKey })} />
        {([0, 1] as const).map((side) => (
          <Chip key={side} label={t.dj.fits(NAMES[side])} on={here.fits === side} disabled={deckTempo[side] <= 0} onPress={() => go({ fits: here.fits === side ? null : side })} />
        ))}
      </View>

      <View style={styles.body}>
        <ScrollView style={styles.sources} contentContainerStyle={styles.sourcesIn}>
          {SOURCES.map((source) => {
            const on = here.source === source;
            return (
              <Pressable
                key={source}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={[styles.source, on && { backgroundColor: c.selected }]}
                onPress={() => go({ source, group: null })}>
                <Text style={[styles.sourceName, on && { color: c.onSelected }]} numberOfLines={1}>
                  {source === 'crate' && crate.length > 0 ? `${t.dj.crate} (${crate.length})` : t.dj[source]}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.list}>
          {here.group ? (
            <Pressable accessibilityRole="button" style={styles.up} onPress={() => go({ group: null })}>
              <Text style={styles.upText} numberOfLines={1}>
                ‹ {t.dj[here.source]} / {here.group.name}
              </Text>
            </Pressable>
          ) : null}
          {showingGroups ? (
            <FlatList
              removeClippedSubviews={CLIP_SUBVIEWS}
              windowSize={LIST_WINDOW}
              data={groups}
              keyExtractor={(group) => group.key}
              renderItem={({ item }) => (
                <MediaRow size="compact" title={item.name} subtitle={t.dj.songCount(item.count)} onPress={() => go({ group: item })} />
              )}
            />
          ) : (
            <FlatList
              removeClippedSubviews={CLIP_SUBVIEWS}
              windowSize={LIST_WINDOW}
              data={shown}
              keyExtractor={(track) => track.id}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={16}
              renderItem={({ item }) => {
                const tempo = tempoOf(item.id, found, said);
                return (
                  <Row
                    track={item}
                    tempo={tempo}
                    musicKey={keys[item.id] ?? -1}
                    fits={tempo != null && syncShare(tempo, deckTempo[against], range) != null}
                    inCrate={crate.includes(item.id)}
                    played={played.has(item.id)}
                    onChoose={onChoose}
                  />
                );
              }}
              ListEmptyComponent={
                <ScreenState
                  kind="empty"
                  text={query.trim() ? t.library.nothingMatches(query) : here.source === 'crate' ? t.dj.crateEmpty : here.source === 'suggested' ? t.dj.suggestedEmpty : here.source === 'playedSet' ? t.dj.playedEmpty : t.dj.empty}
                />
              }
            />
          )}
        </View>
      </View>
      {scanned.total > 0 && scanned.done < scanned.total ? <Text style={styles.scan}>{t.dj.scanning(scanned.done, scanned.total)}</Text> : null}
    </View>
  );
}

/**
 * A song among them: its tempo (green where it goes with the deck that leads,
 * or with the one asked about) and its length at the end, a mark before its
 * name in the crate, faint where it has been played this set; held, in the
 * crate or out; a play button for each deck.
 */
const Row = memo(function Row({
  track,
  tempo,
  musicKey,
  fits,
  inCrate,
  played,
  onChoose,
}: {
  track: EnrichedTrack;
  tempo: number | null;
  /** Its key, 0 to 23, or -1 not heard yet (`lib/dj/keys.ts`). */
  musicKey: number;
  fits: boolean;
  inCrate: boolean;
  played: boolean;
  onChoose: (side: Side, track: EnrichedTrack) => void;
}) {
  const t = useT();
  const c = useColours();
  const styles = useStyles();
  const artwork = useTrackArtwork(track);
  return (
    <MediaRow
      size="compact"
      lead={<Artwork uri={artwork} size={ROW_COVER_COMPACT} />}
      title={track.title}
      titleMark={inCrate ? <View accessibilityLabel={t.dj.inCrate} style={[styles.crateMark, { backgroundColor: c.accent }]} /> : undefined}
      subtitle={track.artist ?? t.common.unknownArtist}
      meta={tempo != null ? t.format.decimal(tempo, 1) : '—'}
      metaUnder={musicKey >= 0 ? `${camelotLabel(musicKey)} · ${formatRemaining(track.durationSec * 1000)}` : formatRemaining(track.durationSec * 1000)}
      metaOn={fits}
      dim={played}
      accessibilityHint={t.dj.rowHint}
      onLongPress={() => tell(toggleInCrate(track.id) ? t.dj.putIn(track.title) : t.dj.takenOut(track.title))}
      trailing={
        <View style={styles.plays}>
          {([0, 1] as const).map((side) => (
            <Button
              key={side}
              kind="secondary"
              size="small"
              label={NAMES[side]}
              accessibilityLabel={t.dj.playOn(NAMES[side])}
              icon={<PlayIcon size={14} />}
              onPress={() => onChoose(side, track)}
            />
          ))}
        </View>
      }
    />
  );
});

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    picker: { ...StyleSheet.absoluteFill, backgroundColor: c.bg, gap: SPACE.s },
    shut: { display: 'none' },
    head: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s },
    search: { flex: 1 },
    bpmSign: { color: c.text, fontSize: TYPE.label, fontWeight: '800' },
    body: { flex: 1, flexDirection: 'row', gap: SPACE.m },
    sources: { width: SOURCES_WIDTH, flexGrow: 0 },
    sourcesIn: { gap: SPACE.xxs, paddingBottom: SPACE.m },
    source: { paddingVertical: SPACE.s, paddingHorizontal: SPACE.m, borderRadius: c.radius.control },
    sourceName: { color: c.text, fontSize: TYPE.body },
    list: { flex: 1 },
    up: { paddingVertical: SPACE.s },
    upText: { color: c.accent, fontSize: TYPE.body },
    plays: { flexDirection: 'row', gap: SPACE.xs },
    crateMark: { width: SPACE.s, height: SPACE.s, borderRadius: SPACE.xs },
    scan: { color: c.textFaint, fontSize: TYPE.label, textAlign: 'center', paddingBottom: SPACE.xs },
  })
);
