import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { endMoved, playedSec, trimWithin } from '../trim.ts';

describe('a trimmed song', () => {
  it('is played from its start to its end, and is as long as what is left', () => {
    assert.deepEqual(trimWithin({ from: 5000, to: 180000 }, 200000), { from: 5000, to: 180000 });
    assert.equal(playedSec(200, { from: 5000, to: 180000 }), 175);
    assert.equal(playedSec(200, { from: 5000, to: null }), 195);
    assert.equal(playedSec(200, null), 200);
  });

  it('is played whole where the trim does not fit its file', () => {
    assert.equal(trimWithin({ from: 0, to: 250000 }, 200000), null);
    assert.equal(trimWithin({ from: 199500, to: null }, 200000), null);
    assert.equal(playedSec(200, { from: 300000, to: null }), 200);
  });

  it('keeps a second between its ends as they are moved', () => {
    assert.deepEqual(endMoved({ from: 0, to: 10000 }, 'from', 9800, 200000), { from: 9000, to: 10000 });
    assert.deepEqual(endMoved({ from: 5000, to: 10000 }, 'to', 2000, 200000), { from: 5000, to: 6000 });
    assert.deepEqual(endMoved({ from: 5000, to: 10000 }, 'to', 999999, 200000), { from: 5000, to: 200000 });
    assert.deepEqual(endMoved({ from: 5000, to: 10000 }, 'from', -20, 200000), { from: 0, to: 10000 });
  });
});
