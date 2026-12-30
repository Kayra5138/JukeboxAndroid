import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { TapePlace } from '../places.ts';
import { finishedLast, heardOf, readingFirst } from '../shelves.ts';

const place = (positionSec: number, durationSec: number, finished = false): TapePlace => ({ positionSec, durationSec, at: 1, finished });

describe('a tape on the bookcase', () => {
  const parts = [
    { id: '1', durationSec: 600 },
    { id: '2', durationSec: 600 },
    { id: '3', durationSec: 600 },
  ];

  it('is not begun with no part listened to, all its parts new', () => {
    assert.deepEqual(heardOf(parts, new Map()), { share: 0, begun: false, finished: false, fresh: 3, seconds: 1800 });
  });

  it('is part way through, by the share of all its length heard', () => {
    const heard = heardOf(parts, new Map([['1', place(600, 600, true)], ['2', place(300, 600)]]));
    assert.equal(heard.share, 0.5);
    assert.equal(heard.begun, true);
    assert.equal(heard.finished, false);
    assert.equal(heard.fresh, 1);
  });

  it('is finished once every part is', () => {
    const all = new Map(parts.map((part) => [part.id, place(600, 600, true)]));
    assert.equal(heardOf(parts, all).finished, true);
    assert.equal(heardOf(parts, all).share, 1);
  });

  it('takes a few seconds in for not begun', () => {
    assert.equal(heardOf(parts, new Map([['1', place(4, 600)]])).begun, false);
  });

  it('stands the finished at the end of the shelf, the rest as they were', () => {
    const item = (name: string, finished: boolean) => ({ name, heard: { share: 0, begun: false, finished, fresh: 0, seconds: 0 } });
    assert.deepEqual(
      finishedLast([item('a', true), item('b', false), item('c', true), item('d', false)]).map((one) => one.name),
      ['b', 'd', 'a', 'c']
    );
  });

  it('stands the books being read first, then the rest, the finished last', () => {
    const book = (name: string, begun: boolean, finished: boolean) => ({ name, heard: { share: 0, begun, finished, fresh: 0, seconds: 0 } });
    assert.deepEqual(
      readingFirst([book('done', true, true), book('new', false, false), book('reading', true, false), book('other', false, false)]).map((one) => one.name),
      ['reading', 'new', 'other', 'done']
    );
  });
});
