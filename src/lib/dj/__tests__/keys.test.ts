import { test } from 'node:test';
import assert from 'node:assert/strict';
import { camelotLabel, inKey, keyDistance, keyName } from '../keys.ts';

const C = 0;
const G = 7;
const F = 5;
const D = 2;
const minor = (tonic: number) => 12 + tonic;

test('the wheel has its places where DJs read them', () => {
  assert.equal(camelotLabel(C), '8B');
  assert.equal(camelotLabel(G), '9B');
  assert.equal(camelotLabel(F), '7B');
  assert.equal(camelotLabel(minor(9)), '8A');
  assert.equal(camelotLabel(minor(4)), '9A');
  assert.equal(camelotLabel(minor(1)), '12A');
  assert.equal(camelotLabel(11), '1B');
  assert.equal(camelotLabel(-1), '');
});

test('a key has its own name beside its place', () => {
  assert.equal(keyName(C), 'C');
  assert.equal(keyName(minor(9)), 'Am');
  assert.equal(keyName(minor(6)), 'F♯m');
});

test('neighbours on a ring and across it go together, further ones do not', () => {
  assert.equal(inKey(C, C), true);
  assert.equal(inKey(C, G), true);
  assert.equal(inKey(C, F), true);
  assert.equal(inKey(C, minor(9)), true);
  assert.equal(inKey(C, D), false);
  assert.equal(inKey(C, -1), false);
});

test('the wheel goes round: 12 is next to 1', () => {
  assert.equal(keyDistance(11, 6), 1);
  assert.equal(keyDistance(C, minor(4)), 2);
});
