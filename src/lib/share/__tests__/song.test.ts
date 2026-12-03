import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { lineFor, linkFor, matchesOf, SHARE_HOST, SHARE_PATH, songOfCode, songOfLink, type SharedSong } from '../song.ts';

const SONG: SharedSong = { title: 'Smooth Criminal', artist: 'Michael Jackson', album: null, durationSec: 257, video: 'h_D3VFfhvs4' };

describe('a song sent as a link', () => {
  it('comes back from its link as it went', () => {
    const link = linkFor(SONG);
    assert.match(link, /^https:\/\/jukeboxandroid\.github\.io\/s#2\./);
    assert.deepEqual(songOfLink(link), SONG);
  });

  it('is short: no album, and nothing of a table', () => {
    const plain = { ...SONG, album: 'Bad', video: null };
    const link = linkFor(plain);
    assert.ok(link.length <= 85, `${link.length} letters`);
    assert.deepEqual(songOfLink(link), { ...plain, album: null });
  });

  it('still reads the first kind of link', () => {
    const first = 'https://jukeboxandroid.github.io/s#v1.eyJ0IjoiU21vb3RoIENyaW1pbmFsIiwiYSI6Ik1pY2hhZWwgSmFja3NvbiIsImwiOiJCYWQiLCJkIjoyNTd9';
    assert.deepEqual(songOfLink(first), { title: 'Smooth Criminal', artist: 'Michael Jackson', album: 'Bad', durationSec: 257, video: null });
  });

  it('carries any writing, and leaves out what is not known', () => {
    const song: SharedSong = { title: 'Değeri Bilinmemiş Çocuk', artist: 'orkundk', album: null, durationSec: null, video: null };
    assert.deepEqual(songOfLink(linkFor(song)), song);
    const nameless: SharedSong = { title: 'Untitled', artist: null, album: null, durationSec: null, video: 'h_D3VFfhvs4' };
    assert.deepEqual(songOfLink(linkFor(nameless)), nameless);
    const japanese: SharedSong = { title: '悪ノ娘', artist: '鏡音リン', album: null, durationSec: 270, video: null };
    assert.deepEqual(songOfLink(linkFor(japanese)), japanese);
  });

  it('is read from the address as a phone or a chat may hand it', () => {
    const link = linkFor(SONG);
    assert.deepEqual(songOfLink(link.replace('https://jukeboxandroid', 'https://JukeboxAndroid').replace('/s#', '/s/#')), SONG);
    assert.deepEqual(songOfLink(`  ${link}  `), SONG);
  });

  it('is nothing for a link of somewhere else, another path, or what cannot be read', () => {
    const code = linkFor(SONG).split('#')[1]!;
    assert.equal(songOfLink(`https://example.com/s#${code}`), null);
    assert.equal(songOfLink(`https://jukeboxandroid.github.io/other#${code}`), null);
    assert.equal(songOfLink('https://jukeboxandroid.github.io/s#2.@@@'), null);
    assert.equal(songOfLink('https://jukeboxandroid.github.io/s#v9.abc'), null);
    assert.equal(songOfLink('https://jukeboxandroid.github.io/s'), null);
    assert.equal(songOfLink(null), null);
  });

  it('takes from a link only what is safe: names cut short, a length and a video that are what they say', () => {
    const wild = btoa(JSON.stringify({ t: 'x'.repeat(500), a: 7, d: -4, y: 'not a video id!' }));
    const song = songOfCode(`v1.${wild.replace(/=+$/, '')}`);
    assert.ok(song);
    assert.equal(song.title.length, 200);
    assert.equal(song.artist, null);
    assert.equal(song.durationSec, null);
    assert.equal(song.video, null);
    assert.equal(songOfCode(`v1.${btoa(JSON.stringify({ a: 'no title' }))}`), null);
  });

  it('is an address the app takes for its own, as the build writes it into the manifest', () => {
    const plugin = readFileSync(new URL('../../../../modules/jukebox-audio/app.plugin.js', import.meta.url), 'utf8');
    assert.match(plugin, new RegExp(`const SHARE_HOST = '${SHARE_HOST.replace(/\./g, '\\.')}';`));
    assert.match(plugin, new RegExp(`const SHARE_PATH = '${SHARE_PATH}';`));
  });

  it('goes out under a line that says what it is', () => {
    assert.equal(lineFor(SONG), 'Smooth Criminal — Michael Jackson');
  });
});

describe('finding a shared song in the library', () => {
  const library = [
    { id: '1', title: 'Smooth Criminal', artist: 'Michael Jackson', durationSec: 258 },
    // The same name, a longer cut: another take of the same song.
    { id: '2', title: 'Smooth Criminal', artist: 'Michael Jackson', durationSec: 420 },
    // A live recording is a song of its own, as the library's own likeness has it.
    { id: '5', title: 'Smooth Criminal (Live)', artist: 'Michael Jackson', durationSec: 330 },
    { id: '3', title: 'Smooth Criminal', artist: 'Alien Ant Farm', durationSec: 209 },
    { id: '4', title: 'Bad', artist: 'Michael Jackson', durationSec: 247 },
  ];

  it('finds the same song first, another cut of it after, and not a live recording', () => {
    const found = matchesOf(SONG, library);
    assert.deepEqual(
      found.map((one) => [one.track.id, one.likeness]),
      [['1', 'same'], ['2', 'version']]
    );
  });

  it('finds nothing by a title alone, nor by another artist', () => {
    assert.deepEqual(matchesOf({ ...SONG, artist: null }, library), []);
    assert.deepEqual(matchesOf({ ...SONG, artist: 'Someone Else' }, library), []);
  });
});
