import assert from 'node:assert/strict';
import { test } from 'node:test';

import { wallCellAt, wallMeasure, wallRows, WALL_PAD } from '../wall.ts';

test('a wall without headings fills its rows in order', () => {
  const { rows, rowOf } = wallRows(['a', 'b', 'c', 'd', 'e'], 3);
  assert.deepEqual(
    rows.map((row) => (row.kind === 'row' ? row.cells.map((cell) => cell.at) : row.label)),
    [[0, 1, 2], [3, 4]]
  );
  assert.deepEqual(rowOf, [0, 0, 0, 1, 1]);
});

test('a heading begins a new row, and every entry knows its row', () => {
  const { rows, rowOf } = wallRows(['aa', 'ab', 'ba', 'bb', 'bc', 'bd'], 3, (item) => item[0] ?? '');
  assert.deepEqual(
    rows.map((row) => (row.kind === 'row' ? row.cells.map((cell) => cell.at) : row.label)),
    ['a', [0, 1], 'b', [2, 3, 4], [5]]
  );
  assert.deepEqual(rowOf, [1, 1, 3, 3, 3, 4]);
  assert.deepEqual(rows.map((row) => row.key), ['h0', 'r0', 'h2', 'r2', 'r5']);
});

test('a wall of three has names under its covers, a wall of thirteen none and narrow gaps', () => {
  const three = wallMeasure(3, 360, 1, true, false);
  assert.equal(three.cell, (360 - 24 - 12) / 3);
  assert.equal(three.rowHeight, three.cell + 40);
  assert.equal(three.named, true);
  const thirteen = wallMeasure(13, 360, 1, true, false);
  assert.equal(thirteen.dense, true);
  assert.equal(thirteen.rowHeight, thirteen.cell + thirteen.gap);
  assert.equal(wallMeasure(13, 360, 1, true, true).dense, false);
});

test('the cover at a point across a row', () => {
  const measure = wallMeasure(3, 360, 1, false, false);
  assert.equal(wallCellAt(measure, 0), 0);
  assert.equal(wallCellAt(measure, WALL_PAD + measure.cell + measure.gap + 1), 1);
  assert.equal(wallCellAt(measure, 10_000), 2);
});
