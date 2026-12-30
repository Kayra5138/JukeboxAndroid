import { usePlayedFor } from '../../lib/library/trims';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Artwork } from '../Artwork';
import { Pressable } from '../Pressable';
import { Chevron } from '../settings/rows';
import { TrackRow } from '../TrackRow';
import { readSetting, SETTINGS, writeSetting } from '../../lib/db/index';
import { useT } from '../../lib/i18n/index';
import { trackArtworkNow } from '../../lib/media/artwork';
import type { EnrichedTrack } from '../../lib/media/enriched';
import { folderTree, treeLines, type FolderNode, type TreeLine } from '../../lib/media/folderTree';
import type { Folder } from '../../lib/media/folders';
import { foldForMatch } from '../../lib/metadata/text';
import { makeStyles, usePressed } from '../../lib/theme/index';
import { lineFor, ROW_COVER, SPACE, TYPE } from '../../lib/theme/measures';
import { haptic } from '../../lib/ui/haptics';
import { useTopHider } from '../../lib/ui/topHide';

/** How far in each folder's insides stand from it. */
const INDENT = SPACE.l;
/** How many covers a folder's row shows of what is in it. */
const COVERS_SHOWN = 4;
const COVER = Math.round(ROW_COVER / 2);

/**
 * The library's folders as a tree (5 Dec, Kayra): every folder on one page,
 * each opened where it is with a tap, the folders inside it and then its
 * songs under it; a few of its covers on its row, and how much is in it all
 * told. Held, a folder opens on its own page, with its play and shuffle. The
 * folders laid open are kept.
 */
export function FolderTree({
  folders,
  rootName,
  query,
  contentContainerStyle,
  onPlay,
  onTrackHold,
  onFolderHold,
}: {
  folders: readonly Folder[];
  /** What the library folder is called, for its own files where it has any. */
  rootName: string;
  query: string;
  contentContainerStyle?: StyleProp<ViewStyle>;
  /** A song tapped: played with the rest of its folder after it. */
  onPlay: (tracks: readonly EnrichedTrack[], index: number) => void;
  onTrackHold: (track: EnrichedTrack) => void;
  /** A folder held: its own page, by its media store path. */
  onFolderHold: (key: string) => void;
}) {
  const styles = useStyles();
  const t = useT();
  const pressed = usePressed();
  const onScroll = useTopHider();
  const [open, setOpen] = useState<ReadonlySet<string>>(() => readOpen());

  /*
    Searched, the songs whose name, artist or folder has what was typed, in
    the folders they are in, all of them laid open; the folders laid open by
    hand are kept for when the search is let go of.
  */
  const asked = foldForMatch(query.trim());
  const shown = useMemo(() => {
    if (!asked) return folders;
    return folders
      .map((folder) => {
        if (foldForMatch(folder.path).includes(asked)) return folder;
        const tracks = folder.tracks.filter((track) => foldForMatch(`${track.title} ${track.artist ?? ''}`).includes(asked));
        return { ...folder, tracks };
      })
      .filter((folder) => folder.tracks.length > 0);
  }, [asked, folders]);
  const playedFor = usePlayedFor();
  const tree = useMemo(() => folderTree(shown, rootName, undefined, playedFor), [playedFor, shown, rootName]);
  const lines = useMemo(() => treeLines(tree, asked ? everyKey(tree) : open), [asked, open, tree]);

  const toggle = (key: string) => {
    haptic('choices', 'tick');
    setOpen((now) => {
      const next = new Set(now);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      writeSetting(SETTINGS.libraryFolderOpen, JSON.stringify([...next]));
      return next;
    });
  };

  const renderLine = ({ item }: { item: TreeLine }) => {
    if (item.kind === 'track') {
      return (
        <View style={{ paddingLeft: item.depth * INDENT }}>
          <TrackRow track={item.track} onPress={() => onPlay(item.folder.tracks, item.index)} onLongPress={onTrackHold} />
        </View>
      );
    }
    const { node } = item;
    const said = [t.common.tracks(node.total), node.children.length > 0 ? t.library.screen.folders(node.children.length) : null]
      .filter(Boolean)
      .join(' · ');
    return (
      <Pressable
        android_ripple={pressed}
        accessibilityRole="button"
        accessibilityState={{ expanded: item.open }}
        accessibilityLabel={`${node.name}, ${said}`}
        onPress={() => toggle(node.key)}
        onLongPress={node.key ? () => onFolderHold(node.key) : undefined}
        style={[styles.folder, { paddingLeft: SPACE.l + item.depth * INDENT }]}>
        <Chevron turned={item.open ? 'down' : null} />
        <View style={styles.words}>
          <Text style={[styles.name, item.depth === 0 && styles.top]} numberOfLines={1}>
            {node.name}
          </Text>
          <Text style={styles.count} numberOfLines={1}>
            {said}
          </Text>
        </View>
        <View style={styles.covers}>
          {coversOf(node).map((track) => (
            <Artwork key={track.id} uri={trackArtworkNow(track)} size={COVER} />
          ))}
        </View>
      </Pressable>
    );
  };

  return (
    <FlatList
      data={lines}
      keyExtractor={(line) => (line.kind === 'folder' ? `f:${line.node.key || '.'}` : `t:${line.track.id}`)}
      renderItem={renderLine}
      onScroll={onScroll}
      scrollEventThrottle={16}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={contentContainerStyle}
    />
  );
}

/** The folders laid open when the tree was last left, as they were kept. */
function readOpen(): ReadonlySet<string> {
  try {
    const kept: unknown = JSON.parse(readSetting(SETTINGS.libraryFolderOpen) ?? '[]');
    return new Set(Array.isArray(kept) ? kept.filter((key): key is string => typeof key === 'string') : []);
  } catch {
    return new Set();
  }
}

/** Every folder of [tree], for a search, which shows all it found laid open. */
function everyKey(tree: readonly FolderNode[]): ReadonlySet<string> {
  const keys = new Set<string>();
  const walk = (node: FolderNode) => {
    keys.add(node.key);
    node.children.forEach(walk);
  };
  tree.forEach(walk);
  return keys;
}

/** A few of what is under [node], one to a record, its own songs first. */
function coversOf(node: FolderNode): EnrichedTrack[] {
  const found: EnrichedTrack[] = [];
  const records = new Set<string>();
  const walk = (at: FolderNode) => {
    for (const track of at.tracks) {
      if (found.length >= COVERS_SHOWN) return;
      const record = track.album ?? track.id;
      if (records.has(record)) continue;
      records.add(record);
      found.push(track);
    }
    for (const child of at.children) {
      if (found.length >= COVERS_SHOWN) return;
      walk(child);
    }
  };
  walk(node);
  return found;
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    folder: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s, paddingRight: SPACE.l, paddingVertical: SPACE.s },
    words: { flex: 1, minWidth: 0 },
    name: { color: c.text, fontSize: TYPE.body, lineHeight: lineFor(TYPE.body) },
    top: { fontWeight: '700' },
    count: { color: c.textMuted, fontSize: TYPE.small, lineHeight: lineFor(TYPE.small) },
    covers: { flexDirection: 'row', gap: SPACE.xxs },
  })
);
