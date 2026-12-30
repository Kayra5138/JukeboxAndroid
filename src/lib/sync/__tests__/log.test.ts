import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import { migrate, type MigrationTarget } from '../../db/migrations.ts';
import { localTick, readHlc, seenTick, writeHlc, MAX_COUNTER, ZERO } from '../hlc.ts';
import { GAP, syncLog, type Entry, type SyncDb } from '../log.ts';

/** The vectors both apps are held to (data/sync-vectors.json, the desktop's copy the same). */
const vectors = JSON.parse(readFileSync(new URL('../../../../data/sync-vectors.json', import.meta.url), 'utf8'));

/** A real database with the app's schema, since the log is its queries. */
function open(): SyncDb {
  const raw = new DatabaseSync(':memory:');
  const target: MigrationTarget = Object.assign(raw, {
    execSync: (sql: string) => raw.exec(sql),
    getFirstSync: <T,>(sql: string) => (raw.prepare(sql).get() as T) ?? null,
  });
  migrate(target);
  return {
    all: <T,>(sql: string, ...params: (string | number | null)[]) => raw.prepare(sql).all(...params).map((row) => ({ ...row })) as T[],
    run: (sql, ...params) => {
      raw.prepare(sql).run(...params);
    },
    transaction: (work) => {
      raw.exec('BEGIN');
      try {
        work();
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

test('the clock steps as the shared vectors say', () => {
  for (const one of vectors.hlc) {
    const last = readHlc(one.last)!;
    if ('now' in one) assert.equal(writeHlc(localTick(last, one.now)), one.local);
    else assert.equal(writeHlc(seenTick(last, readHlc(one.seen)!)), one.after);
  }
  assert.deepEqual(localTick({ ms: 1005, counter: MAX_COUNTER }, 1005), { ms: 1006, counter: 0 });
  assert.equal(readHlc('1005.65536'), null);
});

test('the latest entry is the state, plays add up, as the shared vectors say', () => {
  for (const one of vectors.latest_wins) {
    const log = syncLog(open());
    for (const entry of one.ops as Entry[]) log.keep(entry, true);
    for (const [where, value] of Object.entries(one.state)) {
      if (where === 'plays') continue;
      const [kind, key] = where.split('|');
      assert.deepEqual(log.latest(kind!, key!)?.v ?? null, value, one.name);
    }
    assert.equal(log.missing({}, 1000).filter((entry) => entry.k === 'play').length, one.state.plays, one.name);
  }
});

test('changes made here are numbered without gaps, found oldest first, and a batch with a hole is refused', () => {
  const log = syncLog(open());
  let clock = ZERO;
  for (const [now, key] of [[1000, 'a'], [1000, 'b'], [900, 'c']] as const) {
    clock = log.record('me', clock, now, 'song.fav', key, true).clock;
  }
  assert.deepEqual(log.vector(), { me: 3 });
  assert.deepEqual(log.missing({ me: 1 }, 10).map((entry) => [entry.s, entry.c]), [[2, '1000.1'], [3, '1000.2']]);
  assert.deepEqual(log.missing({}, 2).map((entry) => entry.key), ['a', 'b']);

  const theirs = (s: number): Entry => ({ d: 'them', s, c: `${2000 + s}.0`, k: 'play', key: 'x', v: { at: s } });
  assert.equal(log.newIn([theirs(2)]), GAP);
  assert.deepEqual((log.newIn([theirs(2), theirs(1)]) as Entry[]).map((entry) => entry.s), [1, 2]);
  log.keep(theirs(1), true);
  assert.deepEqual((log.newIn([theirs(1), theirs(2)]) as Entry[]).map((entry) => entry.s), [2]);
});

test('only what is superseded and acknowledged is compacted, and never a play', () => {
  const log = syncLog(open());
  let clock = ZERO;
  for (const [kind, key] of [['song.fav', 'a'], ['song.fav', 'a'], ['play', 'a'], ['play', 'a']] as const) {
    clock = log.record('me', clock, 1000, kind, key, true).clock;
  }
  log.compact({ me: 4 });
  assert.deepEqual(log.missing({}, 10).map((entry) => [entry.s, entry.k]), [[2, 'song.fav'], [3, 'play'], [4, 'play']]);
  // The vector stays: a seq once given is never given again.
  assert.deepEqual(log.vector(), { me: 4 });
});
