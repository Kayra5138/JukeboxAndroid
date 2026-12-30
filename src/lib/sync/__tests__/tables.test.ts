import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SYNC_IDS, SYNC_TABLES } from '../../db/migrations.ts';

/*
  The desktop makes the same tables from the protocol's text and its own test
  holds them to it: so the phone's migration is held to the same text here,
  word for word, spacing aside.
*/
const words = (sql: string) => sql.replace(/\s+/g, ' ').trim();

test('the sync tables are made from the protocol’s own text', () => {
  const doc = readFileSync(new URL('../../../../docs/sync-protocol.md', import.meta.url), 'utf8');
  const sql = /### 5\.3[\s\S]*?```sql\n([\s\S]*?)```/.exec(doc)?.[1];
  assert.ok(sql, 'the protocol has its tables in §5.3');
  assert.equal(words(SYNC_TABLES + SYNC_IDS), words(sql));
});
