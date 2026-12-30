import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TAP_GAP_MS, tappedBpm, withTap } from '../tap.ts';

const count = (every: number, times: number, from = 1000) => Array.from({ length: times }, (_, at) => from + at * every);

test('three taps half a second apart are 120 beats a minute', () => {
  assert.equal(tappedBpm(count(500, 3)), 120);
});

test('two taps say nothing yet', () => {
  assert.equal(tappedBpm(count(500, 2)), null);
});

test('one tap late does not move the tempo, as an average would', () => {
  const taps = count(500, 6);
  taps[3]! += 120;
  assert.equal(tappedBpm(taps), 120);
});

test('a pause longer than the gap starts a new count', () => {
  let taps: number[] = [];
  for (const at of count(500, 4)) taps = withTap(taps, at);
  taps = withTap(taps, taps[taps.length - 1]! + TAP_GAP_MS + 1);
  assert.equal(taps.length, 1);
});

test('only the last few taps are kept', () => {
  let taps: number[] = [];
  for (const at of count(600, 20)) taps = withTap(taps, at);
  assert.equal(taps.length, 9);
  assert.equal(tappedBpm(taps), 100);
});
