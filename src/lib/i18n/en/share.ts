import { format } from './format.ts';
import { oneOrMany } from '../write.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share = {
  title: 'Shared song',
  unreadable: 'This link doesn’t say which song it is.',
  inLibrary: 'In your library',
  otherCut: (length: string) => `In your library, at another length (${length})`,
  notInLibrary: 'Not in your library yet',
  play: 'Play',
  queue: 'Add to queue',
  listen: 'Listen',
  download: 'Download',
  queued: 'In the download queue',
  finding: 'Looking for it…',
  notFound: 'Couldn’t find it on YouTube.',
  /** The card a song or several are shared from (`ShareMenu`): how they go. */
  ways: {
    title: 'Share',
    songs: (count: number) => `${format.number(count)} ${oneOrMany(count, 'song', 'songs')}`,
    link: 'As a link',
    linkDetail: 'Opens in Jukebox. The file isn’t sent',
    sound: 'As a sound',
    soundDetail: 'A chat plays it where it is',
    document: 'As a document',
    documentDetail: 'The file itself, kept as it came',
  },
};
