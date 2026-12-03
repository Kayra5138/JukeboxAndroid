import { Share } from 'react-native';

import type { Track } from '../types';
import { lineFor, linkFor, type SharedSong } from './song';

/** What a track of the library is, as a link says it. */
export function sharedSongOf(track: Track): SharedSong {
  return {
    title: track.title,
    artist: track.artist,
    album: track.album,
    durationSec: track.durationSec > 0 ? track.durationSec : null,
    video: null,
  };
}

/**
 * Sends [track] as a link and not as a file (`song.ts`), with Android's share
 * sheet: the line saying what it is, and the link under it, which opens the
 * song in Jukebox wherever it is installed and goes to the app's releases
 * where it is not.
 */
export async function shareSongLink(track: Track): Promise<void> {
  const song = sharedSongOf(track);
  await Share.share({ message: `${lineFor(song)}\n${linkFor(song)}` });
}
