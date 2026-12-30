import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { ALL_TAGS, tagsByTrack } from '../tagRows.ts';

function read(rows: [string, string, number, string][]) {
  const database = new DatabaseSync(':memory:');
  database.exec(`CREATE TABLE track_tags (
    track_id TEXT NOT NULL, tag TEXT NOT NULL, position INTEGER NOT NULL, source TEXT NOT NULL,
    PRIMARY KEY (track_id, tag))`);
  const put = database.prepare('INSERT INTO track_tags VALUES (?, ?, ?, ?)');
  for (const row of rows) put.run(...row);
  return tagsByTrack((database.prepare(ALL_TAGS).get() as { packed: string }).packed);
}

test("each track's tags come in the order they were put in, whatever is written in them", () => {
  const tags = read([
    ['2', 'rock', 1, 'itunes'],
    ['1', 'özgün müzik', 3, 'manual'],
    ['2', 'a "quoted" \\ tag', 0, 'manual'],
    ['1', 'アニメ', 0, 'musicbrainz'],
  ]);
  assert.deepEqual([...tags], [
    ['1', [{ tag: 'アニメ', position: 0, source: 'musicbrainz' }, { tag: 'özgün müzik', position: 3, source: 'manual' }]],
    ['2', [{ tag: 'a "quoted" \\ tag', position: 0, source: 'manual' }, { tag: 'rock', position: 1, source: 'itunes' }]],
  ]);
});

test('a library with no tags has none', () => {
  assert.equal(read([]).size, 0);
});
