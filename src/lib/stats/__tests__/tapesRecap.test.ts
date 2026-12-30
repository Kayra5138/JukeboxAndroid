import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { TapeGroup, TapePart } from '../../tapes/groups.ts';
import { tapesRecapOf } from '../tapesRecap.ts';

const part = (id: string): TapePart => ({ id, title: id, artist: null, folder: null, filename: null });
const group = (key: string, kind: TapeGroup<TapePart>['kind'], ids: string[]): TapeGroup<TapePart> => ({
  key,
  kind,
  name: key,
  by: null,
  image: null,
  parts: ids.map(part),
  feed: null,
  folder: null,
});

describe("a period's tapes", () => {
  const groups = [group('show', 'show', ['e1', 'e2', 'e3']), group('book', 'book', ['b1', 'b2']), group('one', 'single', ['s1']), group('quiet', 'single', ['q1'])];
  const heard = new Map([
    ['e1', { plays: 1, seconds: 600 }],
    ['e2', { plays: 1, seconds: 900 }],
    ['b1', { plays: 2, seconds: 1200 }],
    ['s1', { plays: 1, seconds: 3000 }],
  ]);
  const places = new Map([
    ['b1', { positionSec: 1000, durationSec: 1000, finished: true }],
    ['b2', { positionSec: 250, durationSec: 1000, finished: false }],
    ['s1', { positionSec: 3000, durationSec: 3000, finished: true }],
  ]);
  const recap = tapesRecapOf(groups, heard, (id) => places.get(id) ?? null)!;

  it('counts only the tapes listened to, longest first', () => {
    assert.deepEqual(recap.lines.map((line) => [line.key, line.seconds]), [['one', 3000], ['show', 1500], ['book', 1200]]);
    assert.equal(recap.seconds, 5700);
    assert.equal(recap.heard, 3);
  });

  it('says how many episodes of a show, and how far through a book', () => {
    assert.deepEqual(recap.lines.find((line) => line.key === 'show')!.status, { kind: 'episodes', count: 2 });
    assert.deepEqual(recap.lines.find((line) => line.key === 'book')!.status, { kind: 'progress', share: 0.625 });
    assert.deepEqual(recap.lines.find((line) => line.key === 'one')!.status, { kind: 'finished' });
    assert.equal(recap.finished, 1);
  });

  it('is nothing in a period with no tapes', () => {
    assert.equal(tapesRecapOf(groups, new Map(), () => null), null);
  });
});
