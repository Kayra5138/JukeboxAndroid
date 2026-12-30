import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import { absentId } from '../../history/import.ts';
import { migrate, type MigrationTarget } from '../../db/migrations.ts';
import type { Entry, SyncDb } from '../log.ts';
import { syncStore, type Print, type TapePlace, type Watched } from '../store.ts';

/** A phone's database with the app's schema, a few songs in its library, and the sync's own small things faked. */
function phone(files: Record<string, Print> = {}) {
  const raw = new DatabaseSync(':memory:');
  const target: MigrationTarget = Object.assign(raw, {
    execSync: (sql: string) => raw.exec(sql),
    getFirstSync: <T,>(sql: string) => (raw.prepare(sql).get() as T) ?? null,
  });
  migrate(target);
  const db: SyncDb = {
    all: <T,>(sql: string, ...params: (string | number | null)[]) => raw.prepare(sql).all(...params).map((row) => ({ ...row })) as T[],
    run: (sql, ...params) => {
      raw.prepare(sql).run(...params);
    },
    transaction: (work) => {
      raw.exec('SAVEPOINT work');
      try {
        work();
        raw.exec('RELEASE work');
      } catch (error) {
        raw.exec('ROLLBACK TO work');
        throw error;
      }
    },
  };
  const song = (id: string, title: string, artist: string, seconds: number, size: number) =>
    raw
      .prepare(`INSERT INTO track_files (track_id, filename, folder, title, artist, duration_sec, size, seen_at) VALUES (?, ?, 'Music', ?, ?, ?, ?, 0)`)
      .run(id, `${title}.mp3`, title, artist, seconds, size);
  const play = (track: string, title: string, at: number) =>
    raw
      .prepare(`INSERT INTO plays (track_id, title, artist, filename, started_at, seconds_played, completed) VALUES (?, ?, 'Somebody', NULL, ?, 120, 1)`)
      .run(track, title, at);
  const marks: Record<string, number> = {};
  const settings = new Map<string, string>();
  const apart: string[] = [];
  const places: Record<string, TapePlace> = {};
  const sleeves: { track: string; uri: string }[] = [];
  /** Every picture whose bytes were read for its hash; the same bytes under two names: `same-….jpg`. */
  const hashed: string[] = [];
  let ids = 0;
  const store = syncStore(db, {
    me: 'phone',
    now: () => 1_000_000,
    newId: () => `sid-${++ids}`,
    prints: async (tracks) => tracks.map((track) => files[track] ?? null),
    mark: (what: Watched) => marks[what] ?? 0,
    setMark: (what: Watched, row: number) => {
      marks[what] = row;
    },
    sharing: { 'ui:theme': 'theme', 'recap:size': 'shared', 'ui:tabOrder': 'local' },
    apart: () => apart,
    setting: (key) => settings.get(key) ?? null,
    setSetting: (key, value) => {
      if (value == null) settings.delete(key);
      else settings.set(key, value);
    },
    favoritesName: () => 'Favorites',
    tapePlaces: async () => ({ ...places }),
    isTape: (folder) => (folder ?? '').startsWith('Music/Tapes'),
    addedOf: (track) => (track === '7' ? 123 : null),
    pictureHashes: async (uris) => {
      hashed.push(...uris);
      return uris.map((uri) => (uri.includes('/same-') ? 'hash-of-same' : `hash-of-${uri.slice(uri.lastIndexOf('/') + 1)}`));
    },
    downloadSleeves: async () => [...sleeves],
    bringTapePlaces: async (more) => {
      for (const [track, place] of Object.entries(more)) if (!places[track] || places[track].at < place.at) places[track] = place;
    },
  });
  const plays = () => raw.prepare('SELECT track_id, title, started_at, seconds_played FROM plays ORDER BY started_at').all().map((row) => ({ ...row }));
  const run = (sql: string, ...params: (string | number | null)[]) => raw.prepare(sql).run(...params);
  const rows = <T,>(sql: string, ...params: (string | number | null)[]) => raw.prepare(sql).all(...params).map((row) => ({ ...row })) as T[];
  return { store, song, play, plays, settings, apart, run, rows, places, sleeves, hashed };
}

const desktop = (s: number, k: string, key: string, v: unknown): Entry => ({ d: 'desktop', s, c: `${2000 + s}.0`, k, key, v });

test('this phone’s listens are logged once, each song by a sid told by its fingerprint', async () => {
  const { store, song, play } = phone({ '7': { size: 5000, tail: 'aa' } });
  song('7', 'Glass River', 'Somebody', 187, 5000);
  play('7', 'Glass River', 100);
  play('7', 'Glass River', 200);
  play(absentId('Heard Elsewhere', 'Somebody'), 'Heard Elsewhere', 300);
  assert.equal(await store.logListening(), 3);
  assert.equal(await store.logListening(), 0);
  const sent = store.log.missing({}, 100);
  const about = sent.filter((entry) => entry.k === 'song.about').map((entry) => entry.v);
  assert.deepEqual(about, [
    { title: 'Glass River', artist: 'Somebody', dur_s: 187, size: 5000, tail: 'aa', path: 'Glass River.mp3', added: 123 },
    { title: 'Heard Elsewhere', artist: 'Somebody' },
  ]);
  assert.deepEqual(
    sent.filter((entry) => entry.k === 'play').map((entry) => [entry.key, (entry.v as { at: number }).at]),
    [['sid-1', 100], ['sid-1', 200], ['sid-2', 300]]
  );
});

test('the computer’s listens land on the song here by its fingerprint, or by name where it is not here, once', async () => {
  const { store, song, plays } = phone({ '7': { size: 5000, tail: 'aa' }, '8': { size: 5000, tail: 'bb' } });
  song('7', 'Glass River', 'Somebody', 187, 5000);
  song('8', 'Same Size', 'Somebody', 187, 5000);
  const batch = [
    desktop(1, 'song.about', 'D1', { title: 'Glass River', artist: 'Somebody', dur_s: 187, size: 5000, tail: 'aa' }),
    desktop(2, 'play', 'D1', { at: 500, heard: 90_000, done: true, from: 'desktop' }),
    desktop(3, 'song.about', 'D2', { title: 'Only There', artist: 'Somebody', dur_s: 200, size: 9000, tail: 'cc' }),
    desktop(4, 'play', 'D2', { at: 600, heard: 30_000, done: false, from: 'desktop' }),
    desktop(5, 'play', 'D3', { at: 700, heard: 30_000, done: false, from: 'desktop' }),
  ];
  assert.equal(store.take(batch), 5);
  assert.equal(store.take(batch), 0);
  assert.equal(await store.applyWaiting(), 2);
  assert.deepEqual(plays(), [
    { track_id: '7', title: 'Glass River', started_at: 500, seconds_played: 90 },
    { track_id: absentId('Only There', 'Somebody'), title: 'Only There', started_at: 600, seconds_played: 30 },
  ]);
  // Its song not yet told: it waits for it.
  assert.deepEqual(store.log.waiting().map((entry) => entry.s), [5]);
  // What came from the computer is not sent back to it as this phone's.
  assert.equal(await store.logListening(), 0);
  assert.equal(await store.applyWaiting(), 0);
});

test('a song this phone named before the two met is joined to the computer’s by an alias', async () => {
  const { store, song, play } = phone({ '7': { size: 5000, tail: 'aa' } });
  song('7', 'Glass River', 'Somebody', 187, 5000);
  play('7', 'Glass River', 100);
  await store.logListening();
  store.take([
    desktop(1, 'song.about', 'a-desktop', { title: 'Glass River', artist: 'Somebody', dur_s: 187, size: 5000, tail: 'aa' }),
    desktop(2, 'play', 'a-desktop', { at: 500, heard: 1000, done: true, from: 'desktop' }),
  ]);
  await store.applyWaiting();
  const alias = store.log.missing({}, 100).find((entry) => entry.k === 'song.alias');
  assert.deepEqual([alias?.key, alias?.v], ['sid-1', { to: 'a-desktop' }]);
});

test('shared settings go as they are set here, and the latest from either side is taken', () => {
  const { store, settings } = phone();
  settings.set('ui:theme', 'night');
  settings.set('ui:tabOrder', 'stats,library');
  assert.equal(store.logSettings(), 1);
  assert.equal(store.logSettings(), 0);
  settings.set('recap:size', 'post');
  assert.equal(store.logSettings(), 1);
  assert.deepEqual(
    store.log.missing({}, 10).map((entry) => [entry.key, entry.v]),
    [['ui:theme', 'night'], ['recap:size', 'post']]
  );

  // Later on the computer than here: taken. Earlier than here: only kept.
  store.take([{ ...desktop(1, 'setting', 'ui:theme', 'aqua'), c: '2000000.0' }, { ...desktop(2, 'setting', 'recap:size', 'story'), c: '1.0' }]);
  assert.deepEqual(store.applySettings(), ['ui:theme']);
  assert.equal(settings.get('ui:theme'), 'aqua');
  assert.equal(settings.get('recap:size'), 'post');
  assert.equal(store.logSettings(), 0);
});

test('a group kept apart neither goes nor is taken, and joined again takes the latest', () => {
  const { store, settings, apart } = phone();
  apart.push('theme');
  settings.set('ui:theme', 'night');
  assert.equal(store.logSettings(), 0);
  store.take([desktop(1, 'setting', 'ui:theme', 'aqua')]);
  assert.deepEqual(store.applySettings(), []);
  assert.equal(settings.get('ui:theme'), 'night');
  apart.length = 0;
  assert.deepEqual(store.joinGroup('theme'), ['ui:theme']);
  assert.equal(settings.get('ui:theme'), 'aqua');
  assert.equal(store.logSettings(), 0);
});

test('hearts and lists go as they are here, and a list keeps the computer’s songs this phone does not have', async () => {
  const { store, song, run, rows } = phone({ '7': { size: 5000, tail: 'aa' }, '8': { size: 6000, tail: 'bb' } });
  song('7', 'Glass River', 'Somebody', 187, 5000);
  song('8', 'Second', 'Somebody', 200, 6000);
  run(`INSERT INTO playlists (id, name, created_at, updated_at, kind, pinned_at) VALUES (1, 'Favorites', 0, 0, 'favorites', 0)`);
  run(`INSERT INTO playlist_tracks VALUES (1, '7', 0, 0)`);
  run(`INSERT INTO playlists (id, name, created_at, updated_at) VALUES (2, 'Road', 0, 0)`);
  run(`INSERT INTO playlist_tracks VALUES (2, '7', 0, 0), (2, '8', 1, 0)`);
  assert.equal(await store.logLists(), 3);
  assert.equal(await store.logLists(), 0);
  const sent = store.log.missing({}, 100);
  const list = sent.find((entry) => entry.k === 'list')!;
  assert.deepEqual(list.v, { name: 'Road' });
  assert.deepEqual(sent.find((entry) => entry.k === 'list.items')!.v, ['sid-1', 'sid-2']);
  assert.deepEqual(sent.find((entry) => entry.k === 'song.fav')!.key, 'sid-1');

  // The computer puts a song this phone has not got between the two: kept here as the two, and back in its place when the order changes here.
  store.take([
    { ...desktop(1, 'song.about', 'only-there', { title: 'Far', artist: 'Else', size: 1, tail: 'zz', dur_s: 1 }), c: '2000000.0' },
    { ...desktop(2, 'list.items', list.key, ['sid-1', 'only-there', 'sid-2']), c: '2000001.0' },
  ]);
  assert.equal(await store.applyLists(), false);
  run(`UPDATE playlist_tracks SET position = 1 - position WHERE playlist_id = 2`);
  await store.logLists();
  assert.deepEqual(store.log.latest('list.items', list.key)!.v, ['sid-2', 'sid-1', 'only-there']);

  // A heart from the computer on the second song, and the list deleted there.
  store.take([
    { ...desktop(3, 'song.fav', 'sid-2', true), c: '3000000.0' },
    { ...desktop(4, 'list', list.key, null), c: '3000001.0' },
  ]);
  assert.equal(await store.applyLists(), true);
  assert.deepEqual(rows('SELECT track_id FROM playlist_tracks WHERE playlist_id = 1 ORDER BY position'), [{ track_id: '8' }, { track_id: '7' }]);
  assert.deepEqual(rows('SELECT id FROM playlists ORDER BY id'), [{ id: 1 }]);
  assert.equal(await store.logLists(), 0);
});

test('a list made on the computer is made here, with its songs that are here', async () => {
  const { store, song, rows } = phone({ '7': { size: 5000, tail: 'aa' } });
  song('7', 'Glass River', 'Somebody', 187, 5000);
  store.take([
    { ...desktop(1, 'song.about', 'd7', { title: 'Glass River', artist: 'Somebody', size: 5000, tail: 'aa', dur_s: 187 }), c: '2000000.0' },
    { ...desktop(2, 'list', 'L', { name: 'Evening', pinned: true }), c: '2000001.0' },
    { ...desktop(3, 'list.items', 'L', ['d7']), c: '2000002.0' },
  ]);
  assert.equal(await store.applyLists(), true);
  assert.deepEqual(rows('SELECT name, pinned_at IS NOT NULL AS pinned FROM playlists'), [{ name: 'Evening', pinned: 1 }]);
  assert.deepEqual(rows('SELECT track_id FROM playlist_tracks'), [{ track_id: '7' }]);
  assert.equal(await store.logLists(), 0);
});

test('what is set aside and own tags go as they are, a folder from the library’s root, and come back the same', async () => {
  const { store, song, run, rows, settings } = phone({ '7': { size: 5000, tail: 'aa' } });
  settings.set('library:root', 'Music');
  song('7', 'Glass River', 'Somebody', 187, 5000);
  run(`INSERT INTO set_aside (kind, key, added_at) VALUES ('track', '7', 0), ('folder', 'Music/Old', 0), ('list', '3', 0), ('artist', 'someone', 0)`);
  run(`INSERT INTO track_tags (track_id, tag, position, source) VALUES ('7', 'calm', 0, 'manual'), ('7', 'rock', 1, 'musicbrainz')`);
  assert.equal(await store.logAsideAndTags(), 4);
  assert.equal(await store.logAsideAndTags(), 0);
  assert.deepEqual(
    store.log.missing({}, 100).filter((entry) => entry.k === 'aside' || entry.k === 'song.tags').map((entry) => [entry.key, entry.v]),
    [['artist/someone', true], ['folder/Old', true], ['track/sid-1', true], ['sid-1/calm', { at: 0 }]]
  );

  store.take([
    { ...desktop(1, 'aside', 'folder/Old', null), c: '2000000.0' },
    { ...desktop(2, 'aside', 'folder/New/Inside', true), c: '2000001.0' },
    { ...desktop(3, 'song.tags', 'sid-1/a/b', { at: 1 }), c: '2000002.0' },
  ]);
  assert.equal(await store.applyAsideAndTags(), true);
  assert.deepEqual(
    rows(`SELECT kind, key FROM set_aside ORDER BY kind, key`),
    [{ kind: 'artist', key: 'someone' }, { kind: 'folder', key: 'Music/New/Inside' }, { kind: 'list', key: '3' }, { kind: 'track', key: '7' }]
  );
  assert.deepEqual(rows(`SELECT tag FROM track_tags WHERE source = 'manual' ORDER BY position`), [{ tag: 'calm' }, { tag: 'a/b' }]);
  assert.equal(await store.logAsideAndTags(), 0);
});

test('a tape’s place and marks go both ways, the later place kept, and followed shows go from here', async () => {
  const { store, song, run, rows, places } = phone({ '9': { size: 9000, tail: 'cc' } });
  song('9', 'Chapter One', 'Reader', 3600, 9000);
  places['9'] = { positionSec: 120, durationSec: 3600, at: 5000, finished: false };
  run(`INSERT INTO tape_marks (id, track_id, position_sec, note, created_at) VALUES (1, '9', 60.5, 'here', 0)`);
  run(`INSERT INTO podcasts (feed_url, title, subscribed_at) VALUES ('https://feed', 'Show', 7)`);
  assert.equal(await store.logTapes(), 3);
  assert.equal(await store.logTapes(), 0);
  const sent = store.log.missing({}, 100);
  assert.deepEqual(sent.find((entry) => entry.k === 'tape.place')!.v, { p: 120000, d: 3600000, u: 5000, f: false });
  const mark = sent.find((entry) => entry.k === 'tape.mark')!;
  assert.deepEqual(mark.v, { sid: 'sid-1', at: 60500, note: 'here' });
  assert.deepEqual(sent.find((entry) => entry.k === 'tape.follow')!.v, { title: 'Show', next: 3, folder: 'Show', subscribed_at: 7 });

  store.take([
    { ...desktop(1, 'tape.place', 'sid-1', { p: 900000, d: 3600000, u: 9000, f: false }), c: '2000000.0' },
    { ...desktop(2, 'tape.mark', mark.key, null), c: '2000001.0' },
    { ...desktop(3, 'tape.mark', 'M2', { sid: 'sid-1', at: 1000, note: 'there' }), c: '2000002.0' },
  ]);
  assert.equal(await store.applyTapes(), true);
  assert.equal(places['9']!.positionSec, 900);
  assert.deepEqual(rows('SELECT track_id, position_sec, note FROM tape_marks'), [{ track_id: '9', position_sec: 1, note: 'there' }]);
  assert.equal(await store.logTapes(), 0);
});

test('fields edited go field by field, and the computer’s edits are written as somebody’s here', async () => {
  const { store, song, run, rows } = phone({ '7': { size: 5000, tail: 'aa' } });
  song('7', 'Glass River', 'Somebody', 187, 5000);
  run(`INSERT INTO track_metadata (track_id, status, source, title, artist, year, fetched_at) VALUES ('7', 'manual', 'manual', 'Glass River', 'Some Body', 1999, 0)`);
  assert.equal(await store.logEdits(), 3);
  assert.equal(await store.logEdits(), 0);
  assert.deepEqual(
    store.log.missing({}, 100).filter((entry) => entry.k === 'song.field').map((entry) => [entry.key, entry.v]),
    [['sid-1/title', 'Glass River'], ['sid-1/artist', 'Some Body'], ['sid-1/year', 1999]]
  );
  store.take([
    { ...desktop(1, 'song.field', 'sid-1/album', 'Rivers'), c: '2000000.0' },
    { ...desktop(2, 'song.field', 'sid-1/year', null), c: '2000001.0' },
  ]);
  assert.deepEqual(await store.applyEdits(), ['7']);
  assert.deepEqual(rows(`SELECT status, title, artist, album, year FROM track_metadata`), [
    { status: 'manual', title: 'Glass River', artist: 'Some Body', album: 'Rivers', year: null },
  ]);
  assert.equal(await store.logEdits(), 0);
  // Forgotten here, back to its file: its fields go back to their own on the computer too.
  run(`DELETE FROM track_metadata`);
  assert.equal(await store.logEdits(), 3);
});

test('words found here go once, words from a song’s own file stay here, and the computer’s are kept', async () => {
  const { store, song, run, rows } = phone({ '7': { size: 5000, tail: 'aa' }, '8': { size: 6000, tail: 'bb' } });
  song('7', 'Glass River', 'Somebody', 187, 5000);
  song('8', 'Second', 'Somebody', 200, 6000);
  run(`INSERT INTO track_lyrics (track_id, plain, synced, fetched_at, source) VALUES ('7', 'la la', NULL, 10, 'lookup'), ('8', 'own', NULL, 11, 'file')`);
  assert.equal(await store.logLyrics(), 1);
  assert.equal(await store.logLyrics(), 0);
  await store.logListening();
  store.take([
    { ...desktop(1, 'song.about', 'd8', { title: 'Second', artist: 'Somebody', size: 6000, tail: 'bb', dur_s: 200 }), c: '2000000.0' },
    { ...desktop(2, 'cache.lyrics', 'd8', { plain: 'theirs', source: 'lookup' }), c: '2000001.0' },
    { ...desktop(3, 'cache.lyrics', 'sid-1', { synced: '[00:01.00] la', source: 'lookup' }), c: '2000002.0' },
  ]);
  assert.equal(await store.applyLyrics(), true);
  assert.deepEqual(rows('SELECT track_id, plain, synced, source FROM track_lyrics ORDER BY track_id'), [
    { track_id: '7', plain: null, synced: '[00:01.00] la', source: 'lookup' },
    { track_id: '8', plain: 'own', synced: null, source: 'file' },
  ]);
  assert.equal(await store.logLyrics(), 0);
});

test('a change made here since the last sync is not written over by an earlier one from the computer', async () => {
  const { store, settings } = phone();
  settings.set('ui:theme', 'night');
  store.logSettings();
  // The computer chose aqua before this phone chose ember; neither has seen the other's yet.
  store.take([{ ...desktop(1, 'setting', 'ui:theme', 'aqua'), c: '1500000.0' }]);
  settings.set('ui:theme', 'ember');
  assert.equal(store.logSettings(), 1);
  assert.deepEqual(store.applySettings(), []);
  assert.equal(settings.get('ui:theme'), 'ember');
});

test('lists and marks both knew before they met are joined, not made twice, and twins made before are mended', async () => {
  const { store, song, run, rows } = phone({ '9': { size: 9000, tail: 'cc' } });
  song('9', 'Chapter One', 'Reader', 3600, 9000);
  run(`INSERT INTO playlists (id, name, created_at, updated_at) VALUES (1, 'Road', 0, 0), (2, 'Night', 0, 0)`);
  run(`INSERT INTO tape_marks (id, track_id, position_sec, note, created_at) VALUES (1, '9', 60, 'here', 0)`);
  await store.logLists();
  await store.logTapes();
  const own = store.log.missing({}, 100).find((entry) => entry.k === 'list' && (entry.v as { name: string }).name === 'Road')!.key;
  store.take([
    { ...desktop(1, 'song.about', 'd9', { title: 'Chapter One', artist: 'Reader', size: 9000, tail: 'cc', dur_s: 3600 }), c: '2000000.0' },
    { ...desktop(2, 'list', 'D-road', { name: 'Road' }), c: '2000001.0' },
    { ...desktop(3, 'tape.mark', 'D-mark', { sid: 'd9', at: 60200, note: 'here' }), c: '2000002.0' },
  ]);
  await store.joinKnown();
  assert.equal(await store.applyLists(), true);
  await store.applyTapes();
  assert.deepEqual(rows('SELECT id, name FROM playlists ORDER BY id'), [{ id: 1, name: 'Road' }, { id: 2, name: 'Night' }]);
  assert.deepEqual(rows('SELECT id FROM tape_marks'), [{ id: 1 }]);
  // The phone's own id for Road went where the computer's copy of it is: deleted there.
  assert.equal(store.log.latest('list', own)!.v, null);

  // Twins made by the earlier build: Night made again from the computer's, deleted here once.
  run(`INSERT INTO playlists (id, name, created_at, updated_at) VALUES (3, 'Night', 0, 0)`);
  run(`INSERT INTO sync_ids (kind, gid, local) VALUES ('list', 'D-night', '3')`);
  store.take([{ ...desktop(4, 'list', 'D-night', { name: 'Night' }), c: '2000003.0' }]);
  assert.equal(store.mendTwice(), true);
  assert.deepEqual(rows('SELECT id FROM playlists ORDER BY id'), [{ id: 1 }, { id: 2 }]);
  await store.logLists();
  assert.equal(store.log.latest('list', 'D-night')!.v, null);
});

test('a list joined to its twin, or mended into it, keeps the songs of both', async () => {
  const { store, song, run, rows } = phone({ '7': { size: 5000, tail: 'aa' }, '8': { size: 6000, tail: 'bb' } });
  song('7', 'Glass River', 'Somebody', 187, 5000);
  song('8', 'Second', 'Somebody', 200, 6000);
  run(`INSERT INTO playlists (id, name, created_at, updated_at) VALUES (1, 'Twin', 0, 0)`);
  run(`INSERT INTO playlist_tracks VALUES (1, '7', 0, 0)`);
  store.take([
    { ...desktop(1, 'song.about', 'd8', { title: 'Second', artist: 'Somebody', size: 6000, tail: 'bb', dur_s: 200 }), c: '2000000.0' },
    { ...desktop(2, 'list', 'D-twin', { name: 'Twin' }), c: '2000001.0' },
    { ...desktop(3, 'list.items', 'D-twin', ['d8', 'only-there']), c: '2000002.0' },
  ]);
  await store.applyWaiting();
  await store.joinKnown();
  await store.logLists();
  await store.applyLists();
  assert.deepEqual(rows('SELECT track_id FROM playlist_tracks WHERE playlist_id = 1 ORDER BY position'), [{ track_id: '7' }, { track_id: '8' }]);
  assert.deepEqual(store.log.latest('list.items', 'D-twin')!.v, ['sid-1', 'd8', 'only-there']);
});

test('the songs this phone has go as a list in pages, each with its sid and its place under the root, tapes marked', async () => {
  const { store, song, run, settings } = phone({ '7': { size: 5000, tail: 'aa' } });
  settings.set('library:root', 'Music');
  song('7', 'Glass River', 'Somebody', 187.4, 5000);
  run(`INSERT INTO track_files (track_id, filename, folder, title, artist, duration_sec, size, seen_at) VALUES ('9', 'Book.m4b', 'Music/Tapes/Book', 'Book', 'Reader', 3600, 9000, 0)`);
  const page = await store.songsPage(0);
  assert.deepEqual(page, {
    items: [
      { sid: 'sid-1', path: 'Glass River.mp3', size: 5000, dur_s: 187, title: 'Glass River', artist: 'Somebody' },
      { sid: 'sid-2', path: 'Tapes/Book/Book.m4b', size: 9000, dur_s: 3600, title: 'Book', artist: 'Reader', tape: true },
    ],
    next: null,
  });
  assert.equal(store.fileOf('sid-1'), '7');
});

test('a chosen cover goes by its picture’s hash, and one from the computer waits for its picture', async () => {
  const { store, song, run, rows } = phone({ '7': { size: 5000, tail: 'aa' } });
  song('7', 'Glass River', 'Somebody', 187, 5000);
  run(`INSERT INTO track_metadata (track_id, status, source, artwork_url, fetched_at) VALUES ('7', 'manual', 'manual', 'file:///art/a.jpg', 0)`);
  assert.equal(await store.logCovers(), 1);
  assert.equal(await store.logCovers(), 0);
  assert.deepEqual(store.log.latest('song.cover', 'sid-1')!.v, { hash: 'hash-of-a.jpg' });
  assert.equal(store.pictureOf('hash-of-a.jpg'), 'file:///art/a.jpg');

  store.take([{ ...desktop(1, 'song.cover', 'sid-1', { hash: 'new' }), c: '2000000.0' }]);
  assert.equal(await store.applyCovers(), false);
  assert.deepEqual(store.picturesWanted(), ['new']);
  store.pictureReceived('new', 'file:///art/new.jpg');
  assert.equal(await store.applyCovers(), true);
  assert.deepEqual(rows('SELECT artwork_url FROM track_metadata'), [{ artwork_url: 'file:///art/new.jpg' }]);
  assert.equal(await store.logCovers(), 0);
});

test('a cover a lookup found goes once by its hash, and one the computer found is worn here and not said back', async () => {
  const { store, song, run, rows } = phone({ '7': { size: 5000, tail: 'aa' }, '8': { size: 6000, tail: 'bb' } });
  song('7', 'Glass River', 'Somebody', 187, 5000);
  song('8', 'Paper Moon', 'Somebody', 200, 6000);
  run(`INSERT INTO track_metadata (track_id, status, source, artwork_url, fetched_at) VALUES ('7', 'matched', 'itunes', 'file:///art/found.jpg', 0)`);
  assert.equal(await store.logFoundCovers(), 1);
  assert.equal(await store.logFoundCovers(), 0);
  assert.deepEqual(store.log.latest('cache.lookup', 'sid-1/cover')!.v, { hash: 'hash-of-found.jpg' });
  // Not an edit's: none goes as song.cover.
  assert.equal(await store.logCovers(), 0);

  // The computer found one for the other song, which has no picture of the app's own.
  const other = (await store.sidsFor(['8'])).get('8')!;
  store.take([{ ...desktop(1, 'cache.lookup', `${other}/cover`, { hash: 'theirs' }), c: '2000000.0' }]);
  assert.equal(await store.applyFoundCovers(), false);
  assert.deepEqual(store.picturesWanted(), ['theirs']);
  store.pictureReceived('theirs', 'file:///art/theirs.jpg');
  assert.equal(await store.applyFoundCovers(), true);
  assert.deepEqual(rows(`SELECT track_id, artwork_url FROM shared_covers`), [{ track_id: '8', artwork_url: 'file:///art/theirs.jpg' }]);
  assert.deepEqual(rows(`SELECT track_id FROM track_metadata WHERE track_id = '8'`), []);
  // Worn here, and not said back.
  assert.equal(await store.logFoundCovers(), 0);
});

test('a found cover on a song edited since goes too, unless it is the cover chosen for it', async () => {
  const { store, song, run } = phone({ '7': { size: 5000, tail: 'aa' }, '8': { size: 6000, tail: 'bb' } });
  song('7', 'The Emptiness Machine', 'Linkin Park', 190, 5000);
  song('8', 'Glass River', 'Somebody', 187, 6000);
  // Edited on the computer: the row is an edit's, its found cover kept (13 Dec).
  run(`INSERT INTO track_metadata (track_id, status, source, artwork_url, fetched_at) VALUES ('7', 'manual', 'manual', 'file:///art/found.jpg', 0)`);
  // Chosen by somebody: it goes as the song's cover, and only so.
  run(`INSERT INTO track_metadata (track_id, status, source, artwork_url, fetched_at) VALUES ('8', 'manual', 'manual', 'file:///art/chosen.jpg', 0)`);
  assert.equal(await store.logCovers(), 2);
  // The edited song's found cover went as its chosen one too (`logCovers` says every edit's): neither is said twice.
  assert.equal(await store.logFoundCovers(), 0);
  // A cover found for it after the edit, a new picture, goes as a found one.
  run(`UPDATE track_metadata SET artwork_url = 'file:///art/later.jpg' WHERE track_id = '7'`);
  assert.equal(await store.logFoundCovers(), 1);
});

test('a download’s sleeve goes as a found cover where the song wears it, and not where its row has one', async () => {
  const { store, song, run, sleeves } = phone({ '7': { size: 5000, tail: 'aa' }, '8': { size: 6000, tail: 'bb' }, '9': { size: 7000, tail: 'cc' } });
  song('7', 'Goodbye Nostalgia', 'Coda', 271, 5000);
  song('8', 'Believe me', 'Takeshi Abo', 131, 6000);
  song('9', 'Glass River', 'Somebody', 187, 7000);
  sleeves.push({ track: '7', uri: 'file:///art/sleeve7.jpg' }, { track: '8', uri: 'file:///art/sleeve8.jpg' }, { track: '9', uri: 'file:///art/sleeve9.jpg' });
  // One with a cover of its own in its row, one whose cover was taken off: neither wears its sleeve.
  run(`INSERT INTO track_metadata (track_id, status, source, artwork_url, fetched_at) VALUES ('8', 'matched', 'itunes', 'file:///art/found.jpg', 0)`);
  run(`INSERT INTO track_metadata (track_id, status, source, artwork_url, fetched_at, cover_removed_at) VALUES ('9', 'manual', 'manual', NULL, 0, 1)`);
  assert.equal(await store.logFoundCovers(), 2);
  const sids = await store.sidsFor(['7', '8']);
  assert.deepEqual(store.log.latest('cache.lookup', `${sids.get('7')}/cover`)!.v, { hash: 'hash-of-sleeve7.jpg' });
  assert.deepEqual(store.log.latest('cache.lookup', `${sids.get('8')}/cover`)!.v, { hash: 'hash-of-found.jpg' });
  assert.equal(await store.logFoundCovers(), 0);
});

test('two copies of one file, their sids joined, say their own fields and covers once, not by turns', async () => {
  const { store, song, run } = phone({ '7': { size: 5000, tail: 'aa' }, '8': { size: 5000, tail: 'aa' } });
  song('7', 'The Mist', 'Christopher Larkin', 95, 5000);
  song('8', 'Silksong', 'Christopher Larkin', 95, 5000);
  run(`INSERT INTO track_metadata (track_id, status, source, title, track_number, artwork_url, fetched_at) VALUES ('7', 'manual', 'manual', 'The Mist', 22, 'file:///art/c.jpg', 0)`);
  run(`INSERT INTO track_metadata (track_id, status, source, title, track_number, artwork_url, fetched_at) VALUES ('8', 'manual', 'manual', 'Silksong', 53, 'file:///art/c.jpg', 0)`);
  const sids = await store.sidsFor(['7', '8']);
  // The computer found them one file and joined the first's sid to the second's.
  store.take([{ ...desktop(1, 'song.alias', sids.get('7')!, { to: sids.get('8') }), c: '2000000.0' }]);
  const first = (await store.logEdits()) + (await store.logCovers()) + (await store.logFoundCovers());
  assert.ok(first > 0);
  assert.deepEqual(store.log.latest('song.field', `${sids.get('8')}/title`)!.v, 'Silksong');
  for (let round = 0; round < 3; round++) {
    assert.equal(await store.logEdits(), 0);
    assert.equal(await store.logCovers(), 0);
    assert.equal(await store.logFoundCovers(), 0);
  }
});

test('the computer’s songs that came into its library after the two met are those to bring by themselves', () => {
  const { store, song } = phone({ '7': { size: 5000, tail: 'aa' } });
  song('7', 'Glass River', 'Somebody', 187, 5000);
  store.take([
    { ...desktop(1, 'song.about', 'old', { title: 'Old', size: 1, dur_s: 1, path: 'A/old.mp3', added: 50 }), c: '2000000.0' },
    { ...desktop(2, 'song.about', 'new', { title: 'New', size: 2, dur_s: 2, path: 'A/new.mp3', added: 150 }), c: '2000001.0' },
    { ...desktop(3, 'song.about', 'here', { title: 'Glass River', size: 5000, dur_s: 187, path: 'B/glass.mp3', added: 200 }), c: '2000002.0' },
    { ...desktop(4, 'song.about', 'unsaid', { title: 'Unsaid', size: 3, dur_s: 3, path: 'A/unsaid.mp3' }), c: '2000003.0' },
  ]);
  assert.deepEqual(store.newThere('desktop', 100).map((item) => item.sid), ['new']);
});

test('a tape from the computer goes into this phone’s own tapes folder, and its listens wait for it', async () => {
  const { store, run, settings, rows } = phone();
  settings.set('library:root', 'Music');
  run(`INSERT INTO track_files (track_id, filename, folder, title, artist, duration_sec, size, seen_at) VALUES ('9', 'a.m4b', 'Music/Kasetler/Book', 'A', 'R', 60, 9, 0)`);
  const item = (path: string, tape?: boolean) => ({ sid: 's', path, size: 1, dur_s: 1, title: 't', artist: null, ...(tape ? { tape } : {}) });
  assert.equal(store.placeOf(item('Tapes/Book/b.m4b')), 'Kasetler/Book/b.m4b');
  assert.equal(store.placeOf(item('Loose/b.m4b', true)), 'Kasetler/Loose/b.m4b');
  assert.equal(store.placeOf(item('Rock/x.mp3')), 'Rock/x.mp3');

  store.take([
    { ...desktop(1, 'song.about', 'there', { title: 'Far Book', size: 500, dur_s: 60, path: 'Tapes/Far/far.m4b' }), c: '2000000.0' },
    { ...desktop(2, 'tape.listen', 'there', { at: 1, heard: 1000 }), c: '2000001.0' },
  ]);
  await store.applyWaiting();
  assert.deepEqual(store.log.waiting().map((entry) => entry.k), ['tape.listen']);
  assert.deepEqual(rows('SELECT * FROM tape_listens'), []);
});

test('songs that came into the library after the two met are named at a sync, with when they came', async () => {
  const { store, song } = phone({ '7': { size: 5000, tail: 'aa' } });
  song('7', 'Glass River', 'Somebody', 187, 5000);
  assert.equal(await store.nameNew(200), 0);
  assert.equal(await store.nameNew(100), 1);
  assert.equal(await store.nameNew(100), 0);
  assert.equal((store.log.latest('song.about', 'sid-1')!.v as { added: number }).added, 123);
});

test('a song named before its file was in the library is said again in full once it is, under the same sid', async () => {
  // Filed under its record as the download lands, a moment before the library has read the file (13 Dec).
  const { store, song } = phone({ '9': { size: 7000, tail: 'bb' } });
  const sid = (await store.sidsFor(['9'])).get('9')!;
  assert.equal((store.log.latest('song.about', sid)!.v as { path?: string }).path, undefined);
  song('9', 'Bone Bottom', 'Christopher Larkin', 120, 7000);
  assert.equal(await store.nameNew(0), 1);
  const about = store.log.latest('song.about', sid)!.v as { path: string; size: number; tail: string; title: string };
  assert.ok(about.path.length > 0);
  assert.equal(about.size, 7000);
  assert.equal(about.tail, 'bb');
  assert.equal(about.title, 'Bone Bottom');
  assert.equal((await store.sidsFor(['9'])).get('9'), sid);
  // Said once: not again at the next.
  assert.equal(await store.nameNew(0), 0);
});

test('a show followed on the computer is followed here, and let go of when it lets go of it', async () => {
  const { store, rows } = phone();
  store.take([{ ...desktop(1, 'tape.follow', 'https://feed', { title: 'Show', next: 2, folder: 'Show', subscribed_at: 9, author: 'Them' }), c: '2000000.0' }]);
  assert.equal(await store.applyTapes(), true);
  assert.deepEqual(rows('SELECT feed_url, title, author, next_count, folder, subscribed_at FROM podcasts'), [
    { feed_url: 'https://feed', title: 'Show', author: 'Them', next_count: 2, folder: 'Show', subscribed_at: 9 },
  ]);
  assert.equal(await store.logTapes(), 0);
  const gone: string[] = [];
  store.take([{ ...desktop(2, 'tape.follow', 'https://feed', null), c: '2000001.0' }]);
  assert.equal(await store.applyTapes(gone), true);
  assert.deepEqual(rows('SELECT * FROM podcasts'), []);
  assert.deepEqual(gone, ['Show']);
});

test('a look at what changed here writes nothing once there is nothing new, which is how the next is known to be needless', async () => {
  const { store, song, run, rows, settings, places } = phone({ '7': { size: 5000, tail: 'aa' } });
  song('7', 'Glass River', 'Somebody', 187, 5000);
  run(`INSERT INTO playlists (id, name, created_at, updated_at) VALUES (1, 'Evening', 5, 5)`);
  run(`INSERT INTO playlist_tracks VALUES (1, '7', 0, 0)`);
  run(`INSERT INTO track_tags (track_id, tag, position, source) VALUES ('7', 'calm', 0, 'manual')`);
  settings.set('ui:theme', 'night');
  places['7'] = { positionSec: 40, durationSec: 187, at: 900, finished: false };
  const look = async () => {
    await store.nameNew(1);
    await store.joinKnown();
    store.mendTwice();
    store.logSettings();
    await store.logLists();
    await store.logAsideAndTags();
    await store.logTapes();
    await store.logEdits();
    await store.logCovers();
    await store.logFoundCovers();
    await store.logLyrics();
    return rows<{ n: number }>('SELECT total_changes() AS n')[0]!.n;
  };
  const first = await look();
  const second = await look();
  assert.ok(first > 0);
  assert.equal(second, first);
});

test('a song whose file cannot be read is said once, and in full if it can be later', async () => {
  const files: Record<string, Print> = {};
  const { store, song } = phone(files);
  const sid = (await store.sidsFor(['9'])).get('9')!;
  song('9', 'Gone Away', 'Somebody', 0, 0);
  // Its path is new to say; its fingerprint is not to be had.
  assert.equal(await store.nameNew(0), 1);
  assert.equal(await store.nameNew(0), 0);
  files['9'] = { size: 7000, tail: 'bb' };
  assert.equal(await store.nameNew(0), 1);
  assert.equal((store.log.latest('song.about', sid)!.v as { size: number }).size, 7000);
  assert.equal(await store.nameNew(0), 0);
});

test('a found cover of a song whose twin, which its sid was made for, is gone is said once', async () => {
  const { store, song, run } = phone({ '7': { size: 5000, tail: 'aa' }, '8': { size: 5000, tail: 'aa' } });
  song('7', 'The Mist', 'Christopher Larkin', 95, 5000);
  song('8', 'The Mist', 'Christopher Larkin', 95, 5000);
  const sids = await store.sidsFor(['7', '8']);
  store.take([{ ...desktop(1, 'song.alias', sids.get('7')!, { to: sids.get('8') }), c: '2000000.0' }]);
  // Only the first wears a picture: the sid the two share was made for the second.
  run(`INSERT INTO shared_covers (track_id, artwork_url, shared_at) VALUES ('7', 'file:///art/c.jpg', 0)`);
  assert.equal(await store.logFoundCovers(), 1);
  assert.equal(await store.logFoundCovers(), 0);
});

test('two pictures of the same bytes are each read once, and a look with nothing new writes nothing for them', async () => {
  const { store, song, run, rows, hashed } = phone({ '7': { size: 5000, tail: 'aa' }, '8': { size: 6000, tail: 'bb' } });
  song('7', 'Glass River', 'Somebody', 187, 5000);
  song('8', 'Stone River', 'Somebody', 120, 6000);
  // One record's cover, kept for each of its songs under a name of its own.
  run(`INSERT INTO shared_covers (track_id, artwork_url, shared_at) VALUES ('7', 'file:///art/same-a.jpg', 0), ('8', 'file:///art/same-b.jpg', 0)`);
  const written = () => rows<{ n: number }>('SELECT total_changes() AS n')[0]!.n;
  assert.equal(await store.logFoundCovers(), 2);
  const after = written();
  assert.equal(await store.logFoundCovers(), 0);
  assert.equal(await store.logFoundCovers(), 0);
  assert.equal(written(), after);
  assert.equal(hashed.length, 2);
});

test('a trim goes as it is here, comes from the computer, and is taken off on both', async () => {
  const { store, song, run, rows } = phone({ '7': { size: 5000, tail: 'aa' } });
  song('7', 'Glass River', 'Somebody', 187, 5000);
  run(`INSERT INTO song_trims VALUES ('7', 5000, NULL)`);
  assert.equal(await store.logTrims(), 1);
  assert.equal(await store.logTrims(), 0);
  assert.deepEqual(store.log.latest('song.trim', 'sid-1')!.v, { from: 5000, to: null });

  store.take([{ ...desktop(1, 'song.trim', 'sid-1', { from: 0, to: 180000 }), c: '2000000.0' }]);
  assert.equal(await store.applyTrims(), true);
  assert.deepEqual(rows('SELECT * FROM song_trims'), [{ track_id: '7', from_ms: 0, to_ms: 180000 }]);
  assert.equal(await store.logTrims(), 0);

  run('DELETE FROM song_trims');
  assert.equal(await store.logTrims(), 1);
  assert.equal(store.log.latest('song.trim', 'sid-1')!.v, null);

  // Of a song this phone has not got: kept waiting for it.
  store.take([{ ...desktop(2, 'song.trim', 'only-there', { from: 1000, to: null }), c: '3000000.0' }]);
  assert.equal(await store.applyTrims(), false);
  assert.equal(store.log.waiting(['song.trim']).length, 1);
});
