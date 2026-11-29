import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { AT_FOOT, landing, placeOf, placeText } from '../buttonPlace.ts';

describe('placeOf', () => {
  it('reads a place as it is kept', () => {
    assert.deepEqual(placeOf('left:120'), { side: 'left', up: 120 });
    assert.deepEqual(placeOf(placeText({ side: 'right', up: 33.6 })), { side: 'right', up: 34 });
  });

  it('starts at the foot of the right side, for nothing or anything else', () => {
    assert.deepEqual(placeOf(null), AT_FOOT);
    assert.deepEqual(placeOf('middle:4'), AT_FOOT);
    assert.deepEqual(placeOf('left:-5'), AT_FOOT);
  });
});

describe('landing', () => {
  // A screen 400 wide, the button 48 across, 14 in from either side.
  const at = { leftEdge: 14, rightEdge: 338, size: 48, width: 400, highest: 600, catchAt: 24 };

  it('goes to the nearer side, judged by its middle', () => {
    assert.equal(landing({ ...at, from: AT_FOOT, dx: -150, dy: -200 }).side, 'right');
    assert.equal(landing({ ...at, from: AT_FOOT, dx: -170, dy: -200 }).side, 'left');
    assert.equal(landing({ ...at, from: { side: 'left', up: 0 }, dx: 200, dy: 0 }).side, 'right');
  });

  it('stays at the height it was let go at, between the foot and the highest', () => {
    assert.equal(landing({ ...at, from: AT_FOOT, dx: 0, dy: -200 }).up, 200);
    assert.equal(landing({ ...at, from: AT_FOOT, dx: 0, dy: -900 }).up, 600);
    assert.equal(landing({ ...at, from: { side: 'right', up: 100 }, dx: 0, dy: 300 }).up, 0);
  });

  it('goes back to the foot when let go near it', () => {
    assert.equal(landing({ ...at, from: { side: 'right', up: 100 }, dx: 0, dy: 80 }).up, 0);
  });
});
