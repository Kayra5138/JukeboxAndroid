import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { EnrichedTrack } from '../enriched.ts';
import { folderTree, treeLines } from '../folderTree.ts';
import { foldersOf } from '../folders.ts';

const song = (id: string, folder: string, durationSec = 100) =>
  ({ id, title: id, filename: `${id}.mp3`, folder, durationSec, artist: null }) as unknown as EnrichedTrack;

const library = [
  song('a', 'Music/Jukebox/'),
  song('b', 'Music/Jukebox/'),
  song('q1', 'Music/Jukebox/Queen/A Night at the Opera/'),
  song('q2', 'Music/Jukebox/Queen/A Night at the Opera/'),
  song('q3', 'Music/Jukebox/Queen/Jazz/'),
  song('x', 'Music/Jukebox/x d/', 50),
  song('t', 'Music/Jukebox/Tapes/Dune/', 1000),
];
const folders = foldersOf(library, 'Music/Jukebox');
const tree = folderTree(folders, 'Jukebox', (name) => name.toLowerCase() === 'tapes');

describe('the folders as a tree', () => {
  it('has the library folder’s own files first, then its folders by name, and leaves the tapes out', () => {
    assert.deepEqual(
      tree.map((node) => [node.name, node.total]),
      [
        ['Jukebox', 2],
        ['Queen', 3],
        ['x d', 1],
      ]
    );
  });

  it('makes a folder of folders a node, counting all under it', () => {
    const queen = tree.find((node) => node.name === 'Queen')!;
    assert.equal(queen.tracks.length, 0);
    assert.equal(queen.key, 'Music/Jukebox/Queen');
    assert.deepEqual(queen.children.map((child) => [child.name, child.total, child.seconds]), [
      ['A Night at the Opera', 2, 200],
      ['Jazz', 1, 100],
    ]);
    assert.equal(queen.seconds, 300);
  });

  it('lays an open folder out as its folders first and then its files, a step further in', () => {
    const lines = treeLines(tree, new Set(['Music/Jukebox/Queen', 'Music/Jukebox/Queen/Jazz']));
    assert.deepEqual(
      lines.map((line) => (line.kind === 'folder' ? `${line.depth}:${line.node.name}${line.open ? '+' : ''}` : `${line.depth}:${line.track.id}`)),
      ['0:Jukebox', '0:Queen+', '1:A Night at the Opera', '1:Jazz+', '2:q3', '0:x d']
    );
  });
});
