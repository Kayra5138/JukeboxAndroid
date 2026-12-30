import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncShare } from '../sync.ts';

test('a near tempo goes', () => {
  assert.equal(syncShare(124, 128, 0.08), 128 / 124);
});

test('half or twice the other is the same tempo', () => {
  assert.equal(syncShare(87, 174, 0.08), 1);
  assert.equal(syncShare(174, 87, 0.08), 1);
});

test('past the reach of the faders nothing goes, until the reach is wider', () => {
  assert.equal(syncShare(90, 128, 0.08), null);
  assert.equal(syncShare(100, 109, 0.08), null);
  assert.equal(syncShare(100, 109, 0.16), 1.09);
});

test('a tempo not known goes with nothing', () => {
  assert.equal(syncShare(0, 128, 0.5), null);
  assert.equal(syncShare(128, 0, 0.5), null);
});
