import { format } from './format.ts';
import { oneOrMany } from '../write.ts';

/**
 * Words that many screens say the same way.
 *
 * Kept short on purpose. A word belongs here when it is the same word wherever
 * it appears — Cancel, Save, a count of tracks — and not merely when two
 * screens happen to use the same English for different things, which the next
 * language may well need two wordings for.
 */
export const common = {
  cancel: 'Cancel',
  /** For a moment after something is taken out, the way to have it back (`ui/undo.ts`). */
  undo: 'Undo',
  undone: { reset: 'Reset', removedFromList: (title: string) => `Taken out of the list: ${title}`, removedFromQueue: (title: string) => `Taken out of the queue: ${title}`, letGo: (title: string) => `Let go: ${title}` },
  save: 'Save',
  done: 'Done',
  ok: 'OK',
  /** A box for a number: what a screen reader calls typing one, and what it has to be. */
  typeNumber: 'Type a number',
  wholeFrom: (min: number, max: number) => `A whole number from ${format.number(min)} to ${format.number(max)}`,
  close: 'Close',
  back: 'Back',
  /** What a sign at the end of a row that slides is, to a screen reader (`MoreSigns`). */
  scrollBack: 'Scroll back',
  scrollOn: 'Scroll on',
  delete: 'Delete',
  remove: 'Remove',
  add: 'Add',
  edit: 'Edit',
  rename: 'Rename',
  yes: 'Yes',
  no: 'No',
  tryAgain: 'Try again',
  /** On a button beside one thing that failed, where `tryAgain` ends a sentence about it. */
  retry: 'Retry',
  import: 'Import',
  clear: 'Clear',
  selectAll: 'Select all',
  /** A setting that is not on, and the choice that turns one off. */
  off: 'Off',
  saved: 'Saved.',
  loading: 'Loading…',

  search: 'Search',
  clearSearch: 'Clear the search',

  play: 'Play',
  pause: 'Pause',
  nextTrack: 'Next track',
  previousTrack: 'Previous track',
  shuffle: 'Shuffle',
  /** The shuffle of a record or a list, said while it is playing shuffled. */
  playingShuffled: 'Shuffle, playing shuffled',
  addToQueue: 'Add to queue',
  /** A screen reader's way of moving a row of a list one place, where a finger would drag it. */
  moveUp: 'Move up',
  moveDown: 'Move down',

  unknownArtist: 'Unknown artist',
  unknownAlbum: 'Unknown album',

  tracks: (count: number) => `${format.number(count)} ${oneOrMany(count, 'track', 'tracks')}`,
  songs: (count: number) => `${format.number(count)} ${oneOrMany(count, 'song', 'songs')}`,
  albums: (count: number) => `${format.number(count)} ${oneOrMany(count, 'album', 'albums')}`,
  artists: (count: number) => `${format.number(count)} ${oneOrMany(count, 'artist', 'artists')}`,
  lists: (count: number) => `${format.number(count)} ${oneOrMany(count, 'list', 'lists')}`,
  files: (count: number) => `${format.number(count)} ${oneOrMany(count, 'file', 'files')}`,
  minutes: (count: number) => `${format.number(count)} min`,
  hours: (count: number) => `${format.number(count)} h`,

  fileUnreadable: 'That file could not be read.',
  /** The heading of the system's list of apps a song can be sent to. */
  shareWith: 'Share with',
  shareFailed: 'That could not be shared.',
  pictureFailed: 'That picture would not load.',

  /** What the screen that catches a failed draw says; see `ErrorBoundary`. */
  drawFailed: 'Something went wrong drawing this screen.',
  /** Under it, a button that copies what went wrong, where and on what phone, for sending on; what is said once it has, and if it could not. */
  drawFailedCopy: 'Copy the details',
  drawFailedCopied: 'Copied. Send it to whoever can look into it.',
  drawFailedNotCopied: 'Could not copy.',
};
