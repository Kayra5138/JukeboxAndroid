import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { planImport, type LibrarySong } from '../import.ts';
import { fetchFor, isFetchOf, latestFetch, missingSongs, settleFetches, type Fetch, type HeardSong } from '../missing.ts';
import type { DownloadJob, YouTubeVideo } from '../../youtube/types.ts';

const heard = (id: string, title: string, artist: string | null, plays: number, more: Partial<HeardSong> = {}): HeardSong => ({
  id,
  title,
  artist,
  plays,
  lastAt: 1_000,
  videoId: null,
  source: 'spotify',
  ...more,
});

const job = (video: Partial<YouTubeVideo>, more: Partial<DownloadJob> = {}): DownloadJob => ({
  id: Math.random().toString(36),
  video: { id: '', url: '', title: '', channel: '', thumbnail: null, duration: null, ...video },
  format: 'mp3',
  folder: '/music',
  status: 'queued',
  progress: 0,
  trackId: null,
  error: null,
  described: false,
  createdAt: 1,
  ...more,
});

describe('the songs of a history not on the phone', () => {
  it('leaves out what is in the library by now, by its name or its video, and puts the most listened first', () => {
    const library: LibrarySong[] = [
      { id: 't1', title: 'Here Now', artist: 'Band', album: null, durationSec: 200, filename: 'Here Now.mp3' },
      { id: 't2', title: 'Odd', artist: 'Other', album: null, durationSec: 200, filename: 'Odd upload [aaaaaaaaaa1].mp3' },
    ];
    const songs = missingSongs(
      [
        heard('absent:1', 'Here Now', 'Band', 9),
        heard('absent:2', 'By Video', 'Band', 9, { videoId: 'aaaaaaaaaa1' }),
        heard('absent:3', 'Less', 'Band', 2),
        heard('absent:4', 'More', 'Band', 7),
      ],
      library
    );
    assert.deepEqual(songs.map((song) => song.title), ['More', 'Less']);
  });

  it('fetches a song heard on YouTube Music as its video, and any other by its name, tagged with the history’s names', () => {
    const known = fetchFor(heard('absent:1', 'Song', 'Band', 3, { videoId: 'aaaaaaaaaa1' }));
    assert.equal(known.id, 'aaaaaaaaaa1');
    assert.equal('find' in known, false);
    assert.equal(known.discoveryTitle, 'Song');
    const named = fetchFor(heard('absent:2', 'Other Song', 'Band', 3));
    assert.equal(named.id, '');
    assert.ok('find' in named && named.find?.query.includes('Other Song'));
    assert.equal(named.discoveryArtist, 'Band');
  });

  it('knows its download by its video, or by the names it was asked for under', () => {
    const song = heard('absent:1', 'Song', 'Band', 3);
    assert.ok(isFetchOf(job({ discoveryTitle: 'song', discoveryArtist: 'BAND' }), song));
    assert.ok(!isFetchOf(job({ discoveryTitle: 'Song', discoveryArtist: 'Someone Else' }), song));
    assert.ok(isFetchOf(job({ id: 'aaaaaaaaaa1' }), { ...song, videoId: 'aaaaaaaaaa1' }));
    const older = job({ discoveryTitle: 'Song', discoveryArtist: 'Band' }, { createdAt: 1, status: 'failed' });
    const newer = job({ discoveryTitle: 'Song', discoveryArtist: 'Band' }, { createdAt: 2, status: 'downloading' });
    assert.equal(latestFetch([newer, older], song), newer);
  });

  it('joins a song to its file once it is in, lets go of one not found, and waits for the rest', () => {
    const fetch = (id: string, title: string, at = 0): Fetch => ({ id, title, artist: 'Band', videoId: null, listId: 7, at });
    const settled = settleFetches(
      [fetch('absent:1', 'In'), fetch('absent:2', 'Lost'), fetch('absent:3', 'Coming'), fetch('absent:4', 'Forgotten')],
      [
        job({ discoveryTitle: 'In', discoveryArtist: 'Band' }, { status: 'done', trackId: 'track-1' }),
        job({ discoveryTitle: 'Lost', discoveryArtist: 'Band' }, { status: 'failed', errorCode: 'ERR_DOWNLOAD_NO_MATCH' }),
        job({ discoveryTitle: 'Coming', discoveryArtist: 'Band' }, { status: 'downloading' }),
      ],
      120_000
    );
    assert.deepEqual(settled.joined.map((each) => [each.fetch.id, each.trackId]), [['absent:1', 'track-1']]);
    // Not found, and not in the queue at all a while after it was asked for.
    assert.deepEqual(settled.dropped.map((each) => each.id), ['absent:2', 'absent:4']);
    assert.deepEqual(settled.kept.map((each) => each.id), ['absent:3']);
  });

  it('keeps the video of a song heard on YouTube Music that is not here, for fetching it later', () => {
    const plan = planImport(
      [{ title: 'Song', artist: 'Band', album: null, startedAt: Date.UTC(2026, 0, 1), secondsPlayed: null, completed: null, source: 'youtubemusic', videoId: 'aaaaaaaaaa1' }],
      [],
      []
    );
    assert.equal(plan.rows[0]!.video_id, 'aaaaaaaaaa1');
  });
});
