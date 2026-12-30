import assert from 'node:assert/strict';
import test from 'node:test';

import { albumLines, besideCover, foldedOver, foldsOf, isFolded, keptFolds, lineAt, lineOffsets, NONE_FOLDED } from '../albumLines.ts';

const records = [
  { id: 'a', tracks: [1, 2, 3] },
  { id: 'b', tracks: [1, 2] },
  { id: 'c', tracks: [1] },
];

test('every record is its row and its songs under it, a folded one its row alone', () => {
  const { lines, heads } = albumLines(records, (record) => record.id === 'b');
  assert.deepEqual(
    lines.map((line) => (line.kind === 'album' ? `${line.heading.id}${line.open ? '' : '+'}` : `${line.heading.id}${line.song}`)),
    ['a', 'a0', 'a1', 'a2', 'b+', 'c', 'c0']
  );
  assert.deepEqual(heads, [0, 4, 5]);
});

test('each line is found where it is, by its height, and a place in it by how far in', () => {
  const { lines } = albumLines(records, () => false);
  const offsets = lineOffsets(lines, { album: 68, song: 56 }, 10);
  assert.deepEqual(offsets.slice(0, 5), [10, 78, 134, 190, 246]);
  assert.equal(offsets[lines.length], 10 + 3 * 68 + 6 * 56);
  assert.equal(lineAt(offsets, 0), 0);
  assert.equal(lineAt(offsets, 78), 1);
  assert.equal(lineAt(offsets, 106), 1.5);
  assert.equal(lineAt(offsets, 246 + 34), 4.5);
  assert.equal(lineAt(offsets, 1e6), lines.length);
});

test('folding every record folds them all, but one opened since', () => {
  const all = { all: true, except: new Set<string>() };
  assert.equal(isFolded('a', all), true);
  assert.equal(isFolded('b', foldedOver(all, 'b')), false);
  assert.equal(isFolded('a', NONE_FOLDED), false);
  assert.equal(isFolded('a', foldedOver(NONE_FOLDED, 'a')), true);
  assert.equal(isFolded('a', foldedOver(foldedOver(NONE_FOLDED, 'a'), 'a')), false);
});

test('folds are kept and read back, and anything else read as none', () => {
  const folds = foldedOver({ all: true, except: new Set() }, 'x');
  assert.deepEqual(foldsOf(keptFolds(folds)), folds);
  assert.deepEqual(foldsOf(null), NONE_FOLDED);
  assert.deepEqual(foldsOf('{'), NONE_FOLDED);
  assert.deepEqual(foldsOf('{"except":[1,"y"]}'), { all: false, except: new Set(['y']) });
});

test('beside its cover, an open record has its first songs in its own line and the rest under it', () => {
  const { songs, height } = besideCover({ cover: 140, name: 68, song: 44 });
  assert.equal(songs, 2);
  const { lines, heads } = albumLines(records, (record) => record.id === 'b', songs);
  assert.deepEqual(
    lines.map((line) => (line.kind === 'album' ? `${line.heading.id}${line.beside}` : `${line.heading.id}${line.song}`)),
    ['a2', 'a2', 'b0', 'c1']
  );
  assert.deepEqual(heads, [0, 2, 3]);
  // Two songs reach past the cover; one alone does not, and the cover keeps its room.
  assert.deepEqual(lineOffsets(lines, { album: 80, song: 44, open: height }, 0), [0, 156, 200, 280, 420]);
});
