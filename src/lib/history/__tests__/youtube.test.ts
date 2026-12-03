import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { planImport, readHistory, type LibrarySong } from '../import.ts';
import { pageMoment, withYouTubeSongs, youtubeSongs } from '../youtube.ts';

/** A box of the page of what was watched, as Google writes one, with made-up songs. */
function cell(header: string, link: string, title: string, channel: { url: string; name: string } | null, when: string, watched: (title: string) => string): string {
  const named = `<a href="${link}">${title}</a>`;
  return (
    `<div class="outer-cell mdl-cell mdl-cell--12-col mdl-shadow--2dp"><div class="mdl-grid"><div class="header-cell mdl-cell mdl-cell--12-col"><p class="mdl-typography--title">${header}<br></p></div>` +
    `<div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1">${watched(named)}<br>` +
    (channel ? `<a href="${channel.url}">${channel.name}</a><br>` : '') +
    `${when}<br></div><div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1 mdl-typography--text-right"></div>` +
    `<div class="content-cell mdl-cell mdl-cell--12-col mdl-typography--caption"><b>Products:</b><br>&emsp;YouTube<br></div></div></div>`
  );
}

const page = (cells: string[]) => `<html><head><title>My Activity</title><style>html{}</style></head><body><div class="mdl-grid">${cells.join('')}</div></body></html>`;
const turkish = (named: string) => `${named} adlı videoyu izlediniz`;
const english = (named: string) => `Watched&nbsp;${named}`;
const topic = (name: string) => ({ url: 'https://www.youtube.com/channel/UCaaaaaaaaaaaaaaaaaaaaaa', name: `${name} - Topic` });

describe('reading YouTube Music’s history', () => {
  it('reads a moment as the page writes it, in Turkish and in English, with its offset', () => {
    assert.equal(pageMoment('2 Ara 2026 18:15:45 GMT+03:00'), Date.UTC(2026, 11, 2, 15, 15, 45));
    assert.equal(pageMoment('24 Şub 2021 09:01:02 GMT+03:00'), Date.UTC(2021, 1, 24, 6, 1, 2));
    assert.equal(pageMoment('Dec 2, 2026, 6:15:45 PM GMT+03:00'), Date.UTC(2026, 11, 2, 15, 15, 45));
    assert.equal(pageMoment('Jan 4, 2021, 12:05:00 AM GMT-05:00'), Date.UTC(2021, 0, 4, 5, 5, 0));
    assert.equal(pageMoment('nonsense'), null);
  });

  it('reads the songs heard on YouTube Music from the page, and none of the other videos', () => {
    const listens = readHistory(
      page([
        cell('YouTube Music', 'https://music.youtube.com/watch?v=aaaaaaaaaa1', 'Rain &amp; Shine', topic('Made Up Band'), '2 Ara 2026 18:15:45 GMT+03:00', turkish),
        cell('YouTube', 'https://www.youtube.com/watch?v=bbbbbbbbbb2', 'A video about cats', { url: 'https://www.youtube.com/channel/UCb', name: 'Cats' }, '2 Ara 2026 18:06:20 GMT+03:00', turkish),
        cell('YouTube Music', 'https://music.youtube.com/watch?v=cccccccccc3', 'Someone - Their Song', { url: 'https://www.youtube.com/channel/UCc', name: 'uploader92' }, '1 Ara 2026 10:00:00 GMT+03:00', turkish),
        cell('YouTube Music', 'https://music.youtube.com/watch?v=dddddddddd4', 'Just A Title', { url: 'https://www.youtube.com/channel/UCd', name: 'uploader93' }, '30 Kas 2026 10:00:00 GMT+03:00', turkish),
      ])
    );
    assert.ok(listens);
    assert.deepEqual(
      listens.map((listen) => [listen.title, listen.artist, listen.videoId, listen.source]),
      [
        // Oldest first; an uploader's channel is not the artist, the title's `Artist - Song` is.
        ['Just A Title', null, 'dddddddddd4', 'youtubemusic'],
        ['Their Song', 'Someone', 'cccccccccc3', 'youtubemusic'],
        ['Rain & Shine', 'Made Up Band', 'aaaaaaaaaa1', 'youtubemusic'],
      ]
    );
    assert.equal(listens[2]!.startedAt, Date.UTC(2026, 11, 2, 15, 15, 45));
  });

  it('reads a page in English', () => {
    const listens = readHistory(page([cell('YouTube Music', 'https://music.youtube.com/watch?v=aaaaaaaaaa1', 'Song', topic('Band'), 'Dec 2, 2026, 6:15:45 PM GMT+03:00', english)]));
    assert.deepEqual(listens?.map((listen) => [listen.title, listen.artist]), [['Song', 'Band']]);
  });

  it('reads the JSON, in any language it says it was watched in', () => {
    const entry = (title: string, video: string, time: string) => ({
      header: 'YouTube Music',
      title,
      titleUrl: `https://music.youtube.com/watch?v=${video}`,
      subtitles: [{ name: 'Band - Topic', url: 'https://www.youtube.com/channel/UCa' }],
      time,
      products: ['YouTube'],
    });
    const listens = readHistory(
      JSON.stringify([
        entry('Watched Song One', 'aaaaaaaaaa1', '2026-12-02T15:15:45.123Z'),
        entry('Song Two adlı videoyu izlediniz', 'bbbbbbbbbb2', '2026-12-02T15:10:00.000Z'),
        // A search, and a video that is not a song: not listens.
        { header: 'YouTube Music', title: 'Searched for x', titleUrl: 'https://music.youtube.com/search?q=x', time: '2026-12-02T15:00:00Z' },
        { header: 'YouTube', title: 'Watched cats', titleUrl: 'https://www.youtube.com/watch?v=ccccccccccc', time: '2026-12-02T14:00:00Z' },
      ])
    );
    assert.deepEqual(
      listens?.map((listen) => [listen.title, listen.artist, listen.startedAt]),
      [
        ['Song Two', 'Band', Date.UTC(2026, 11, 2, 15, 10, 0)],
        ['Song One', 'Band', Date.UTC(2026, 11, 2, 15, 15, 45, 123)],
      ]
    );
  });

  it('tells a song skipped by the one begun soon after it, and leaves it out', () => {
    const listens = readHistory(
      page([
        cell('YouTube Music', 'https://music.youtube.com/watch?v=aaaaaaaaaa1', 'Kept', topic('Band'), '2 Ara 2026 18:20:00 GMT+03:00', turkish),
        cell('YouTube Music', 'https://music.youtube.com/watch?v=bbbbbbbbbb2', 'Skipped', topic('Band'), '2 Ara 2026 18:19:50 GMT+03:00', turkish),
        cell('YouTube Music', 'https://music.youtube.com/watch?v=cccccccccc3', 'Heard', topic('Band'), '2 Ara 2026 18:15:00 GMT+03:00', turkish),
      ])
    )!;
    assert.deepEqual(listens.map((listen) => [listen.title, listen.secondsPlayed]), [['Heard', null], ['Skipped', 10], ['Kept', null]]);
    const plan = planImport(listens, [], []);
    assert.deepEqual(plan.rows.map((row) => row.title), ['Heard', 'Kept']);
    assert.equal(plan.short, 1);
  });

  it('reads the table of the library’s songs, whose first heading is in the account’s language, and names the songs heard by it', () => {
    const table =
      '﻿Video Kimliği,Song Title,Album Title,Artist Name 1,Artist Name 2\n' +
      'aaaaaaaaaa1,Rain (Acoustic),An Album,The Real Band,Guest\n' +
      'nope,Nothing,,Nobody,\n';
    const songs = youtubeSongs(table)!;
    assert.deepEqual([...songs.entries()], [['aaaaaaaaaa1', { title: 'Rain (Acoustic)', album: 'An Album', artist: 'The Real Band' }]]);
    // Not a history: no listens are read from it.
    assert.equal(youtubeSongs('artist,album,track,date\nA,B,C,01 Apr 2023 13:45\n'), null);

    const listens = readHistory(page([cell('YouTube Music', 'https://music.youtube.com/watch?v=aaaaaaaaaa1', 'Rain - Acoustic', { url: 'https://www.youtube.com/channel/UCx', name: 'someone' }, '2 Ara 2026 18:15:45 GMT+03:00', turkish)]))!;
    assert.deepEqual(
      withYouTubeSongs(listens, songs).map((listen) => [listen.title, listen.artist, listen.album]),
      [['Rain (Acoustic)', 'The Real Band', 'An Album']]
    );
  });

  it('puts a song downloaded here on its file, by its video, whatever either calls it', () => {
    const library: LibrarySong[] = [
      { id: 't1', title: 'Totally Different Name', artist: 'Someone Else', album: null, durationSec: 200, filename: 'Weird Upload Title [aaaaaaaaaa1].mp3' },
    ];
    const listens = readHistory(page([cell('YouTube Music', 'https://music.youtube.com/watch?v=aaaaaaaaaa1', 'Song', topic('Band'), '2 Ara 2026 18:15:45 GMT+03:00', turkish)]))!;
    const plan = planImport(listens, library, []);
    assert.equal(plan.rows[0]!.track_id, 't1');
    assert.equal(plan.matched, 1);
  });

  it('says before an import which apps the listens came from, and what was listened to most', () => {
    const at = (minutes: number) => Date.UTC(2026, 0, 1) + minutes * 60_000;
    const plan = planImport(
      [
        { title: 'A', artist: 'One', album: null, startedAt: at(0), secondsPlayed: 200, completed: true, source: 'spotify' },
        { title: 'A', artist: 'One', album: null, startedAt: at(10), secondsPlayed: 200, completed: true, source: 'spotify' },
        { title: 'B', artist: 'Two', album: null, startedAt: at(20), secondsPlayed: null, completed: null, source: 'youtubemusic' },
        { title: 'C', artist: 'one', album: null, startedAt: at(30), secondsPlayed: null, completed: null, source: 'youtubemusic' },
        { title: 'D', artist: 'Three', album: null, startedAt: at(40), secondsPlayed: null, completed: null, source: 'youtubemusic' },
      ],
      [],
      []
    );
    assert.deepEqual(plan.bySource, [{ source: 'youtubemusic', count: 3 }, { source: 'spotify', count: 2 }]);
    assert.deepEqual(plan.topSongs[0], { title: 'A', artist: 'One', count: 2 });
    // An artist written two ways is one artist.
    assert.deepEqual(plan.topArtists[0], { artist: 'One', count: 3 });
  });
});
