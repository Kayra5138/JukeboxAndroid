import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BACK_SPEED, outAfter, settle, startHiding, type Hiding } from '../hideOnScroll.ts';

const CONTENT = 8000;
const FRAME = 800;
const ROOM = 120;
const SLOW = BACK_SPEED / 4;
const QUICK = BACK_SPEED * 2;

/** How far the bar is out after scrolling through [steps] at [speed], from [state] or the top. */
function through(steps: number[], state: Hiding = startHiding(), speed = SLOW): { out: number; back: boolean } {
  let now = { out: 0, back: false };
  for (const at of steps) now = outAfter(state, at, speed, CONTENT, FRAME, ROOM);
  return now;
}

/** Steps of ten points from [from] to [to]. */
function run(from: number, to: number): number[] {
  const steps: number[] = [];
  const by = to > from ? 10 : -10;
  for (let at = from; by > 0 ? at <= to : at >= to; at += by) steps.push(at);
  return steps;
}

describe('the bar along the top as a list is scrolled', () => {
  it('goes up with the list, point for point, as far as its height', () => {
    const state = startHiding();
    assert.equal(through(run(0, 50), state).out, 50);
    assert.equal(through(run(50, 90), state).out, 90);
    assert.equal(through(run(90, 600), state).out, ROOM);
  });

  it('stays out of the way while the list is pulled back slowly', () => {
    const state = startHiding();
    through(run(0, 1000), state);
    assert.equal(through(run(1000, 600), state, SLOW).out, ROOM);
  });

  it('comes back all at once when the list is pulled back quickly', () => {
    const state = startHiding();
    through(run(0, 1000), state);
    assert.deepEqual(through([990], state, QUICK), { out: 0, back: true });
    // And goes again with the list after.
    assert.equal(through(run(990, 1100), state).out, 110);
  });

  it('comes back with the list at its top, however slowly', () => {
    const state = startHiding();
    through(run(0, 1000), state);
    assert.equal(through(run(1000, 60), state, SLOW).out, 60);
    assert.equal(through([0], state, SLOW).out, 0);
  });

  it('is never left half way when the list comes to rest', () => {
    const state = startHiding();
    through(run(0, 400), state);
    through([400], state);
    state.out = 50;
    assert.equal(settle(state, ROOM), ROOM);
    const near = startHiding();
    through(run(0, 80), near);
    assert.equal(settle(near, ROOM), 0);
  });

  it('is all there on a list too short to want the room, and takes no spring past the foot for a move up', () => {
    const short = startHiding();
    let out = 0;
    for (const at of run(0, 150)) out = outAfter(short, at, SLOW, 1000, 800, ROOM).out;
    assert.equal(out, 0);
    const end = CONTENT - FRAME;
    const state = startHiding();
    through(run(0, end), state);
    assert.equal(through([end + 60, end + 20, end], state, QUICK).out, ROOM);
  });
});
