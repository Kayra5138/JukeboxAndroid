import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { fromOutside, hostOf, isPrivateAddress, missedPage, pageOfLink, systemPathTo } from '../late.ts';
import { linkFor, songOfCode } from '../../share/song.ts';

describe('a song on YouTube Music or Spotify, tapped', () => {
  it('opens the page for a shared song, which asks them which song it is', () => {
    const link = 'https://open.spotify.com/track/4u7EnebtmKWzUH433cf5Qv?si=1';
    assert.equal(pageOfLink(link), `/shared?from=${encodeURIComponent(link)}`);
    const tube = 'https://music.youtube.com/watch?v=fJ9rUzIMcZQ';
    assert.equal(pageOfLink(tube), `/shared?from=${encodeURIComponent(tube)}`);
  });
});

describe('the page of a link the app was opened with', () => {
  it('is the path the link names, with what it asks', () => {
    assert.equal(pageOfLink('jukebox://podcast?feed=https%3A%2F%2Fa.b%2Fc.rss'), '/podcast?feed=https%3A%2F%2Fa.b%2Fc.rss');
    assert.equal(pageOfLink('jukebox:///tape?id=4'), '/tape?id=4');
  });

  it('is none for a sound file, another scheme, or the app itself', () => {
    assert.equal(pageOfLink('content://media/external/audio/media/12'), null);
    assert.equal(pageOfLink('file:///sdcard/a.mp3'), null);
    assert.equal(pageOfLink('https://example.com/x'), null);
    assert.equal(pageOfLink('jukebox://'), null);
    assert.equal(pageOfLink(null), null);
  });
});

describe('a link from outside the app', () => {
  it('writes a search into the box and does not run it', () => {
    assert.equal(fromOutside('/search?q=Faint&run=1'), '/search?q=Faint');
    assert.equal(fromOutside('jukebox://search?run=1'), 'jukebox://search');
  });

  it('has a podcast page ask before it reads the feed, however the link put it', () => {
    assert.equal(fromOutside('/podcast?feed=x'), '/podcast?feed=x&outside=1');
    assert.equal(fromOutside('jukebox://podcast?outside=0&feed=x'), 'jukebox://podcast?feed=x&outside=1');
    assert.equal(fromOutside('/tape?id=4'), '/tape?id=4');
  });

  it('tells an address on the phone or its own network from one out in the world', () => {
    for (const near of ['http://localhost/f.rss', 'http://127.0.0.1:8080/f', 'https://10.0.0.2/f', 'http://192.168.1.5/f', 'http://172.20.1.1/f', 'http://[::1]/f', 'http://nas.local/f', 'http://router/f', 'http://169.254.1.1/']) {
      assert.equal(isPrivateAddress(near), true, near);
    }
    for (const far of ['https://feeds.example.com/f.rss', 'https://8.8.8.8/f', 'http://172.32.0.1/f']) {
      assert.equal(isPrivateAddress(far), false, far);
    }
    assert.equal(hostOf('https://feeds.example.com/x?y'), 'feeds.example.com');
  });
});

describe('a link the system hands the app', () => {
  it('is no page when it is a sound file, and opening, opens the app where it would have', () => {
    assert.equal(systemPathTo('content://media/external/audio/media/12', true), '/');
    assert.equal(systemPathTo('file:///sdcard/a.mp3', true), '/');
    assert.equal(systemPathTo('CONTENT://x', false), null);
    assert.equal(systemPathTo('file:///sdcard/a.mp3', false), null);
  });

  it('goes where it says, less what it may not ask by itself', () => {
    assert.equal(systemPathTo('/search?q=Faint&run=1', false), '/search?q=Faint');
    assert.equal(systemPathTo('jukebox://podcast?feed=x', true), 'jukebox://podcast?feed=x&outside=1');
    assert.equal(systemPathTo('/tape?id=4', true), '/tape?id=4');
  });
});

describe('a song sent as a link', () => {
  const link = linkFor({ title: 'Smooth Criminal', artist: 'Michael Jackson', album: null, durationSec: 257, video: null });

  it('opens its page, with what the song is handed to it whole', () => {
    for (const page of [pageOfLink(link), systemPathTo(link, true), systemPathTo(link, false)]) {
      assert.ok(page?.startsWith('/shared?song='), String(page));
      const code = decodeURIComponent(page!.slice('/shared?song='.length));
      assert.equal(songOfCode(code)?.title, 'Smooth Criminal');
    }
  });

  it('is no page of the app where the song cannot be read, nor for another address on the web', () => {
    assert.equal(pageOfLink('https://jukeboxandroid.github.io/s#2.@@@'), null);
    assert.equal(pageOfLink('https://example.com/s#v1.abc'), null);
  });
});

describe('a link the router did not wait long enough for', () => {
  const tube = 'https://music.youtube.com/watch?v=fJ9rUzIMcZQ';

  it('is opened where the router started somewhere else', () => {
    assert.equal(missedPage(tube, '/'), `/shared?from=${encodeURIComponent(tube)}`);
    assert.equal(missedPage('jukebox://podcast?feed=x&run=1', '/library'), '/podcast?feed=x&outside=1');
  });

  it('is left alone where the router went there itself', () => {
    assert.equal(missedPage(tube, '/shared'), null);
    assert.equal(missedPage('jukebox:///tape?id=4', '/tape'), null);
  });

  it('is nothing for no link, a sound file, or the app opened bare', () => {
    assert.equal(missedPage(null, '/'), null);
    assert.equal(missedPage('content://media/external/audio/media/12', '/'), null);
    assert.equal(missedPage('jukebox://', '/'), null);
  });
});
