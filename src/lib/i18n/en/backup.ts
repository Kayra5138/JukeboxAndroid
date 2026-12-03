import { format } from './format.ts';
import { oneOrMany } from '../write.ts';

/** Exporting everything, and bringing a backup in. */
export const backup = {
  imported: 'Imported',
  importedBody:
    'Everything is in. Jukebox has to start again to show it: what is on screen now was read before the import.',
  restart: 'Restart Jukebox',

  question: 'Import this backup?',
  /** When the backup was made and by which version, as far as it says. */
  made: (when: string | null, app: string | null) =>
    `${when ? `Made ${when}` : 'A backup'}${app ? ` by Jukebox ${app}` : ''}.`,
  listens: (count: number) => `${format.number(count)} ${oneOrMany(count, 'listen', 'listens')}`,
  tagged: (count: number) =>
    `${format.number(count)} ${oneOrMany(count, 'tagged song', 'tagged songs')}`,
  /** The podcasts and channels a backup follows, said where it follows any. */
  followed: (count: number) => oneOrMany(count, '1 show followed', `${format.number(count)} shows followed`),
  withLyrics: (count: number) =>
    `${format.number(count)} ${oneOrMany(count, 'song with lyrics', 'songs with lyrics')}`,

  /** How many of the backup's songs are on this phone, and what becomes of the rest. */
  songs: (found: number, total: number) => {
    if (total === 0) return 'It does not mention any songs.';
    const missing = total - found;
    const here = `${format.number(found)} of ${format.number(total)} ${oneOrMany(total, 'song', 'songs')} in it ${oneOrMany(found, 'is', 'are')} in your library.`;
    return missing > 0
      ? `${here} The other ${format.number(missing)} ${oneOrMany(missing, 'is', 'are')} not on this phone. Their listens are kept, but their tags, lyrics and places in lists have no song to go with and are left out.`
      : here;
  },

  importing: 'Importing…',
  merge: 'Merge',
  mergeHint: 'Add it to what is here. Nothing on this phone is removed.',
  replace: 'Replace',
  replaceHint: 'Delete what is here and use the backup instead. This cannot be undone.',

  notABackup: 'That file is not a Jukebox backup.',
  newer: 'That backup was made by a newer Jukebox. Update the app to read it.',
  needsBuildToExport: 'Install the updated Android build to export.',
  needsBuildToImport: 'Install the updated Android build to import.',

  /** Settings → Your data: listens brought in from another app's history, and what is asked first. */
  history: {
    title: 'Import listening history',
    note: 'Your listens from Last.fm, Spotify, Apple Music, YouTube Music or ListenBrainz, from the files they let you download. You are shown what was found and asked before anything changes.',
    question: 'Import these listens?',
    /** The first and last listen brought in, each a date. */
    range: (from: string, to: string) => (from === to ? `All on ${from}.` : `From ${from} to ${to}.`),
    /** How many of the listens are of songs in the library; [total] is never nought. */
    matched: (matched: number, total: number) =>
      `${format.number(matched)} of the ${format.number(total)} ${oneOrMany(matched, 'is of a song', 'are of songs')} in your library. The rest are kept under their own names, and count in your statistics all the same.`,
    /** Said only where [count] is not nought. */
    short: (count: number) =>
      `${format.number(count)} shorter than half a minute ${oneOrMany(count, 'is', 'are')} left out.`,
    /** Said only where [count] is not nought. */
    already: (count: number) =>
      `${format.number(count)} already in your history ${oneOrMany(count, 'is', 'are')} left out.`,
    nothing: 'Every listen in them is in your history already, or too short to count.',
    added: (count: number) => `${format.number(count)} ${oneOrMany(count, 'listen', 'listens')} added to your history.`,
    notHistory:
      'That is not a listening history Jukebox can read. Choose the files Last.fm, Spotify, Apple Music, YouTube Music or ListenBrainz gave you: CSV, JSON or HTML, or the zip they came in.',
    tooBig: 'That file is too big to read.',
    /** Where the only file chosen is the table of a YouTube Music library, which has no times in it. */
    youtubeLibraryOnly: 'That is the list of songs in your YouTube Music library, which says nothing of when they were heard. Choose it together with the history of what you watched, from the same Takeout.',
    failed: 'The listens could not be imported. Nothing was changed.',
    /** The page the import is made from (2 Dec, Kayra): how to get each app's history, and one way to choose the files of any. */
    intro: 'Get your listening history from each app below, then choose the files here: all at once, or one app at a time. Nothing changes until you have seen what was found and said yes.',
    choose: 'Choose files',
    /** A link to where an app's history is asked for; [place] is that place's own name, `Google Takeout`. */
    open: (place: string) => `Open ${place}`,
    /** How to get each app's history, a few sentences each, under its name. */
    how: {
      spotify: 'On Spotify’s privacy page, ask for your extended streaming history: every year you have listened, to the second. It can take up to 30 days; account data comes sooner and holds the last year. Spotify emails you when it is ready: download the zip and choose it here as it is.',
      youtube: 'On Google Takeout, deselect everything, then tick only YouTube and YouTube Music. In its data keep history and music-library-songs, and in its formats choose JSON for the history. Google emails you when it is ready: download the zip and choose it here as it is. YouTube does not say how long a song played, so one skipped within half a minute is told by the next and left out.',
      apple: 'On Apple’s Data and Privacy page, ask for a copy of your Apple Media Services information. Apple emails you when it is ready, within a week: download the zip and choose it here as it is.',
      lastfm: 'Last.fm has no export of its own. A free exporter made by its listeners, like the one linked here, writes your scrobbles into a CSV file: choose that file here.',
      listenbrainz: 'On ListenBrainz, export your listens from Settings › Export, and choose the file here.',
    },
    /** Over the songs and the artists most listened to among what would be brought in. */
    topSongs: 'Most listened songs',
    topArtists: 'Most listened artists',
  },
  /** The songs listened to elsewhere and not on this phone, to be found and fetched (2 Dec, Kayra). */
  missing: {
    title: 'Not on this phone',
    /** On the import page, the way to the page of them, and under it. */
    row: 'Songs not on this phone',
    rowNote: 'Find and download the songs you listened to that are not here, the most listened first.',
    note: 'Songs you listened to in another app that are not on this phone, the most listened first. Tick the ones to find and download; nothing is fetched until you say so.',
    none: 'Every song in your listening history is on this phone.',
    /** For a screen reader: what the tray of 100, 300, 500 is. */
    showLabel: 'How many of the most listened to show',
    shown: (count: number, total: number) => `The ${format.number(count)} most listened of ${format.number(total)}.`,
    intoList: 'Put them in a new list',
    intoListNote: 'Each song joins the list as it arrives.',
    listTitle: 'List name',
    listName: 'From my listening history',
    /** The list's name where every song chosen was heard in one app; [app] is its name. */
    listFrom: (app: string) => `From ${app}`,
    chosen: (count: number) => `${format.number(count)} chosen`,
    fetch: (count: number) => `Download ${format.number(count)}`,
    asked: (count: number) =>
      `${format.number(count)} ${oneOrMany(count, 'song', 'songs')} asked for. ${oneOrMany(count, 'It arrives', 'They arrive')} in Downloads, and the listens go with ${oneOrMany(count, 'it', 'each')}.`,
    refused: 'The songs could not be asked for.',
  },
};
