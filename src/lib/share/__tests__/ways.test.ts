import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { shareWays } from '../ways.ts';

type Song = { file: boolean; tape?: boolean };
const by = { file: (song: Song) => song.file, tape: (song: Song) => song.tape === true };

describe('how songs can be shared', () => {
  it('offers a song of the library as a link, a sound or a document', () => {
    assert.deepEqual(shareWays([{ file: true }], by), ['link', 'sound', 'document']);
  });

  it('offers a song with no file of the library only as a link', () => {
    assert.deepEqual(shareWays([{ file: false }], by), ['link']);
  });

  it('never offers a tape as a link', () => {
    assert.deepEqual(shareWays([{ file: true, tape: true }], by), ['sound', 'document']);
    assert.deepEqual(shareWays([{ file: false, tape: true }], by), []);
  });

  it('offers several songs as files only, where any of them is one', () => {
    assert.deepEqual(shareWays([{ file: true }, { file: false }], by), ['sound', 'document']);
    assert.deepEqual(shareWays([{ file: false }, { file: false }], by), []);
    assert.deepEqual(shareWays([], by), []);
  });
});
