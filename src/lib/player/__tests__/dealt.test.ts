import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isDealt, startsWith } from '../dealt.ts';

const of = (...ids: string[]) => ids.map((id) => ({ id }));
const record = of('a', 'b', 'c', 'd');

describe('isDealt', () => {
  it('is a record playing in another order', () => {
    assert.equal(isDealt(of('c', 'a', 'd', 'b'), record), true);
  });

  it('is not a record playing in its own order', () => {
    assert.equal(isDealt(of('a', 'b', 'c', 'd'), record), false);
  });

  it('allows songs found to follow it', () => {
    assert.equal(isDealt(of('b', 'a', 'c', 'd', 'x', 'y'), record), true);
  });

  it('is not a queue that holds more than the record before its end', () => {
    assert.equal(isDealt(of('b', 'x', 'a', 'c', 'd'), record), false);
    assert.equal(isDealt(of('b', 'a', 'c'), record), false);
  });

  it('is not a single song, which has no order to lose', () => {
    assert.equal(isDealt(of('a'), of('a')), false);
  });
});

describe('startsWith', () => {
  const ids = new Set(['a', 'b', 'c', 'd']);

  it('is a record played in its own order or another', () => {
    assert.equal(startsWith(of('a', 'b', 'c', 'd'), ids), true);
    assert.equal(startsWith(of('c', 'a', 'd', 'b'), ids), true);
  });

  it('allows songs found to follow it', () => {
    assert.equal(startsWith(of('b', 'a', 'c', 'd', 'x'), ids), true);
  });

  it('is not a queue holding it among more', () => {
    assert.equal(startsWith(of('x', 'a', 'b', 'c', 'd'), ids), false);
    assert.equal(startsWith(of('a', 'b', 'x', 'c', 'd'), ids), false);
  });

  it('is not a queue holding only some of it', () => {
    assert.equal(startsWith(of('a', 'b'), ids), false);
  });

  it('is not a queue with one of it twice', () => {
    assert.equal(startsWith(of('a', 'a', 'b', 'c'), ids), false);
  });
});
