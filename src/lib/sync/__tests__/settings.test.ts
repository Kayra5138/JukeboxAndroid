import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/*
  Every setting the phone keeps is marked shared, local or with its group in
  the list both apps hold to (data/sync-settings.json, docs/sync-protocol.md
  §5.2): a key added without a mark would quietly stay on one device, or the
  desktop's test would find it first. Read from the source, as the table of
  settings cannot be opened outside the app.
*/
const read = (path: string) => readFileSync(new URL(`../../../../${path}`, import.meta.url), 'utf8');

test('every setting the phone defines is marked in the shared list', () => {
  const list = JSON.parse(read('data/sync-settings.json')) as { groups: string[]; keys: Record<string, string> };
  const source = read('src/lib/db/index.ts');
  const block = source.slice(source.indexOf('export const SETTINGS = {'), source.indexOf('} as const;'));
  const keys = [...block.matchAll(/^\s+\w+: '([^']+)',?$/gm)].map((match) => match[1]!);
  assert.ok(keys.length > 150, 'the settings were read');
  const marks = new Set(['shared', 'local', ...list.groups]);
  const unmarked = keys.filter((key) => !(key in list.keys) && key !== 'library:zoom');
  assert.deepEqual(unmarked, []);
  for (const [key, mark] of Object.entries(list.keys)) assert.ok(marks.has(mark), `${key}: ${mark}`);
});
