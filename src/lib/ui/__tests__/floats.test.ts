import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { allFloat, floatsFrom } from '../floats.ts';

const set = (top: boolean, tabs: boolean, mini: boolean) => ({ top, tabs, mini, topMerged: false, bottomMerged: true });

describe('which bars float', () => {
  it('upright, floats each as set, the bar of what is playing with the tabs', () => {
    assert.deepEqual(floatsFrom(set(true, false, false), false), set(true, false, false));
    assert.equal(floatsFrom(set(false, true, false), false).mini, true);
    assert.equal(floatsFrom(set(false, false, true), false).tabs, false);
  });

  it('sideways, floats all of them where any floats, and none where none does, joined as set', () => {
    for (const one of [set(true, false, false), set(false, true, false), set(false, false, true)]) {
      assert.deepEqual(floatsFrom(one, true), set(true, true, true), JSON.stringify(one));
    }
    assert.deepEqual(floatsFrom(set(false, false, false), true), set(false, false, false));
  });

  it('shows the one switch on only where all three float', () => {
    assert.equal(allFloat(set(true, true, true)), true);
    assert.equal(allFloat(set(true, true, false)), false);
  });
});
