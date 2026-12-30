import { format } from './format.ts';
import { oneOrMany } from '../write.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share = {
  title: 'Shared song',
  unreadable: 'This link doesn’t say which song it is.',
  links: {
    title: 'YouTube Music and Spotify links',
    hint: 'Open in Jukebox when tapped. On the screen this opens, tap “Add link” and tick music.youtube.com and open.spotify.com.',
    on: 'On',
    off: 'Off',
    only: (name: string) => `Only ${name}`,
    note: 'Links to songs on YouTube Music and Spotify can open here when tapped, too. Android asks for that once, in its settings.',
    setUp: 'Set up',
    notNow: 'Not now',
  },
  noSongLink: 'There’s no song link in what was shared.',
  onlySongs: (service: string) => `Only song links from ${service} can be opened for now.`,
  notReached: (service: string) => `${service} couldn’t be asked which song this is. Check the connection and try again.`,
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
