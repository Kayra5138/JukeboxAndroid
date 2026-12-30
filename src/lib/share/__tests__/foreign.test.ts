import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { foreignLink, foreignLinkIn, spotifySong } from '../foreign.ts';

describe('a link of YouTube’s or Spotify’s', () => {
  it('is a song on YouTube Music, YouTube or a short youtu.be, by its video', () => {
    assert.deepEqual(foreignLink('https://music.youtube.com/watch?v=fJ9rUzIMcZQ&si=abc'), { kind: 'youtube', video: 'fJ9rUzIMcZQ' });
    assert.deepEqual(foreignLink('https://www.youtube.com/watch?v=fJ9rUzIMcZQ'), { kind: 'youtube', video: 'fJ9rUzIMcZQ' });
    assert.deepEqual(foreignLink('https://youtu.be/fJ9rUzIMcZQ?si=x'), { kind: 'youtube', video: 'fJ9rUzIMcZQ' });
  });

  it('is a song on Spotify, the country it was shared from or not', () => {
    assert.deepEqual(foreignLink('https://open.spotify.com/track/4u7EnebtmKWzUH433cf5Qv?si=1'), { kind: 'spotify', track: '4u7EnebtmKWzUH433cf5Qv' });
    assert.deepEqual(foreignLink('https://open.spotify.com/intl-tr/track/4u7EnebtmKWzUH433cf5Qv'), { kind: 'spotify', track: '4u7EnebtmKWzUH433cf5Qv' });
  });

  it('is not yet something to open where it is a record, a list or an artist', () => {
    assert.deepEqual(foreignLink('https://open.spotify.com/album/1GbtB4zTqAsyfZEsm1RZfx'), { kind: 'unsupported', service: 'Spotify' });
    assert.deepEqual(foreignLink('https://music.youtube.com/playlist?list=PL123'), { kind: 'unsupported', service: 'YouTube' });
    assert.deepEqual(foreignLink('https://music.youtube.com/browse/MPREb_abc'), { kind: 'unsupported', service: 'YouTube' });
  });

  it('is nothing of theirs elsewhere, or not a link at all', () => {
    assert.equal(foreignLink('https://example.com/watch?v=fJ9rUzIMcZQ'), null);
    assert.equal(foreignLink('not a link'), null);
    assert.equal(foreignLink(null), null);
  });

  it('is found among the words another app shares it with', () => {
    assert.equal(
      foreignLinkIn('Listen to this! https://open.spotify.com/track/4u7EnebtmKWzUH433cf5Qv?si=1 via Spotify'),
      'https://open.spotify.com/track/4u7EnebtmKWzUH433cf5Qv?si=1'
    );
    assert.equal(foreignLinkIn('no link here https://example.com/x'), null);
  });
});

describe('a Spotify track’s page', () => {
  const page = `<html><head>
<meta property="og:title" content="Bohemian Rhapsody - Remastered 2011"/>
<meta property="og:description" content="Queen · A Night At The Opera (2011 Remaster) · Song · 1975"/>
<meta name="music:duration" content="354"/>
<meta name="music:musician_description" content="Queen"/>
</head></html>`;

  it('names the song, without what the release says of itself, its artist, its record and its length', () => {
    assert.deepEqual(spotifySong(page), {
      title: 'Bohemian Rhapsody',
      artist: 'Queen',
      album: 'A Night At The Opera (2011 Remaster)',
      durationSec: 354,
      video: null,
    });
  });

  it('reads what is written as an entity', () => {
    const song = spotifySong('<meta property="og:title" content="Rock &amp; Roll"/><meta name="music:musician_description" content="Guns N&#39; Roses"/>');
    assert.equal(song?.title, 'Rock & Roll');
    assert.equal(song?.artist, "Guns N' Roses");
  });

  it('is nothing where the page names no song', () => {
    assert.equal(spotifySong('<html></html>'), null);
  });
});
