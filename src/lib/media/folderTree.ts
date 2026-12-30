import type { EnrichedTrack } from './enriched.ts';
import type { Folder } from './folders.ts';
import { compareNames } from './sort.ts';

/**
 * The library's folders as a tree (5 Dec, Kayra: the Folders view as a tree,
 * each folder opened where it is): what is in each, its own files and the
 * folders inside it, and how much there is under it all told. A folder
 * holding nothing but other folders, an artist's of albums, is a node too.
 */
export type FolderNode = {
  /** The media store path without its slashes at either end, as a folder's page is opened by. */
  key: string;
  /** As seen from the library folder: empty for that folder itself. */
  path: string;
  name: string;
  /** The files directly in it. */
  tracks: EnrichedTrack[];
  children: FolderNode[];
  /** Files under it all told, and how long they last. */
  total: number;
  seconds: number;
};

/** The files' own lengths together, where nothing says how much of each is played. */
const lengths = (tracks: Folder['tracks']) => tracks.reduce((sum, track) => sum + (track.durationSec ?? 0), 0);

/**
 * [folders] (`foldersOf`) as the tree they stand in, from the library folder
 * down: its own files, where it has any, as a node of its own first, and the
 * folders in it after, each with theirs, by name. [leaveOut] takes a folder
 * and all under it off, the Tapes folder, which has a view of its own.
 */
export function folderTree(folders: readonly Folder[], rootName: string, leaveOut: (name: string) => boolean = () => false, playedFor: (tracks: Folder['tracks']) => number = lengths): FolderNode[] {
  const nodes = new Map<string, FolderNode>();
  const root: FolderNode = { key: '', path: '', name: rootName, tracks: [], children: [], total: 0, seconds: 0 };
  nodes.set('', root);

  /** The node at [path], made with those over it where there are none yet. */
  const at = (path: string, key: string): FolderNode => {
    const found = nodes.get(path.toLowerCase());
    if (found) return found;
    const cut = path.lastIndexOf('/');
    const parentPath = cut < 0 ? '' : path.slice(0, cut);
    const parentKey = key.slice(0, Math.max(0, key.length - (path.length - parentPath.length)));
    const parent = at(parentPath, parentPath === '' ? parentKey.replace(/\/$/, '') : parentKey);
    const node: FolderNode = { key, path, name: path.slice(cut + 1), tracks: [], children: [], total: 0, seconds: 0 };
    parent.children.push(node);
    nodes.set(path.toLowerCase(), node);
    return node;
  };

  for (const folder of folders) {
    if (folder.path === '') {
      root.key = folder.key;
      root.tracks = folder.tracks;
      continue;
    }
    if (leaveOut(folder.path.split('/')[0]!)) continue;
    at(folder.path, folder.key).tracks = folder.tracks;
  }

  const settle = (node: FolderNode): void => {
    node.children.sort((left, right) => compareNames(left.name, right.name));
    node.total = node.tracks.length;
    node.seconds = playedFor(node.tracks);
    for (const child of node.children) {
      settle(child);
      node.total += child.total;
      node.seconds += child.seconds;
    }
  };
  settle(root);

  // The library folder's own files as a node where it has any, beside the folders in it.
  const top = root.children;
  if (root.tracks.length === 0) return top;
  const own: FolderNode = { ...root, children: [], total: root.tracks.length, seconds: playedFor(root.tracks) };
  return [own, ...top];
}

/** A line of the tree as it is shown: a folder, open or not, or a file of an open one, at its depth. */
export type TreeLine =
  | { kind: 'folder'; node: FolderNode; depth: number; open: boolean }
  | { kind: 'track'; track: EnrichedTrack; folder: FolderNode; index: number; depth: number };

/** The lines of [tree] with the folders in [open] laid open: in each, the folders inside it first and then its files. */
export function treeLines(tree: readonly FolderNode[], open: ReadonlySet<string>): TreeLine[] {
  const lines: TreeLine[] = [];
  const walk = (node: FolderNode, depth: number) => {
    const opened = open.has(node.key);
    lines.push({ kind: 'folder', node, depth, open: opened });
    if (!opened) return;
    for (const child of node.children) walk(child, depth + 1);
    node.tracks.forEach((track, index) => lines.push({ kind: 'track', track, folder: node, index, depth: depth + 1 }));
  };
  for (const node of tree) walk(node, 0);
  return lines;
}
