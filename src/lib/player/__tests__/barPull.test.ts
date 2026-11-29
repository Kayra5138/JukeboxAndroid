import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { placeAt, within } from '../barPull.ts';

describe('placeAt', () => {
  it('is the start at the bar’s left edge and the end at its right', () => {
    assert.equal(placeAt(20, 20, 300, 200), 0);
    assert.equal(placeAt(320, 20, 300, 200), 200);
  });

  it('is as far into the song as the finger is along the bar', () => {
    assert.equal(placeAt(170, 20, 300, 200), 100);
  });

  it('stays within the song past either edge', () => {
    assert.equal(placeAt(0, 20, 300, 200), 0);
    assert.equal(placeAt(400, 20, 300, 200), 200);
  });

  it('is nowhere on a bar not yet measured or a song of no length', () => {
    assert.equal(placeAt(100, 0, 0, 200), 0);
    assert.equal(placeAt(100, 0, 300, 0), 0);
  });
});

describe('within', () => {
  it('keeps a place within the song', () => {
    assert.equal(within(-3, 200), 0);
    assert.equal(within(250, 200), 200);
    assert.equal(within(42, 200), 42);
  });
});
