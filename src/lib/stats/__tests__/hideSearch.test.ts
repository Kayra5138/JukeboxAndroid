import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hideMatches } from '../hideSearch.ts';

const library = [
  { id: '1', title: 'Baby Shark', artist: 'Pinkfong' },
  { id: '2', title: 'Shake It Out', artist: 'Florence + The Machine' },
  { id: '3', title: 'Dog Days Are Over', artist: 'Florence + The Machine' },
  { id: '4', title: 'Crazy Frog', artist: 'Crazy Frog, Pinkfong' },
];
const none = { songs: [], artists: [] };

describe('finding what to keep off a recap', () => {
  it('looks for nothing until two letters are typed', () => {
    assert.deepEqual(hideMatches('s', library, none), []);
  });

  it('finds artists by the names in a credit, and songs by title or artist', () => {
    const found = hideMatches('pink', library, none);
    assert.deepEqual(found[0], { kind: 'artist', name: 'Pinkfong' });
    assert.deepEqual(
      found.filter((one) => one.kind === 'song').map((one) => (one.kind === 'song' ? one.id : '')),
      ['1', '4']
    );
  });

  it('puts what begins with the letters first', () => {
    const songs = hideMatches('sha', library, none).filter((one) => one.kind === 'song');
    assert.deepEqual(songs.map((one) => (one.kind === 'song' ? one.title : '')), ['Shake It Out', 'Baby Shark']);
  });

  it('leaves out what is hidden already', () => {
    const found = hideMatches('pink', library, { songs: ['1'], artists: ['PINKFONG'] });
    assert.deepEqual(found, [{ kind: 'song', id: '4', title: 'Crazy Frog', artist: 'Crazy Frog, Pinkfong' }]);
  });
});
