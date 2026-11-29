import { format } from './format.ts';
import { oneOrMany } from '../write.ts';

/** The lists tab, one list, and the pickers that add to them. */
export const lists = {
  /** Naming a list, wherever one is made. */
  /** The list the heart fills: its name as it is made, and why it has no Delete. See `playlists/favorites.ts`. */
  favorites: { name: "Favorites", kept: "Favorites cannot be deleted. It can be renamed, emptied, or hidden in Settings → Lists." },
  naming: {
    heading: 'Name the list',
    placeholder: 'List name',
    create: 'Create',
  },

  /** `PlaylistsScreen`: the tab. */
  screen: {
    newList: 'New list',
    fromTag: 'From a tag',
    empty: 'Nothing yet. A list is an order you chose — which is the one thing tags cannot hold.',
    /** Under the name of a list that is read from a tag; [count] is how many it holds. */
    followingTag: (count: number, tag: string) =>
      `${format.number(count)} ${oneOrMany(count, 'track', 'tracks')} · follows ${tag}`,
    fromListening: 'From your listening',
    /** Under the title of the tab: how many lists there are. */
    count: (count: number) => `${format.number(count)} ${oneOrMany(count, 'list', 'lists')}`,
    /** The button of three dots beside the title, and the sheet it opens. */
    more: 'More',
    files: 'Playlist files',
    yours: 'Your lists',
    /** Over the lists pinned to the head of the tab. */
    pinned: 'Pinned',
    /** Over the plus on the bar at the top of the tab, as the order's name is over the order. */
    newShort: 'New',
    /** Where the lists made from listening would be, before there is listening enough for any. */
    heardEmpty: 'Lists made from your listening come as you listen.',
    /** What a screen reader calls the hold on a list's row, which opens its menu. */
    listMenu: 'List options',
    /** The box the round search button opens over the lists, and what it says when nothing matches. */
    search: 'Search lists',
    noMatch: 'No list by that name',
    /** Said when a list is to be made of the queue and there is nothing in it. */
    queueEmpty: 'Nothing is in the queue',
    /** The plus at the top of the tab: every way a list is made. */
    new: {
      heading: 'New list',
      list: { label: 'Empty list', detail: 'Songs you add by hand' },
      smart: { label: 'Smart list', detail: 'Fills itself from rules' },
      tag: { label: 'From a tag', detail: 'Everything with one tag' },
      queue: { label: 'From the queue', detail: 'What is playing now, kept as a list' },
      importFiles: { label: 'Import playlists…', detail: 'From other players and services' },
    },
    /** Over the bar along the foot while lists are ticked. */
    chosen: (count: number) => `${format.number(count)} chosen`,
    /** What the button over the lists says they are in, short; read out whole; and what pressing it does. */
    order: {
      short: { played: 'Played', name: 'A–Z', made: 'New', songs: 'Songs', length: 'Length', manual: 'Own' },
      spoken: { played: 'Sorted by when last played', name: 'Sorted by name', made: 'Sorted by when made', songs: 'Sorted by how many songs', length: 'Sorted by how long it plays', manual: 'In your own order' },
      hint: 'Changes the order of your lists',
    },
    /** At the foot of the lists when not all of them fit: [count] is how many there are. */
    showAll: (count: number) => `Show all ${format.number(count)}`,
    showFewer: 'Show fewer',
    /** The button beside each list that plays it shuffled at once; read out with the list's name. */
    shuffleList: (list: string) => `Shuffle ${list}`,
    /** Read out on the tiles of lists made from listening. */
    holdToShuffle: 'Hold to shuffle and play',

    tagSheet: {
      heading: 'Make a list from a tag',
      follows: 'Follows the tag',
      copy: 'A copy',
      followsHint:
        'Always whatever carries the tag. Tag something later and it appears here; nothing in it can be reordered or removed.',
      copyHint:
        'Takes whatever carries the tag right now. The two go their own ways afterwards, so the list is yours to arrange.',
      noTags: 'No tags yet. Look some tracks up first.',
    },
  },

  /** The lists nobody made, by the ids in `db/autoLists.ts`. */
  /** What can be done to a list from the tab, held or by its dots. */
  menu: {
    select: { label: 'Select', hint: 'Then tick others to merge, write out or delete together' },
    copy: { label: 'Make a copy', hint: 'A new list with the same songs, or the same rules' },
    copyName: (name: string) => `${name} (copy)`,
    merge: 'Merge',
    mergeHeading: 'Name the merged list',
    merged: (count: number, name: string) => `${format.number(count)} lists merged into ${name}`,
    deleteMany: (count: number) => `Delete ${format.number(count)} lists?`,
    deleted: (count: number) => `${format.number(count)} lists deleted`,
  },

  auto: {
    mostPlayed: { name: 'Most played', hint: 'What you keep coming back to' },
    recentlyPlayed: { name: 'Recently played', hint: 'What you have heard last' },
    recentlyFound: { name: 'New this month', hint: 'First heard since the start of the month' },
    neverPlayed: { name: 'Never played', hint: 'In your library, not heard yet' },
    forgotten: { name: 'Forgotten', hint: 'Played a lot once, and not for half a year' },
    skipped: { name: 'Skipped most', hint: 'What you keep pressing next on' },
    thisHour: { name: 'Around this hour', hint: 'What you play at this time of day' },
    morning: { name: 'Mornings', hint: 'What you play in the morning' },
    evening: { name: 'Evenings', hint: 'What you play in the evening' },
    night: { name: 'Nights', hint: 'What you play late at night' },
    weekend: { name: 'Weekends', hint: 'What you play on Saturdays and Sundays' },
    recentlyAdded: { name: 'Recently added', hint: 'The newest in your library' },
    downloaded: { name: 'Downloaded', hint: 'What came in from YouTube and Discover' },
    lastYearThisMonth: { name: 'A year ago', hint: 'What you played this month last year' },
    thisYear: { name: 'This year', hint: 'Your most played since January' },
    notLately: { name: 'Not lately', hint: 'Played often until a month or so ago' },
    neverSkipped: { name: 'Never skipped', hint: 'Heard to the end every time' },
    heardOnce: { name: 'Heard once', hint: 'Played once and not again' },
    lovedRarely: { name: 'Loved, rarely played', hint: 'In Favorites, hardly ever put on' },
  },

  /** `PlaylistPicker`: putting tracks into a list. */
  picker: {
    /** Over the lists to choose from, which finish the sentence. */
    heading: (count: number) =>
      oneOrMany(count, 'Add 1 track to', `Add ${format.number(count)} tracks to`),
    noLists: 'No lists yet.',
    newList: 'New list…',
    /** For a screen reader, on a list in the picker that holds what is being added already: all of it, or [count] of [of]. On screen it is a tick, or the share. */
    inIt: (count: number): string => (count === 1 ? 'In it' : 'All in it'),
    someInIt: (count: number, of: number) => `${format.number(count)} of ${format.number(of)} in it`,
    removed: (count: number, list: string) =>
      oneOrMany(count, `Taken out of ${list}`, `${format.number(count)} tracks taken out of ${list}`),
    already: (list: string) => `Already in ${list}`,
    added: (count: number, list: string) =>
      oneOrMany(
        count,
        `1 track added to ${list}`,
        `${format.number(count)} tracks added to ${list}`
      ),
  },

  /** `TrackPicker`: a list going to fetch tracks. */
  trackPicker: {
    heading: 'Add tracks',
    search: 'Search the library',
    alreadyHere: 'Already in this list',
    add: (count: number) =>
      `Add ${format.number(count)} ${oneOrMany(count, 'track', 'tracks')}`,
  },

  /** The screen one list opens on: a list, a record, an artist, a folder. */
  list: {
    /** What each is called when what it was opened for is no longer there. */
    album: 'Album',
    artist: 'Artist',
    folder: 'Folder',
    list: 'List',

    everythingTagged: (tag: string) => `Everything tagged ${tag}, as it stands`,
    away: (count: number) =>
      oneOrMany(
        count,
        '1 more is not in the library right now',
        `${format.number(count)} more are not in the library right now`
      ),

    addTracks: 'Add tracks',
    cover: 'Cover',
    /** Pinning the list to the head of the Lists tab, and taking it off there. */
    pin: 'Pin',
    unpin: 'Unpin',
    deleteList: 'Delete list',

    albums: 'Albums',
    tracks: 'Tracks',
    opensAlbum: 'Opens the album',

    empty: {
      editable: 'Nothing in here yet. Add tracks above, or send them here from the library.',
      tag: 'Nothing carries that tag yet. Add it to a few tracks and they will appear here.',
      album: 'That record is not in the library any more.',
      artist: 'Nothing in the library is credited to them any more.',
      folder: 'There is nothing in that folder any more.',
      auto: 'Nothing qualifies yet. Listen to a few things first.',
    },

    mightBelong: 'Might belong here',
    mightBelongHint:
      'Judged from the tags the list already leans on, weighted so a rare one counts for more than a tag half the library carries.',

    choosePicture: 'Choose a picture…',
    firstFour: 'Use the first four',

    renameHeading: 'Rename the list',
    deleteQuestion: (name: string) => `Delete “${name}”?`,
    deleteHint: 'The list goes. The tracks stay on the phone.',
  },

  /** Lists as M3U playlist files: brought in from other players, written out for them. */
  files: {
    /** On the lists tab, under the two buttons. */
    importFiles: 'Import playlists…',
    exportAll: 'Export all lists…',
    /** On one list's page. */
    export: 'Export…',
    /** What a list or a file is called when nothing gives it a name. */
    untitled: 'Imported list',
    /** The list the songs saved with Spotify's heart come in as. */
    liked: 'Liked Songs',
    reading: 'Reading the playlists…',

    /** Choosing which of several playlists to bring in, before any of them is. */
    choose: {
      heading: 'Which playlists?',
      hint: 'The ticked ones come in as lists. Those with none of their songs in the library are left unticked.',
      found: (found: number, total: number) => `${format.number(found)} of ${format.number(total)} in the library`,
      all: 'All',
      none: 'None',
      bring: (count: number) => oneOrMany(count, 'Import 1 playlist', `Import ${format.number(count)} playlists`),
    },
    /** When a list of the file's name is already there. */
    conflict: {
      heading: (name: string) => `There is already a list called “${name}”`,
      hint: 'The playlist can take its place, keeping its cover, or come in as a list of its own.',
      replace: 'Replace it',
      keepBoth: (name: string) => `Add as “${name}”`,
      skip: 'Skip this playlist',
    },

    /** What came of an import, one line per playlist picked. */
    result: {
      heading: 'Imported',
      imported: (name: string, found: number, total: number) =>
        `Imported list ${name}: ${format.number(found)} of ${format.number(total)} found`,
      repeated: (count: number) =>
        oneOrMany(
          count,
          'One track was in the playlist twice; a list holds it once.',
          `${format.number(count)} tracks were in the playlist more than once; a list holds each once.`
        ),
      showMissing: (count: number) => `Show the ${format.number(count)} not found`,
      hideMissing: 'Hide them',
      /** Why an entry was not found. */
      reasons: {
        notFound: 'Nothing in the library fits',
        ambiguous: 'More than one track fits',
        web: 'A web address, not a file',
      },
      tooBig: (file: string) => `${file} is too big to be a playlist.`,
      unreadable: (file: string) => `${file} could not be read as a playlist.`,
      empty: (file: string) => `${file} has nothing in it.`,
      skipped: (file: string) => `${file} was skipped.`,
      encoding: (encoding: string) => `Read as ${encoding}`,
      open: 'Open',
    },

    /** Choosing how the songs are named in what is written. */
    exportSheet: {
      heading: 'Export as a playlist',
      headingAll: 'Export all lists',
      phone: 'Phone paths',
      phoneHint:
        'Whole paths such as /storage/emulated/0/Music/…, which other players on this phone understand wherever the file is put.',
      library: 'From the library folder',
      libraryHint:
        'Paths starting inside the library folder, for a computer with the same music. Put the file at the top of that folder.',
      save: 'Save…',
      chooseFolder: 'Choose a folder…',
      allHint:
        'One .m3u8 file for each of your lists, in a folder you choose. A file of the same name already there is replaced.',
    },

    saved: (name: string) => `Saved ${name} as a playlist`,
    savedAll: (count: number, folder: string) =>
      oneOrMany(count, `1 list saved to ${folder}`, `${format.number(count)} lists saved to ${folder}`),
    notSaved: (names: string) => `Not saved: ${names}`,
    leftOut: (count: number) =>
      oneOrMany(
        count,
        '1 track was left out: it is not under the library folder now.',
        `${format.number(count)} tracks were left out: they are not under the library folder now.`
      ),
    failed: (reason: string) => `That did not work: ${reason}`,
  },
};
