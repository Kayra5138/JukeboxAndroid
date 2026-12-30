import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import { migrate } from './migrations.ts';

let database: SQLiteDatabase | null = null;

/**
 * Opened lazily and kept for the life of the process.
 *
 * Opening it costs a schema check and, once, a migration, so the first caller
 * pays for all of them. Nothing should make that first caller a render: the
 * player provider reads its settings from an effect for exactly this reason.
 */
export function db(): SQLiteDatabase {
  if (database) return database;
  const opened = openDatabaseSync('jukebox.db');
  try {
    opened.execSync('PRAGMA journal_mode = WAL');
    /*
      With the journal written ahead, a commit need not wait for the disk to
      say it has it: what is written stays whole whatever happens, and at the
      very worst the last commit before the power went is lost. Left at FULL,
      every write -- a listen, a skip, the queue for ListenBrainz, two to four
      of them as a song changes -- held the app up on the disk, on a cheap
      phone's storage for tens of milliseconds each, just as the next song
      was being drawn.
    */
    opened.execSync('PRAGMA synchronous = NORMAL');
    migrate(opened);
  } catch (error) {
    // expo-sqlite hands back the same native connection for a path until it is
    // closed, so simply not keeping the reference would not undo anything: the
    // retry would land on this very handle, and it would still be holding the
    // file open and its write lock with it. Closing is what makes the next call
    // a genuinely fresh attempt.
    try {
      opened.closeSync();
    } catch {
      // Whatever went wrong closing, the migration failure is the one that
      // explains the state the user is in, so that is the one that propagates.
    }
    throw error;
  }
  database = opened;
  return database;
}

/**
 * How many rows this app has written since it started: the same number twice
 * is a database nothing was written to in between. For whatever would
 * otherwise go through all of it to find that out.
 */
export function rowsWritten(): number {
  return db().getFirstSync<{ n: number }>('SELECT total_changes() AS n')?.n ?? 0;
}

export function readSetting(key: string): string | null {
  if (!held) {
    // The whole table at the first asking: as the app starts, a hundred settings were a hundred queries one after another.
    held = new Map(db().getAllSync<{ key: string; value: string }>('SELECT key, value FROM settings').map((row) => [row.key, row.value]));
    stale.clear();
  }
  if (stale.has(key)) {
    const row = db().getFirstSync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
    if (row) held.set(key, row.value);
    else held.delete(key);
    stale.delete(key);
  }
  return held.get(key) ?? null;
}

/*
  The settings as last read, and the keys written since, which are read from
  the table again when next asked: a write can be inside a transaction that
  is rolled back, and the table is what says whether it stood.
*/
let held: Map<string, string> | null = null;
const stale = new Set<string>();

/** The settings read again from the table at the next asking: for whatever wrote them some other way, a backup put back. */
export function forgetSettings(): void {
  held = null;
  stale.clear();
}

/**
 * Writes a setting, and answers whether it was written.
 *
 * Never throws. Nearly every setting is written from a switch or a choice
 * somebody just made, in the handler of the press itself, where a throw is
 * an uncaught error; a database that will not take the write is the choice
 * not kept past this run, which is the lesser harm. Where a write has to
 * fail with what it is part of — inside a transaction — it is
 * {@link writeSettingOrThrow}.
 */
export function writeSetting(key: string, value: string): boolean {
  try {
    writeSettingOrThrow(key, value);
    return true;
  } catch (failure) {
    console.warn(`Could not keep the setting ${key}`, failure);
    return false;
  }
}

/** {@link writeSetting} that lets a failure through, for a write inside a transaction that must roll back with it. */
export function writeSettingOrThrow(key: string, value: string): void {
  stale.add(key);
  db().runSync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value
  );
}

/*
  Told of settings written by something other than what shows them: a sync
  with the computer. Whatever holds a setting in memory listens here and reads
  it again, so that a theme chosen on the computer shows at once rather than
  at the next start.
*/
const elsewhere = new Set<(keys: readonly string[]) => void>();

/** Listens for [keys] written elsewhere; answers how to stop. */
export function onSettingsChangedElsewhere(listener: (keys: readonly string[]) => void): () => void {
  elsewhere.add(listener);
  return () => elsewhere.delete(listener);
}

/** [reread] whenever any of [keys] is written elsewhere: what holds a setting in memory reading it again. */
export function whenChangedElsewhere(keys: readonly string[], reread: () => void): () => void {
  return onSettingsChangedElsewhere((changed) => {
    if (changed.some((key) => keys.includes(key))) reread();
  });
}

/** [keys] were written past their own setters: read afresh, and whatever holds them told. */
export function settingsChangedElsewhere(keys: readonly string[]): void {
  for (const key of keys) stale.add(key);
  for (const listener of elsewhere) {
    try {
      listener(keys);
    } catch (failure) {
      console.warn('A setting changed elsewhere could not be shown', failure);
    }
  }
}

/** A setting taken away, so that it reads as never set; inside a transaction, as {@link writeSettingOrThrow}. */
export function removeSettingOrThrow(key: string): void {
  stale.add(key);
  db().runSync('DELETE FROM settings WHERE key = ?', key);
}

export const SETTINGS = {
  /**
   * Media store relative path the library is read from, without a trailing
   * slash. A setting rather than a constant because `Music` is often a mixed
   * bag — ringtones, game audio, voice memos — while the actual collection sits
   * in one folder below it.
   */
  libraryRoot: 'library:root',
  /**
   * The folders under the library folder that are left out of the library,
   * as a JSON list of whole media store paths without slashes at either end
   * (`["Music/WhatsApp"]`). Absent or unreadable, nothing is left out. See
   * `library/hiding.ts`; the car reads it too, from its copy.
   */
  libraryLeftOut: 'library:leftOut',
  /**
   * How short a file has to be, in seconds, to be left out of the library:
   * one of `'0' | '10' | '30' | '60'`, `'0'` for not at all. Absent is the
   * same as `'0'`, which is where every install starts.
   */
  libraryShortest: 'library:shortest',
  /**
   * The pairs of tracks the user has said are two songs and not one song
   * twice, as a JSON list of `pairKey` in `library/copies.ts` (`["12:7"]`).
   * Absent or unreadable, none: every pair that looks like a copy is shown
   * on the Copies screen. Ids and not names, so that a third file turning
   * up later is asked about afresh.
   */
  libraryNotCopies: 'library:notCopies',
  /**
   * The downloads in the library the user has said are the song they are
   * filed as, though their video's title names another, as a JSON list of
   * `rightKey` in `discover/verify.ts` (`["12:dQw4w9WgXcQ"]`). Absent or
   * unreadable, none: every such file is shown on the Wrong downloads screen.
   * The file and the video, so that the same file fetched again from another
   * video is asked about afresh.
   */
  libraryRightDownloads: 'library:rightDownloads',
  /**
   * The songs of Discover's whose file was found to be another song and let
   * go, to be looked for again, as a JSON list of recording ids, newest last.
   * A song that turns up here a second time is put away instead of being
   * looked for once more: see `mendWrongFinds` in `discover/engine.ts`.
   */
  discoverWrongMended: 'discover:wrongMended',
  /** `'true'` when playback order is shuffled. */
  shuffle: 'player:shuffle',
  /** One of `'off' | 'one' | 'all'`. */
  repeat: 'player:repeat',
  /** Which stretch of history the stats screen opens on. */
  statsPeriod: 'stats:period',
  /** Which reading of it: the one being lived, the one before, or the stretch up to now. */
  statsWhich: 'stats:which',
  /** The recap's own choices: see `stats/recapSettings.ts`. */
  recapRank: 'recap:rank',
  recapRows: 'recap:rows',
  recapTime: 'recap:time',
  recapPlays: 'recap:plays',
  recapTotals: 'recap:totals',
  recapCompare: 'recap:compare',
  recapDaily: 'recap:daily',
  recapMinutes: 'recap:minutes',
  recapWall: 'recap:wall',
  recapPhotos: 'recap:photos',
  recapName: 'recap:name',
  recapDate: 'recap:date',
  recapHome: 'recap:home',
  recapHeadings: 'recap:headings',
  recapHidden: 'recap:hidden',
  recapColours: 'recap:colours',
  recapBackdrop: 'recap:backdrop',
  recapSize: 'recap:size',
  recapTapes: 'recap:tapes',
  /** The recap's later cards, each on or off (`recapCards`). */
  recapFirst: 'recap:first',
  recapObsession: 'recap:obsession',
  recapNewFaces: 'recap:newFaces',
  recapAlbum: 'recap:album',
  recapMonths: 'recap:months',
  recapListener: 'recap:listener',
  /** The year the year's recap was last offered for (`YearRecapOffer`). */
  recapYearOffered: 'recap:yearOffer',
  /**
   * Which way the library was last being looked at: one of the views in
   * `media/views.ts`. Absent, or naming a view that has since been turned off,
   * the first one on offer is drawn instead.
   */
  libraryView: 'library:view',
  /** How the Tracks view is drawn: the list, or one of the looks being tried (`components/looks`). */
  libraryTracksLook: 'library:tracksLook',
  /**
   * How far a list is pinched out into a wall of covers, after a colon and
   * the list's name (`library:zoom:tracks`): `components/looks/shared.tsx`.
   */
  listZoom: 'library:zoom',
  /** The order of the records on the rack, its own: `colour`, or one of the library's (`media/sort.ts`). */
  rackSort: 'library:sort:rack',
  /** `'map'` when the artists are drawn as a map (`components/artists/ArtistMap.tsx`) rather than as a list. */
  artistLook: 'library:artistLook',
  /** The artists' map as last laid out, with what it was laid out from: `components/artists/ArtistMap.tsx`. */
  artistMapLayout: 'library:artistMap',
  /** The artists put somewhere on the map by hand: see `MapPin`. */
  artistMapPins: 'library:artistMapPins',
  /** The colour of each record's cover, by its key, read once: `media/albumColours.ts`. */
  albumColours: 'library:albumColours',
  /**
   * The views the library's switch offers, as their names with commas between
   * — see `media/views.ts` for what an absent one means.
   */
  libraryViews: 'library:views',
  /**
   * One of `'name' | 'added' | 'played'` — see `media/sort.ts`.
   *
   * Kept for the library as a whole rather than per view. Tracks and records are
   * two ways of looking at one collection, and somebody who has said they want
   * to see what is new has said it about the collection, not about the shape it
   * happens to be drawn in.
   */
  librarySort: 'library:sort',
  /**
   * The order of the artists, and of the folders: `ArtistSort` in
   * `media/artists.ts` and `FolderSort` in `media/folders.ts`.
   *
   * Each its own, unlike the one above. These are not the collection drawn
   * another way but lists of other things, asked other questions — there is no
   * "most tracks" to ask of a track — so an answer given for one of them says
   * nothing about the others.
   */
  libraryArtistSort: 'library:sort:artists',
  libraryFolderSort: 'library:sort:folders',
  /** The folders view as a list or a tree (`'list'`, `'tree'`), and which folders of the tree are laid open, as a JSON list of their paths: see `library/FolderTree.tsx`. */
  libraryFolderLook: 'library:look:folders',
  libraryFolderOpen: 'library:folders:open',
  /** Which records of the albums list are folded, every one but some or none but some: see `media/albumLines.ts` `Folds`. */
  libraryAlbumsFolded: 'library:albums:folded',
  /** The tapes view as a list or a bookcase (`'list'`, `'bookcase'`): see `tapes/TapeShelves.tsx`. */
  libraryTapeLook: 'library:look:tapes',
  /** Songs' tempos put right by hand on the DJ screen, a JSON object of track id to beats a minute (`lib/dj/saved.ts`). */
  djBpm: 'dj:bpm',
  /** How far the DJ screen's tempo faders reach either way, in per cent: `'8' | '16' | '50'` (`lib/dj/saved.ts`). */
  djRange: 'dj:range',
  /** The DJ screen's crate, the songs gathered to be played: a JSON list of track ids, in the order gathered (`lib/dj/crate.ts`). */
  djCrate: 'dj:crate',
  /** Songs' first beats put right by hand on the DJ screen, a JSON object of track id to milliseconds (`lib/dj/saved.ts`). */
  djGrid: 'dj:grid',
  /** Songs' four hot cues on the DJ screen, a JSON object of track id to four places in milliseconds or nulls (`lib/dj/saved.ts`). */
  djCues: 'dj:cues',
  /** Whether the DJ screen puts loops and hot cues on the beat: `'0'` off; absent is on. */
  djQuantize: 'dj:quantize',
  /** Whether the DJ screen's tempo goes from deck A's to B's with the crossfader: `'1'`, or absent. */
  djBlend: 'dj:blend',
  /** Whether the DJ screen's decks keep their pitch at another tempo: `'1'`, or `'0'`; absent is on. */
  djKeyLock: 'dj:keyLock',
  /** The order of the lists people made on the Lists tab: `lists/order.ts`. */
  listsOrder: 'lists:order',
  /** The tapes' order: `tapes/sort.ts`. */
  libraryTapeSort: 'library:sort:tapes',
  /** Which of the tapes view's parts are shown: `tapes/sort.ts`. */
  libraryTapeFilter: 'library:tapes:filter',
  /**
   * `'false'` when records are browsed as a list rather than as a rack with
   * the phone on its side; anything else, a rack.
   */
  coverFlow: 'library:coverFlow:landscape',
  /**
   * `'true'` when records are browsed as a rack with the phone held upright,
   * the same rack across the top of the screen and the tracks of the record
   * in front under it; anything else, a list. Asked apart from the other: a
   * rack that is to be had either way round is not the same question.
   */
  coverFlowUpright: 'library:coverFlow:upright',
  /**
   * `'true'` when the decoration should hold still.
   *
   * For a phone that cannot afford it. Everything this turns off is something
   * that was added to make a moment legible — the player rising rather than
   * appearing, a life swelling as it comes back, the board washed in colour
   * when one is lost — and on hardware that drops frames doing it, the moment
   * is less legible with the animation than without.
   *
   * Off by default, because most phones manage and the decoration is doing a
   * job. It is deliberately not tied to the system's own reduce-motion switch:
   * that one is an accessibility preference about vestibular discomfort, and
   * someone who turns it on has not thereby asked a game to look plainer.
   */
  reduceMotion: 'ui:reduceMotion',
  /** `'false'` when rows of tracks leave out the three dots that open their menu; anything else shows them. */
  moreButton: 'ui:moreButton',
  /** `'false'` where the cross at the end of each row of the queue, or of a list, is not wanted: see `ui/removeButton.ts`. */
  removeButtonQueue: 'ui:removeButton:queue',
  removeButtonLists: 'ui:removeButton:lists',
  /** `'true'` where the tabs at the foot show their names under their icons; anything else, icons alone. See `ui/tabLabels.ts`. */
  tabLabels: 'ui:tabLabels',
  /** `'false'` where the tabs at the foot are a strip; anything else, a capsule clear of the edges. See `ui/tabFloating.ts`. */
  tabFloating: 'ui:tabFloating',
  /** `'false'` where the bar along the top of a tab's page runs across the top; anything else, a card clear of the edges. See `ui/topFloating.ts`. */
  topFloating: 'ui:topFloating',
  /** `'true'` where the floating top bar is one pane; anything else, two, its tabs apart from the rest. See `ui/topFloating.ts`. */
  topMerged: 'ui:topMerged',
  /** `'true'` where the bar along the top of a tab goes out of the way as its list is scrolled down. See `ui/topHide.ts`. */
  topAutoHide: 'ui:topAutoHide',
  /** `'true'` where each tab is shown as a finger sliding along the tab bar comes to it, rather than when it is let go: see `ui/slideAlong.ts`. */
  liveTabs: 'ui:liveTabs',
  /** `'true'` where the floating tabs and the bar of what is playing are one pane; anything else, a pane each. See `ui/tabFloating.ts`. */
  bottomMerged: 'ui:bottomMerged',
  /** The lists something was last put in from the list picker, most recent first, as a JSON list of ids: the picker's order. */
  listsRecent: 'lists:recent',
  /** Whether Favorites is shown among the lists. Shown unless 'false'; the heart fills it either way. */
  favoritesShown: 'lists:favoritesShown',
  /** How fast each tape is played, by its folder, as `{ folder: speed }`: see `tapes/speed.ts`. */
  tapeSpeeds: 'tapes:speeds',
  /** The music's own speed, kept while a tape plays at its own, to go back to after it. */
  musicSpeed: 'tapes:musicSpeed',
  /** How far a tape's jump buttons go back and forward, in seconds: see `tapes/settings.ts`. */
  tapeBack: 'tapes:back',
  tapeForward: 'tapes:forward',
  /** The jumps a book or a show was given of its own, by its folder, as `{ folder: { back, forward } }`: see `tapes/ownJumps.ts`. */
  tapeOwnJumps: 'tapes:ownJumps',
  /** `'false'` when the episodes of followed podcasts may be fetched by themselves on mobile data too; on Wi‑Fi only otherwise. */
  podcastsWifiOnly: 'podcasts:wifiOnly',
  /** How many days a song listened to from the Search tab and not kept stays: see `listen/`. Absent, a week. */
  listenDays: 'listen:days',
  /** The songs listened to and kept, by the song each became: see `listen/kept.ts`. */
  listenKept: 'listen:kept',
  /** `'true'` once the marks of tapes deleted before marks went with them were taken away: see `tapes/marks.ts`. */
  marksSwept: 'tapes:marksSwept',
  /** The language books are searched in on Add tapes, by its two letters, or `all`: see `books/archive.ts`. Absent, the app's own. */
  bookLanguage: 'books:language',
  /** How many days after it was heard to the end an episode of a followed podcast is deleted; absent or `0` is never. */
  podcastsDeletePlayedDays: 'podcasts:deletePlayedDays',
  /** How the app vibrates under a touch: `ui/haptics.ts`, as JSON. Absent is everything, at the middle strength. */
  haptics: 'ui:haptics',
  /** Whether what somebody saves about a track is written into its file as well: `filetags/auto.ts`. Off unless 'true'. */
  writeEdits: 'files:writeEdits',
  /** Whether what lookups find is written into the files as well. Off unless 'true'. */
  writeLookups: 'files:writeLookups',
  /** Tracks whose lookups wait to be written into files that need asking first, as a JSON list of ids. */
  writeWaiting: 'files:writeWaiting',
  /** The tabs left off the bar, as JSON: `storedHidden` in `ui/tabChoice.ts`. Absent, every tab is there. */
  hiddenTabs: 'ui:hiddenTabs',
  /**
   * Which writing a song's name is shown in where a lookup found it in two —
   * Latin letters (`latin`) or its own (`original`): see `ScriptNames` in
   * `media/enriched.ts`. Absent, Latin letters. A preference, and travels.
   */
  scriptNames: 'ui:scriptNames',
  /**
   * `'true'` while a round button floats over the app whenever something is
   * being downloaded; see `components/DownloadsButton.tsx`.
   *
   * Off unless asked for. It is drawn over whatever screen is open, and a
   * thing that turns up over somebody's library unbidden is in the way before
   * it is useful: the queue has a screen of its own for whoever goes looking.
   */
  downloadsButton: 'ui:downloadsButton',
  /** Where that button was put, held and dragged: the side of the screen and how far above its place at the foot, `'right:0'`; see `ui/downloadsButton.ts`. */
  downloadsButtonPlace: 'ui:downloadsButtonPlace',
  /** Whether the bar to take hold of beside a long list is always there, there while it moves, or never: see `ui/scrollBar.ts`. */
  scrollBar: 'ui:scrollBar',
  /** The order of the tabs along the bar, and of the library's views along its switch: see `ui/order.ts`. */
  tabOrder: 'ui:tabOrder',
  libraryViewOrder: 'ui:libraryViewOrder',
  /** Whether a list's page says what might belong in it, under its songs: see `ui/listSuggestions.ts`. */
  listSuggestions: 'ui:listSuggestions',
  /** Whether a song turned away or taken out can be had back for a moment after: see `ui/undo.ts`. */
  undoOffers: 'ui:undoOffers',
  /** The bar of what is playing, as it is set in Settings → Mini player: see `ui/miniPlayer.ts`. */
  miniProgress: 'mini:progress',
  miniButtonOrder: 'mini:buttonOrder',
  miniButtons: 'mini:buttons',
  miniLine: 'mini:line',
  miniSwipe: 'mini:swipe',
  miniHold: 'mini:hold',
  miniCover: 'mini:cover',
  miniFloating: 'mini:floating',
  miniTint: 'mini:tint',
  miniLeftHanded: 'mini:leftHanded',
  /** `'false'` where the player leaves out its add-to-list button; anything else shows it. */
  listButton: 'player:listButton',
  /**
   * What the shuffle button over the tracks plays, and the widget's and the
   * car's with it: `all`, `list:` and a list's id, or `auto:` and one of the
   * lists made from the listening. See `lists/shuffleSource.ts`.
   */
  shuffleSource: 'library:shuffleSource',
  /** What that button says: the name of what it plays, words of the user's, or nothing beside its icon. JSON. */
  shuffleLabel: 'library:shuffleLabel',
  /**
   * What stands where the cover is in the player, for a song: `cover`, or
   * `record`, the cover the label of a record that turns while it plays.
   * Absent, the cover. See `ui/coverLook.ts`.
   */
  songLook: 'player:songLook',
  /** And for a tape: `cover`, or `cassette`, its reels turning and the tape going from one to the other as it plays. */
  tapeLook: 'player:tapeLook',
  /** What moves with the music round what stands where the cover is: `none`, `spectrum`, `ripple`, `breathe` or `scope`. See `ui/coverLook.ts`. */
  coverMotion: 'player:coverMotion',
  /** `'on'` where a record in the player has its arm over it, the needle following the song; see `ui/coverLook.ts`. */
  tonearm: 'player:tonearm',
  /**
   * `'false'` where the app is not to look for a newer yt-dlp by itself.
   * Anything else, and nothing at all, is yes: see `lib/youtube/extractor.ts`
   * for what the look is, and how rarely it is made.
   */
  extractorCheck: 'downloads:extractorCheck',
  /** What the last look found and when it was made, as `Known` in that file writes it. */
  extractorKnown: 'downloads:extractorKnown',
  /**
   * How late the sound is by the time it is heard, in milliseconds.
   *
   * Only the tiles game reads it, but what it describes belongs to the
   * listener's output rather than to the game: a Bluetooth speaker runs a
   * fifth of a second behind whatever is feeding it, and that is as true of
   * the next thing that has to line up with the ear as it is of this one.
   */
  tilesOffsetMs: 'tiles:offsetMs',
  /** One of the ids in `lib/tiles/game.ts`, so the last choice is offered first. */
  tilesDifficulty: 'tiles:difficulty',
  /** Whether the song's words are shown over the board while a run is played, and in which language: `off`, `original` or `translated` (once `true`/`false`). */
  tilesLyrics: 'tiles:lyrics',
  /**
   * How far the player's two jump buttons move, in seconds.
   *
   * Settable because the right step belongs to what is being listened to
   * rather than to the player. Ten seconds is a line of a song and most of a
   * spoken sentence; it is also nothing at all in a half-hour mix, where the
   * thing being looked for is a minute away.
   */
  jumpSeconds: 'player:jumpSeconds',
  sleepTimer: 'player:sleepTimer', // What the sleep timer was last set to; see `player/sleep.ts`.
  /**
   * What plays when the queue is about to run out: one of
   * `'off' | 'library' | 'fresh' | 'mixed'` — nothing, similar songs from the
   * library, new songs from Discover, or the two together. Absent or anything
   * else, `'off'`; see `player/autoplay/plan.ts`. A preference, and travels in
   * a backup.
   */
  autoplay: 'player:autoplay',
  /**
   * Which songs at the end of the queue were picked by the above, so that the
   * heading over them is still there after the app is closed and opened: the
   * ids of those songs in order, and whether the picks were taken out of the
   * queue that begins with `head`. As `TailNote` in `player/autoplay/tail.ts`
   * writes it. About this phone's queue, and so stays behind in a backup.
   */
  autoplayQueued: 'player:autoplay:queued',
  /**
   * How many songs each top-up adds, from the library and from Discover, as
   * `library,fresh`: see `BatchSizes` in `player/autoplay/plan.ts`. For the
   * end of any queue and for a queue begun as similar songs alike. Absent,
   * eight and four. A preference, and travels in a backup.
   */
  autoplaySizes: 'player:autoplay:sizes',
  /**
   * What a tap on a track plays: one of `'list' | 'shuffled' | 'similar' |
   * 'only'` — the list from that track on, the rest of it shuffled, similar
   * songs, or the track alone. Absent or anything else, `'list'`; see
   * `player/tap.ts`. A preference, and travels in a backup.
   */
  onTap: 'player:onTap',
  /**
   * `'1'` where the above holds on the pages of albums, lists, artists and
   * folders too, and not only on Tracks and in search results. Absent, it does
   * not: a record is mostly listened to in its order.
   */
  onTapEverywhere: 'player:onTapEverywhere',
  /**
   * Where the songs come from in a queue begun as similar songs to the one
   * tapped: `'library' | 'fresh' | 'mixed'`, as for the end of any queue
   * (`autoplay` above) but chosen apart from it. Absent or anything else,
   * `'library'`. A preference, and travels in a backup.
   */
  onTapSimilar: 'player:onTap:similar',
  /**
   * The language the app speaks, as the id of one in `i18n/languages.ts`.
   *
   * Chosen by hand and deliberately not taken from the phone: absent, the app
   * is in English whatever the phone is in.
   */
  language: 'ui:language',
  /**
   * `'system'`, or the id of a theme in `theme/registry.ts`. Absent, or naming
   * a theme that is no longer there, it is `'system'`.
   */
  theme: 'ui:theme',
  /** How round the app's corners are, one of `ROUNDNESS`: see `theme/measures.ts`. */
  roundness: 'ui:roundness',
  /** How round the covers' corners are, a step of `ROUNDNESS` of their own (28 Nov); unset, the same as `roundness`. */
  coverRoundness: 'ui:coverRoundness',
  /** Whether the themes of glass have a plain gradient for a page in place of a photograph or the cover's sky: off until turned on. */
  plainGlass: 'ui:plainGlass',
  /**
   * The colours of the theme somebody made for themselves, as
   * `theme/custom.ts` writes them: the page, the accent and perhaps a card.
   * Kept whether or not that theme is the one chosen, so that going to
   * another and coming back finds it as it was left. Absent, its defaults.
   */
  customTheme: 'ui:theme:custom',
  /**
   * The theme following the phone uses while the phone is in its light mode,
   * and the one for its dark mode: a theme's id each. Absent, they are the
   * plain light theme and the plain dark one.
   */
  themeLight: 'ui:theme:light',
  themeDark: 'ui:theme:dark',
  /** `'true'` while the app opens in a theme drawn at random from `themeShufflePool`; see `theme/shuffle.ts`. */
  themeShuffle: 'ui:theme:shuffle',
  /** The ids of the themes that draw is made from, with commas between. Kept while the draw is off. */
  themeShufflePool: 'ui:theme:shufflePool',
  /** The same for each side while the theme follows the phone: drawn for the light side and the dark from their own (28 Nov). */
  themeShufflePoolLight: 'ui:theme:shufflePool:light',
  themeShufflePoolDark: 'ui:theme:shufflePool:dark',
  /** `'false'` where the shelves of themes in Look & feel are folded to the one chosen; shown otherwise. */
  themeShelvesShown: 'ui:theme:shelvesShown',
  /** `'true'` once the card saying a theme of glass is held still without its blur has been read and put away. See `theme/ThemeShelves.tsx`. */
  stillGlassTold: 'ui:theme:stillGlassTold',
  /** `'true'` once the note on a shared song's page, that YouTube Music's and Spotify's links can open in the app when tapped, has been put away. See `share/ForeignLinks.tsx`. */
  foreignLinksTold: 'ui:share:foreignLinksTold',
  /**
   * The language lyrics are translated into, as the translator's tag for it.
   * Absent, English; see `lyrics/target.ts`.
   */
  lyricsTarget: 'lyrics:target',
  /**
   * The folders `.lrc` files are read from, beside the songs in them: a JSON
   * list of the system's address for each and a name to show, as
   * `writeFolders` in `lyrics/local.ts` writes it. Absent or empty, no `.lrc`
   * is read. Each was picked by the user once, with the system's folder
   * picker, which is the only way Android lets an app read a text file it did
   * not make; the grant itself is the system's and is checked at every read,
   * so a list restored onto another phone reads as no folders at all.
   */
  lyricsFolders: 'lyrics:folders',
  /**
   * How the library's offer to look its files up was answered: how often, when,
   * and whether with a yes. As `OfferKept` in `metadata/offer.ts` writes it.
   * Absent, it has never been asked.
   */
  lookupOffer: 'metadata:offer',
  /**
   * Whether this install shows the newcomer's tips, and which have been put
   * away: `TipsKept` in `ui/tips.ts`. Absent, it is decided the first time a
   * tip could show, from whether anything has been listened to.
   */
  tips: 'ui:tips',
  /**
   * Whether the first start's setup has been seen: `WelcomeKept` in
   * `ui/welcome.ts`. Absent, it is owed to a new install and written once it
   * is finished. Which version of the setup is `setupSeen`, below.
   */
  welcome: 'ui:welcome',
  /**
   * The setup version this install has seen through to the end, as a whole
   * number: `SETUP_VERSION` in `ui/welcome.ts`. Absent is nought, an install
   * from before the first start was more than the language. Somebody whose
   * number is lower than the app's is shown the newer screens once. About
   * this phone and what it has shown, so it stays behind in a backup.
   */
  setupSeen: 'ui:setup',
  /**
   * The last fifty things that went wrong, scrubbed of anything that could
   * be somebody's, for the report screen to show: `ErrorLog` in
   * `support/errorLog.ts`. Never sent anywhere by the app.
   */
  errorLog: 'support:errors',
  /**
   * `'false'` where the app is not to ask GitHub whether there is a newer
   * Jukebox. Anything else, and nothing at all, is yes: see
   * `support/update.ts` for what is asked, and how rarely.
   */
  updateCheck: 'support:updateCheck',
  /** What the last of those asks found and when it was made, as `UpdateKnown` in that file writes it. */
  updateKnown: 'support:updateKnown',
  /**
   * How a list written out as a playlist file names its songs: `'phone'`
   * for whole paths on the phone, `'library'` for paths from the library
   * folder down, for a computer. Absent or anything else, `'phone'`; see
   * `PathStyle` in `playlists/m3u/write.ts`. The last one chosen is offered
   * first, since somebody exporting for their PC does it again.
   */
  listFilePaths: 'lists:filePaths',
  /**
   * Automatic backup: see `backup/auto.ts`. `'true'` while it is on; the
   * address of the folder this phone was given to write them into; when the
   * last was made, in milliseconds; and `'folder'` or `'failed'` where the
   * last try came to nothing, empty after one that worked. All four are this
   * phone's and stay behind in a backup (see `carried` in `backup/format.ts`):
   * the folder is a grant made here and means nothing anywhere else.
   */
  backupAuto: 'backup:auto',
  backupFolder: 'backup:folder',
  backupLast: 'backup:last',
  backupTrouble: 'backup:trouble',
  /** How often one is made, `'daily'` or `'weekly'`, and how many are kept: `backup/due.ts`. Preferences, and travel. */
  backupEvery: 'backup:every',
  backupKeep: 'backup:keep',
  /**
   * `'true'` where songs the app downloaded itself are deleted by themselves
   * once nobody has listened to them for a while; off otherwise. See
   * `space/auto.ts`, which also reads the four after it: after how many months,
   * whether Favorites and other lists are let go of too, and when it last looked.
   */
  spaceAutoDelete: 'space:autoDelete',
  spaceAutoMonths: 'space:autoMonths',
  spaceAutoFavorites: 'space:autoFavorites',
  spaceAutoLists: 'space:autoLists',
  spaceAutoLooked: 'space:autoLooked',
  /**
   * The sync with a computer (`lib/sync/`), this phone's own and never in a
   * backup: the last row of the plays, skips and tape listens put into the
   * change log, so that a sync reads only what is new; and the groups of
   * shared settings this phone keeps apart, a JSON list (Settings › Sync).
   */
  syncLoggedPlays: 'sync:logged:plays',
  syncLoggedSkips: 'sync:logged:skips',
  syncLoggedTapes: 'sync:logged:tapes',
  syncLoggedLyrics: 'sync:logged:lyrics',
  syncApart: 'sync:apart',
  /** Songs edited on the computer and brought by a sync, waiting to be written into their files with one question (`filetags/auto.ts`). */
  writeSynced: 'files:writeSynced',
  /** Downloads filed under a record, waiting for their file to take the record's details as well, as JSON [id, since] pairs (`filetags/auto.ts`). */
  writePlaced: 'files:writePlaced',
  /** Whether the downloads filed under a record before their files took its details have been written once: 'true' when done. */
  writePlacedBefore: 'files:writePlacedBefore',
  /**
   * Whether the computer's songs and tapes new since the two met come by
   * themselves (§8.2b; 11 Dec, Kayra): on unless `'false'`. When the two first
   * met is kept by each computer's id, `sync:met:<id>`.
   */
  syncAutoFetch: 'sync:autoFetch',
  syncMet: 'sync:met',
} as const;
