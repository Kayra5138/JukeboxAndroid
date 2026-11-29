import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { laidAt, laidEvenly, nextSpan, sameSpan, spanBetween, type Span } from '../rowWindow.ts';

describe('the rows between two heights', () => {
  const laid = laidEvenly(100, 50);

  it('are those any part of which is there', () => {
    assert.deepEqual(spanBetween(laid, 0, 100), { first: 0, last: 1 });
    assert.deepEqual(spanBetween(laid, 120, 260), { first: 2, last: 5 });
  });

  it('stop at the ends of the rows', () => {
    assert.deepEqual(spanBetween(laid, -400, 75), { first: 0, last: 1 });
    assert.deepEqual(spanBetween(laid, 4900, 9000), { first: 98, last: 99 });
  });

  it('are none, at the nearer end, where the heights are off the rows', () => {
    assert.deepEqual(spanBetween(laid, -900, -100), { first: 0, last: -1 });
    assert.deepEqual(spanBetween(laid, 5000, 5600), { first: 100, last: 99 });
    assert.deepEqual(spanBetween(laidEvenly(0, 50), 0, 600), { first: 0, last: -1 });
  });
});

describe('the rows put up next', () => {
  const seen: Span = { first: 40, last: 52 };
  const wanted: Span = { first: 20, last: 72 };

  it('are those in sight and a few more, the way the page is going first', () => {
    assert.deepEqual(nextSpan({ first: 0, last: -1 }, seen, wanted, 4, true), { first: 40, last: 56 });
    assert.deepEqual(nextSpan({ first: 0, last: -1 }, seen, wanted, 4, false), { first: 36, last: 52 });
  });

  it('grow a step at a time to all that is wanted, and then stay', () => {
    let have: Span = { first: 0, last: -1 };
    let steps = 0;
    while (!sameSpan(have, wanted)) {
      const next = nextSpan(have, seen, wanted, 4, true);
      assert.ok(next.last - next.first - (have.last - have.first) <= 13 + 4);
      have = next;
      steps += 1;
      assert.ok(steps < 40);
    }
    assert.deepEqual(nextSpan(have, seen, wanted, 4, true), wanted);
  });

  it('let go of what is no longer wanted', () => {
    assert.deepEqual(nextSpan({ first: 0, last: 60 }, seen, wanted, 0, true), { first: 20, last: 60 });
  });

  it('begin again from what is in sight where the page was taken elsewhere', () => {
    assert.deepEqual(nextSpan({ first: 300, last: 360 }, seen, wanted, 4, true), { first: 40, last: 56 });
    assert.deepEqual(nextSpan({ first: 0, last: 30 }, seen, wanted, 0, true), seen);
  });

  it('begin at the end of the rows nearer the screen where none is in sight', () => {
    // The heading fills the screen, the rows start under it.
    assert.deepEqual(nextSpan({ first: 0, last: -1 }, { first: 0, last: -1 }, { first: 0, last: 9 }, 4, true), { first: 0, last: 3 });
  });
});

describe('rows of uneven heights', () => {
  const laid = laidAt([0, 40, 140, 240, 280]);

  it('know their count, their height and where each begins', () => {
    assert.equal(laid.count, 4);
    assert.equal(laid.height, 280);
    assert.equal(laid.topOf(2), 140);
    assert.equal(laid.topOf(4), 280);
  });

  it('find the row at a height, the first or the last past either end', () => {
    assert.equal(laid.at(-5), 0);
    assert.equal(laid.at(39), 0);
    assert.equal(laid.at(40), 1);
    assert.equal(laid.at(239), 2);
    assert.equal(laid.at(1000), 3);
    assert.deepEqual(spanBetween(laid, 50, 250), { first: 1, last: 3 });
  });
});
