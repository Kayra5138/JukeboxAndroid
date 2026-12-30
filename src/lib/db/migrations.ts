/**
 * Schema history, applied in order and never twice.
 *
 * `user_version` counts how many of these a database has had, so a launch that
 * has nothing to do reads one pragma and stops. That matters because the two
 * one-time data fixups below used to run on every single open: a full scan of
 * `track_metadata` with an insert-select behind it, and a rewrite pass over
 * `plays`, both on the thread that draws the first frame.
 *
 * The table definitions are deliberately *not* part of that history. Versioning
 * arrived long after the app shipped, and the installs in the wild are spread
 * across every shape the schema has ever had — settings alone, settings and
 * plays, and each of the three later tables in turn. They only ever converged
 * because these `IF NOT EXISTS` statements ran on every open, so they still run
 * on every open; what the versioning buys is skipping the expensive data
 * fixups, which is where the cost actually was.
 */

/** The parts of a database this needs. Kept small so it can be given a plain
 * SQLite handle in a test rather than the Expo one. */
export type MigrationTarget = {
  execSync(sql: string): void;
  getFirstSync<T>(sql: string): T | null;
};

const BASE_SCHEMA = `
  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );

  -- Title and artist are denormalized on purpose: a media store id stops
  -- resolving once the file is moved or deleted, and history has to outlive
  -- the file it came from.
  CREATE TABLE IF NOT EXISTS plays (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    track_id       TEXT    NOT NULL,
    title          TEXT    NOT NULL,
    artist         TEXT,
    filename       TEXT    NOT NULL,
    started_at     INTEGER NOT NULL,
    seconds_played REAL    NOT NULL,
    completed      INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS plays_started_at ON plays (started_at);
  CREATE INDEX IF NOT EXISTS plays_track_id   ON plays (track_id);

  -- Kept apart from plays so that re-running enrichment improves every past
  -- statistic rather than only the listens recorded after it.
  CREATE TABLE IF NOT EXISTS track_metadata (
    track_id    TEXT PRIMARY KEY NOT NULL,
    status      TEXT NOT NULL,
    source      TEXT,
    title       TEXT,
    artist      TEXT,
    album       TEXT,
    genre       TEXT,
    year        INTEGER,
    artwork_url TEXT,
    fetched_at  INTEGER NOT NULL
  );

  -- Tags rather than one genre, because a track is rarely one thing: the
  -- sources describe a song as gothic *and* metal *and* japanese, and which
  -- of those you want depends on what you are looking for.
  --
  -- position is the order of importance: 0 is the one that best describes the
  -- track, so the list can be shown, and reordered, meaningfully.
  CREATE TABLE IF NOT EXISTS track_tags (
    track_id TEXT    NOT NULL,
    tag      TEXT    NOT NULL,
    position INTEGER NOT NULL,
    source   TEXT    NOT NULL,
    PRIMARY KEY (track_id, tag)
  );

  CREATE INDEX IF NOT EXISTS track_tags_tag ON track_tags (tag);

  -- Both forms are kept. The timed one is what scrolls with the song, but it
  -- is not always available, and plain words are better than none. A row with
  -- neither records that the database was asked and had nothing.
  CREATE TABLE IF NOT EXISTS track_lyrics (
    track_id   TEXT PRIMARY KEY NOT NULL,
    plain      TEXT,
    synced     TEXT,
    fetched_at INTEGER NOT NULL
  );

  -- Lists somebody made, as against tags, which say what a track is.
  --
  -- The two look alike and are not. A tag answers what a track *is* — a
  -- property, unordered, shared, and half of them come off the internet. A
  -- list answers what somebody wants to *hear*, in an order they chose. You
  -- can build a list out of tags; you cannot express "these nine, in this
  -- order, and that one metal track because it belongs" as a tag.
  CREATE TABLE IF NOT EXISTS playlists (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  -- A track appears in a list once. That is what the primary key says, and it
  -- is deliberate: adding a track already there should be a no-op rather than
  -- a duplicate, which is what somebody adding an album twice actually meant.
  --
  -- Membership is not cleaned up when a list goes, because foreign keys are
  -- off on this connection and a declared cascade would be decoration. The
  -- deletes are written out instead, in one transaction.
  CREATE TABLE IF NOT EXISTS playlist_tracks (
    playlist_id INTEGER NOT NULL,
    track_id    TEXT    NOT NULL,
    position    INTEGER NOT NULL,
    added_at    INTEGER NOT NULL,
    PRIMARY KEY (playlist_id, track_id)
  );

  CREATE INDEX IF NOT EXISTS playlist_tracks_order
    ON playlist_tracks (playlist_id, position);

  -- One row per track and target language, so changing the language later adds
  -- a translation rather than replacing the one already made.
  --
  -- The lines column is a JSON array holding one entry for every line of the
  -- original,
  -- blanks included. Keeping the shape rather than the text is what lets a
  -- translation be laid against timed lyrics: line five of the song and line
  -- five of the translation are the same moment, and joining them into a single
  -- string would lose that the moment a translator merged two lines into one.
  CREATE TABLE IF NOT EXISTS lyric_translations (
    track_id      TEXT NOT NULL,
    target        TEXT NOT NULL,
    source        TEXT,
    lines         TEXT NOT NULL,
    translated_at INTEGER NOT NULL,
    PRIMARY KEY (track_id, target)
  );
`;

/**
 * The two rewrites that used to run on every open, now run once.
 *
 * Both are idempotent, so applying them to a database that has already had them
 * would cost time but change nothing — except for the backfill, which would put
 * back tags the user has since deleted by hand. That is what `baselineOf` is
 * guarding, and it is the only thing it needs to guard.
 */
const LEGACY_DATA = `
  -- Genres collected before tags existed become each track's first tag, so the
  -- work already done is not thrown away and nothing has to be looked up again.
  INSERT OR IGNORE INTO track_tags (track_id, tag, position, source)
    SELECT track_id, LOWER(genre), 0, COALESCE(source, 'musicbrainz')
    FROM track_metadata
    WHERE genre IS NOT NULL AND genre != '';

  -- expo-media-library identified assets by their full content uri; the native
  -- module uses the bare media store id the uri is built from. Normalize the
  -- older rows so history written before the switch still matches the library.
  UPDATE plays
    SET track_id = replace(track_id, 'content://media/external/audio/media/', '')
    WHERE track_id LIKE 'content://media/external/audio/media/%';
`;

/**
 * "Asked and could not reach" is not the same answer as "asked and there are
 * none", and storing the first as the second would cost every track played on
 * an aeroplane a month of lyrics.
 */
const LYRICS_UNREACHABLE = `
  ALTER TABLE track_lyrics ADD COLUMN unreachable_at INTEGER;
`;

/**
 * `filename` comes from the media store, which really does hand back null for
 * it, and a NOT NULL column turned that into a constraint violation thrown from
 * inside a playback event listener — where it took the rest of the handler,
 * including the state updates that keep the interface following the player,
 * down with it. SQLite cannot drop NOT NULL in place, hence the rebuild.
 */
const NULLABLE_PLAY_FILENAME = `
  CREATE TABLE plays_rebuilt (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    track_id       TEXT    NOT NULL,
    title          TEXT    NOT NULL,
    artist         TEXT,
    filename       TEXT,
    started_at     INTEGER NOT NULL,
    seconds_played REAL    NOT NULL,
    completed      INTEGER NOT NULL
  );

  INSERT INTO plays_rebuilt (id, track_id, title, artist, filename, started_at, seconds_played, completed)
    SELECT id, track_id, title, artist, filename, started_at, seconds_played, completed FROM plays;

  DROP TABLE plays;
  ALTER TABLE plays_rebuilt RENAME TO plays;

  CREATE INDEX IF NOT EXISTS plays_started_at ON plays (started_at);
  CREATE INDEX IF NOT EXISTS plays_track_id   ON plays (track_id);
`;

/**
 * Words a person put there by hand, and how far they sit from the music.
 *
 * `source` is what keeps a correction from being undone: a later lookup
 * overwrites what a lookup found, and leaves alone what somebody chose.
 *
 * `offset_ms` is stored beside the timings rather than folded into them, so it
 * stays adjustable and the original stays intact. Most of the time a set of
 * timings is not wrong, only early or late — the recording has a longer intro
 * than the one it was timed against — and a single number fixes the whole song.
 */
const LYRICS_SOURCE_AND_OFFSET = `
  ALTER TABLE track_lyrics ADD COLUMN source TEXT;
  ALTER TABLE track_lyrics ADD COLUMN offset_ms INTEGER NOT NULL DEFAULT 0;
`;

/**
 * Which track's cover stands for a list, when the default will not do.
 *
 * A track rather than a picture. Every cover the app can show already belongs
 * to a track — read out of the file or fetched for it — so naming the track
 * names the picture, and does it without a second place for images to live, a
 * second thing to clean up, and a file that outlives whatever it was chosen
 * for.
 *
 * Null means the first four covers in the list, arranged in a square. Which is
 * not stored at all: it is what the list looks like, and it follows the list
 * around as it is reordered.
 */
const PLAYLIST_COVER = `
  ALTER TABLE playlists ADD COLUMN cover_track_id TEXT;
`;

/**
 * Where a track sits on its record.
 *
 * Needed because the media store rarely knows. A file downloaded one at a time
 * carries no track number and reports its folder as its album, so an album
 * assembled that way has the right songs in the wrong order — which is most of
 * what an album is. The catalogue does know, and has been throwing the answer
 * away.
 *
 * Both nullable, and deliberately: a track whose position is unknown has to be
 * distinguishable from one that is genuinely first, or every unnumbered track
 * in the library opens its album.
 */
const ALBUM_POSITION = `
  ALTER TABLE track_metadata ADD COLUMN track_number INTEGER;
  ALTER TABLE track_metadata ADD COLUMN disc_number INTEGER;
`;

/**
 * A cover chosen from the phone rather than from the list's own tracks.
 *
 * Beside `cover_track_id` and not instead of it, because the two mean
 * different things: one names a track whose picture stands for the list and
 * follows that track, the other is a file the user picked out and which
 * nothing else can change. Whichever was set last is the one in force, so
 * setting either clears the other.
 */
const PLAYLIST_COVER_IMAGE = `
  ALTER TABLE playlists ADD COLUMN cover_uri TEXT;
`;

/**
 * A list that is a standing question about a tag rather than a set of tracks.
 *
 * Making a list out of a tag can mean two things and they are opposites. One
 * is "these tracks, as they are now, and from here they are mine to reorder
 * and prune" -- a copy, which is what this already did. The other is "whatever
 * carries this tag, always", which cannot be a copy: adding the tag to a track
 * next week has to put it in the list, and that only works if the list is read
 * from the tag every time it is opened.
 *
 * Null for every list that is not that, which is every list that exists today.
 * A list with a tag keeps no rows in `playlist_tracks` at all -- membership is
 * the query, so there is nothing to keep in step and no way for the two to
 * disagree. It still has a name and a cover of its own, because those are the
 * list's and not the tag's.
 */
const PLAYLIST_FROM_TAG = `
  ALTER TABLE playlists ADD COLUMN tag TEXT;
`;

/**
 * Lower-casing the letters SQLite will not.
 *
 * Its own `LOWER()` is ASCII and nothing more, so `Ö` and `İ` come through a
 * fold untouched — which on a Turkish library is most of the words that have
 * a case at all. The dotted capital maps to plain `i` rather than to `i` with
 * a combining dot, matching what the app does everywhere else; the rest are
 * their own lower-case selves.
 */
const FOLD = (column: string) =>
  ['İ,i', 'Ö,ö', 'Ü,ü', 'Ğ,ğ', 'Ş,ş', 'Ç,ç', 'Â,â', 'Î,î', 'Û,û'].reduce(
    (sql, pair) => {
      const [from, to] = pair.split(',');
      return `REPLACE(${sql}, '${from}', '${to}')`;
    },
    `LOWER(${column})`
  );

/**
 * One spelling per tag, for the tags already written down.
 *
 * From here on every write goes through the same fold, so the column cannot
 * gather two spellings of one tag again. What it already holds has to be
 * brought into line, or a library where somebody typed `Rock` once keeps two
 * of everything — two rows in the tag list, each with half the count, and a
 * list made from one of them missing the tracks filed under the other.
 *
 * `UPDATE OR IGNORE` because a track can be carrying both spellings: folding
 * the second onto the first would collide with the primary key, and the right
 * outcome is to keep one and drop the other rather than to fail. The delete
 * behind it clears whatever the ignore left standing. Positions are left with
 * gaps, which nothing minds — they are read in order, not by value.
 *
 * `track_metadata.genre` is the first tag written down a second time, so it
 * gets the same treatment or the listening statistics stay split.
 */
const ONE_SPELLING_PER_TAG = `
  UPDATE OR IGNORE track_tags SET tag = ${FOLD('tag')} WHERE tag <> ${FOLD('tag')};
  DELETE FROM track_tags WHERE tag <> ${FOLD('tag')};
  UPDATE track_metadata SET genre = ${FOLD('genre')}
    WHERE genre IS NOT NULL AND genre <> ${FOLD('genre')};
`;

/**
 * A picture of the artist, and the terms it may be shown under.
 *
 * Its own table rather than a column on anything: every other row here is about
 * a track, and this is about a name. An artist with forty tracks is one
 * photograph, one lookup and one file, and hanging it off the tracks would be
 * forty copies of that and no way to record the artists that have no picture.
 *
 * `artist` is the folded name, so `Kanako Itō` and `Kanako Ito` are one artist
 * and not two lookups; `name` keeps a spelling somebody actually wrote, which
 * the fold is not readable enough to stand in for.
 *
 * A null `photo_uri` is the useful half of the table: it says the chain was
 * followed and ended in nothing, which is the common case for a personal
 * library and the thing that must not be asked again at a request a second per
 * artist every time the recap opens. Nothing is written when the request simply
 * failed — "could not reach" is not "there is none", the same distinction
 * `unreachable_at` draws for lyrics above.
 *
 * `credit` and `licence` are stored beside the file and not derived from it,
 * because they are what makes showing it lawful: the file outlives the lookup,
 * and a copy on disk with no idea who took it is one that has to be thrown
 * away rather than shown.
 *
 * Unlike the tables in `BASE_SCHEMA`, this one has no history to converge from
 * — every install that will ever see it is already versioned — so it is
 * created once here rather than checked on every open.
 */
const ARTIST_PHOTOS = `
  CREATE TABLE IF NOT EXISTS artist_photos (
    artist     TEXT PRIMARY KEY NOT NULL,
    name       TEXT NOT NULL,
    photo_uri  TEXT,
    credit     TEXT,
    licence    TEXT,
    fetched_at INTEGER NOT NULL
  );
`;

/**
 * The listens that were cut short, which `plays` cannot tell you about.
 *
 * A play is only written down once thirty seconds of it have been heard, and
 * the whole point of a skip is that it was not. The commonest one there is —
 * four seconds in, press next — has therefore never appeared anywhere in this
 * database, and no query over `plays` could have found it.
 *
 * Its own table rather than a column on `plays`, because the two answer
 * different questions and genuinely overlap: ninety seconds of a four-minute
 * song is both a play that counted and a track that was walked out on. Folding
 * them together would mean choosing which of those to lose.
 *
 * `duration_sec` is here and not looked up, for the same reason the title is:
 * history has to outlive the file. Without it there is no way to tell four
 * seconds of a long song from four seconds of a six-second one, and only the
 * first of those is a judgement about the music.
 */
const SKIPS = `
  CREATE TABLE IF NOT EXISTS skips (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    track_id       TEXT    NOT NULL,
    title          TEXT    NOT NULL,
    artist         TEXT,
    started_at     INTEGER NOT NULL,
    seconds_played REAL    NOT NULL,
    duration_sec   REAL    NOT NULL
  );

  CREATE INDEX IF NOT EXISTS skips_track_id ON skips (track_id);
  CREATE INDEX IF NOT EXISTS skips_started_at ON skips (started_at);
`;

/**
 * Music worth going and finding, and the names it was worked out from.
 *
 * `artist_ids` is a cache with a purpose beyond speed. Resolving a name to a
 * catalogue id costs a request a second and a half, so a run over a dozen
 * artists spends most of its time on names it resolved last week. A null
 * `mbid` is the useful half: it says the catalogue was asked and had nothing,
 * which must not be asked again every time — the same distinction
 * `artist_photos` draws, and for the same reason.
 *
 * `discoveries` holds a whole run's findings rather than being read live,
 * because a run is twenty-odd requests and half a minute. The screen reads the
 * table and is instant; asking again is a thing the user does, not a thing
 * opening a screen does.
 *
 * `because` is the artist already listened to that led to the suggestion,
 * stored rather than recomputed: it is the only part of a recommendation that
 * explains itself, and it belongs to the run that produced it.
 */
const DISCOVERY = `
  CREATE TABLE IF NOT EXISTS artist_ids (
    artist     TEXT PRIMARY KEY NOT NULL,
    mbid       TEXT,
    fetched_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS discoveries (
    recording_mbid TEXT PRIMARY KEY NOT NULL,
    title          TEXT    NOT NULL,
    artist         TEXT    NOT NULL,
    artist_mbid    TEXT    NOT NULL,
    release_name   TEXT,
    cover_url      TEXT,
    because        TEXT    NOT NULL,
    rank           INTEGER NOT NULL,
    found_at       INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS discoveries_rank ON discoveries (rank);
`;

/**
 * What a catalogue has said about a credit that could be read two ways.
 *
 * `Simon & Garfunkel` and `Lena Raine & Minecraft` are the same shape, and
 * only one of them is two artists. Nothing in the text says which, so the
 * rules guess; and when a lookup finds the song filed under the whole credit,
 * or only under one name out of it, that is the answer and it is kept here for
 * the next time artists are counted.
 *
 * Keyed on the folded credit, like every other table that files things under
 * an artist's name. Not in a backup: it is something learned from a catalogue
 * and can be learned again.
 */
const CREDITS = `
  CREATE TABLE IF NOT EXISTS artist_credits (
    credit     TEXT PRIMARY KEY NOT NULL,
    one_artist INTEGER NOT NULL,
    fetched_at INTEGER NOT NULL
  );
`;

/**
 * Translations made when a song was taken to be in one language throughout.
 *
 * The language was read off the first lines and every line was put through
 * the model for it, so a song half in Japanese and half in English kept, for
 * one of its halves, words that were never sung. Nothing in a stored row says
 * which way it was made, and a translation costs nothing to make again with
 * the model already on the phone, so they are all let go and made afresh the
 * next time each is asked for.
 */
const TRANSLATIONS_BY_PART = `
  DELETE FROM lyric_translations;
`;

/**
 * What each file looked like when the library last saw it, and which two of
 * them have been taken for one song.
 *
 * Everything the app remembers is filed under the media store's number for a
 * file, and that number is only good for as long as the file stays put. Copy
 * it to another card, reformat the card, let the phone rebuild its media
 * database, and the same song has a new number: its history splits in two,
 * and its tags, its lyrics and its place in every list are left pointing at
 * nothing. `track_files` is what makes that recoverable. With a description of
 * the file each number used to mean, a number that stops turning up can be
 * recognised in one that has just appeared, and everything moved across.
 *
 * A row is not removed because a scan did not return its file. A card can be
 * out of the phone and a library folder narrowed for months, and a row costs
 * nothing to keep; it goes only when the app itself erases the file, or when
 * what was filed under it has been moved to the number the file has now.
 *
 * `size` is nullable because a build of the native module from before it was
 * read does not send one, and `duration_sec` is nought for a file the media
 * store could not read. `seen_at` is when the description was last written
 * down, not when the file was last seen: a scan only writes the rows that
 * have changed, and on most days that is none of them.
 *
 * `track_pairs` holds two files that might be one song, and what is to be done
 * about them. `alike` is two files that are the same to the byte count, both
 * still there: nothing to do yet, and worth remembering for the day one of
 * them goes. `asked` is waiting on the user. `apart` is their answer that the
 * two are different songs, kept so the question is not put again.
 *
 * Neither is in a backup. They describe this phone's files, and a scan
 * rebuilds the first; nothing here is filled in by the migration either, for
 * the same reason.
 */
const TRACK_IDENTITY = `
  CREATE TABLE IF NOT EXISTS track_files (
    track_id     TEXT PRIMARY KEY NOT NULL,
    filename     TEXT,
    folder       TEXT,
    title        TEXT,
    artist       TEXT,
    duration_sec REAL    NOT NULL,
    size         INTEGER,
    seen_at      INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS track_pairs (
    old_id   TEXT    NOT NULL,
    new_id   TEXT    NOT NULL,
    state    TEXT    NOT NULL,
    noted_at INTEGER NOT NULL,
    PRIMARY KEY (old_id, new_id)
  );
`;

/**
 * Which listens ListenBrainz has been sent, and which are waiting to be.
 *
 * A table beside `plays`, keyed by the listen's row number, rather than a
 * column on it. Every chart and every count the app draws is a query over
 * `plays`, and none of them should have to step over a column that is only
 * about a service most people will never connect; a column would also have
 * meant a row here for every listen there has ever been, where this holds
 * nothing at all until somebody connects.
 *
 * A listen with no row has never been offered. `queued` is one heard with
 * sending switched on; `past` is one the user asked to have sent after the
 * fact, which is what stopping takes back; `sent` was accepted; `skipped`
 * cannot be sent as it stands -- no artist to give, or refused outright -- and
 * is kept so that the queue does not jam behind it.
 *
 * Not in a backup, and emptied by a restore: a restore writes `plays` again
 * from the top and the row numbers here would point at other listens.
 */
const LISTENBRAINZ_LISTENS = `
  CREATE TABLE IF NOT EXISTS listenbrainz_listens (
    play_id INTEGER PRIMARY KEY NOT NULL,
    state   TEXT    NOT NULL,
    at      INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS listenbrainz_listens_state ON listenbrainz_listens (state);
`;

/**
 * When a cover was last searched for and not found.
 *
 * A track nobody could find at all has a row saying so, and is not asked about
 * again. A track that was found and has no cover had nothing of the kind: every
 * pass over the library searched for its cover afresh, three storefronts at
 * three and a half seconds each, and for a library with a hundred such tracks
 * that is a quarter of an hour spent on every run learning the same nothing.
 *
 * On the track's own row, so that it lives exactly as long as the lookup it
 * belongs to: forgetting the row to look a track up again forgets this too,
 * which is the one way of asking for the search to be made again.
 */
const COVER_SEARCHED = `
  ALTER TABLE track_metadata ADD COLUMN cover_searched_at INTEGER;
`;

/**
 * When a song was put away from Discover, or an artist blocked.
 *
 * The table said what had been done and never when. Nothing could grow old
 * in it: three songs by one artist sent away over three years counted, for
 * good, as three sent away this week, and the artist was left out for ever
 * by a rule meant to last six months. With a date each row can be weighed
 * for how long ago it was.
 *
 * Rows from before this have none. There is no honest date to give them —
 * the day of the upgrade would make every old exclusion a fresh one — so
 * they are left without, and are read as old: see `taste.ts`.
 */
const EXCLUSIONS_DATED = `
  ALTER TABLE discover_exclusions ADD COLUMN created_at INTEGER;
`;

/**
 * Whoever a record is by, a mark for a cover taken off by hand, and covers a
 * track was given by the rest of its record.
 *
 * The album artist is what tells two records of one name apart — Queen's
 * `Greatest Hits` from ABBA's — and what a lookup or an edit says of it is
 * kept on the row beside the album it goes with.
 *
 * `cover_removed_at` is set when somebody takes a cover off a track. It lives
 * on the row because taking a cover off is only ever done by saving an edit,
 * so there is always a row to hold it, and because the row is what a backup
 * carries: a cover somebody did not want must not come back from the rest of
 * the record, on this phone or on the next one. Discarding the edit discards
 * the mark with it, which is the edit being undone.
 *
 * `shared_covers` holds a cover a track was handed by its neighbours on the
 * record when the track has no row of its own to hold it — never looked up,
 * or looked up and not found. A row would have had to say the track had been
 * looked up, and the Tags screen would have counted it as found and the next
 * pass over the library would have passed it by. Kept apart, it says nothing
 * about the track but its cover. It is not carried by a backup: it can be
 * worked out again from the covers that are.
 *
 * The covers already given to tracks nobody could find are copied across.
 * They sat on rows whose status the library reads as "nothing known", so
 * they were never shown in the lists, and a pass that forgot the misses
 * would have taken them with it.
 */
const ALBUM_ARTIST_AND_SHARED_COVERS = `
  ALTER TABLE track_metadata ADD COLUMN album_artist TEXT;
  ALTER TABLE track_metadata ADD COLUMN cover_removed_at INTEGER;
  CREATE TABLE IF NOT EXISTS shared_covers (
    track_id    TEXT PRIMARY KEY NOT NULL,
    artwork_url TEXT NOT NULL,
    shared_at   INTEGER NOT NULL
  );
  INSERT OR IGNORE INTO shared_covers (track_id, artwork_url, shared_at)
    SELECT track_id, artwork_url, fetched_at FROM track_metadata
    WHERE status = 'not_found' AND artwork_url LIKE 'file://%';
`;

/**
 * A song's name in the two writings it can have: Latin letters, and its own
 * — a Japanese song as `Sono Chino Sadame` and as `その血の運命`. Found by a
 * lookup, beside the name it was found under; which of them the library
 * shows is a setting (`ui:scriptNames`). Empty for every row there is: they
 * fill in as tracks are looked up.
 */
const NAMES_IN_TWO_WRITINGS = `
  ALTER TABLE track_metadata ADD COLUMN latin_title TEXT;
  ALTER TABLE track_metadata ADD COLUMN latin_artist TEXT;
  ALTER TABLE track_metadata ADD COLUMN native_title TEXT;
  ALTER TABLE track_metadata ADD COLUMN native_artist TEXT;
`;

/**
 * What a list is beyond its name: nothing for the ordinary kind, and
 * `favorites` for the one the heart fills, which there is always one of and
 * which cannot be deleted (`playlists/favorites.ts`). Made by the app on its
 * first start after this, in the language it speaks, rather than here.
 */
const LIST_KIND = `
  ALTER TABLE playlists ADD COLUMN kind TEXT;
`;

/**
 * Skips that were really a song on repeat. The player never told the app of a
 * track starting over by itself, so an hour of one song looping was one
 * listen, and pressing next at the end filed all of it as a skip; the song
 * played most came to head the list of songs skipped most. A skip that lasted
 * longer than the track is one of those: nobody walks out on a song after
 * hearing more than the whole of it.
 */
const LOOPS_NOT_SKIPS = `
  DELETE FROM skips WHERE duration_sec > 0 AND seconds_played >= duration_sec;
`;

/**
 * When a list was last used: something put in it, or it played. The Lists
 * tab is in this order, the lists in use at the top; a list never used since
 * this came in stands where its last change puts it.
 */
const LIST_USED = `
  ALTER TABLE playlists ADD COLUMN used_at INTEGER;
`;

/**
 * Lists pinned to the head of the Lists tab, when each was pinned, or null:
 * see `playlists.ts`. Favorites starts pinned, first of all.
 */
const LIST_PINNED = `
  ALTER TABLE playlists ADD COLUMN pinned_at INTEGER;
  UPDATE playlists SET pinned_at = 0 WHERE kind = 'favorites';
`;

/**
 * Where a list came from, `import` for a playlist file or another service's,
 * `youtube` for a playlist downloaded, null for one made here; and its place
 * in an order of somebody's own on the Lists tab, null until one is made.
 * A migration of its own, after the pinning: a phone that had that one
 * already would never have been given these.
 */
const LIST_ORIGIN_AND_PLACE = `
  ALTER TABLE playlists ADD COLUMN origin TEXT;
  ALTER TABLE playlists ADD COLUMN position INTEGER;
`;

/**
 * Podcasts somebody follows, and the episodes their feeds have been seen to
 * hold: see `lib/podcasts`. What became of an episode — fetched, under way —
 * is the download queue's to say, by the episode's job; these say what there
 * is, and which were there already when last looked.
 */
const PODCASTS = `
  CREATE TABLE IF NOT EXISTS podcasts (
    feed_url      TEXT PRIMARY KEY NOT NULL,
    title         TEXT NOT NULL,
    author        TEXT,
    image         TEXT,
    summary       TEXT,
    subscribed_at INTEGER NOT NULL,
    checked_at    INTEGER,
    auto_download INTEGER NOT NULL DEFAULT 1,
    keep          INTEGER NOT NULL DEFAULT 3
  );
  CREATE TABLE IF NOT EXISTS podcast_episodes (
    feed_url     TEXT NOT NULL,
    guid         TEXT NOT NULL,
    title        TEXT NOT NULL,
    url          TEXT NOT NULL,
    published_at INTEGER,
    duration_sec REAL,
    image        TEXT,
    summary      TEXT,
    seen_at      INTEGER NOT NULL,
    PRIMARY KEY (feed_url, guid)
  );
`;

/**
 * Whether a followed show fetches the episode after the one being listened
 * to, for somebody working through it from older ones; and the places marked
 * in tapes, each with what was noted of it.
 */
const FETCH_NEXT_AND_MARKS = `
  ALTER TABLE podcasts ADD COLUMN fetch_next INTEGER NOT NULL DEFAULT 0;
  CREATE TABLE IF NOT EXISTS tape_marks (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    track_id     TEXT NOT NULL,
    position_sec REAL NOT NULL,
    note         TEXT,
    created_at   INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS tape_marks_track ON tape_marks (track_id);
`;

/** How many episodes after the one being listened to a show that fetches the next ones fetches. */
const NEXT_COUNT = `
  ALTER TABLE podcasts ADD COLUMN next_count INTEGER NOT NULL DEFAULT 3;
`;

/**
 * The folder of the Tapes folder a followed show's episodes are put in, named
 * as it was when it was followed: a show that renames itself afterwards keeps
 * its episodes together where they already are.
 */
const PODCAST_FOLDER = `
  ALTER TABLE podcasts ADD COLUMN folder TEXT;
  UPDATE podcasts SET folder = title WHERE folder IS NULL;
`;

/**
 * Where a podcast's episode has its chapters and a transcript of what is said
 * in it, as its feed gives them, for the episode fetched later from what was
 * kept of the feed rather than from the feed read afresh.
 */
const EPISODE_EXTRAS = `
  ALTER TABLE podcast_episodes ADD COLUMN chapters_url TEXT;
  ALTER TABLE podcast_episodes ADD COLUMN transcript_url TEXT;
  ALTER TABLE podcast_episodes ADD COLUMN transcript_type TEXT;
`;

/**
 * The rules of a smart list (`lists/smart.ts`), as JSON, on a list whose kind
 * is `smart`; null on every other. Its songs are worked out from these each
 * time it is opened, and nothing is written to `playlist_tracks` for it.
 */
const SMART_LISTS = `
  ALTER TABLE playlists ADD COLUMN rules TEXT;
`;

/**
 * Where a listen was heard, for one brought in from another app's history:
 * `lastfm`, `spotify`, `applemusic` or `listenbrainz`. Null is a listen heard in Jukebox,
 * which is every listen there was before this.
 *
 * On the listen itself rather than in a table beside it, unlike what
 * ListenBrainz has been sent, because it is a fact about the listen that has
 * to last as long as the listen does: through a backup and back, and through
 * signing out of ListenBrainz and in again, which empties that table. A
 * listen heard somewhere else is never offered to ListenBrainz, and the one
 * thing that says so has to outlive both.
 */
const PLAYS_FROM_ELSEWHERE = `
  ALTER TABLE plays ADD COLUMN source TEXT;
`;

/**
 * What has been set aside: kept out of the Tracks view and out of shuffling
 * everything, and nothing else (`library/setAside.ts`). A song by its id, a
 * record by its key, an artist by theirs, a folder by its path, a tag by its
 * name, one row each.
 *
 * A table rather than a setting, for the songs in it: a song's id is moved
 * with it when its file is moved, and on to the song a backup is restored
 * onto, as its tags are, which a list kept in a setting would not be.
 */
const SET_ASIDE = `
  CREATE TABLE IF NOT EXISTS set_aside (
    kind TEXT NOT NULL,
    key TEXT NOT NULL,
    added_at INTEGER NOT NULL,
    PRIMARY KEY (kind, key)
  );
`;

/**
 * Skips that were only a queue being set. The player says a song has come on
 * when a queue is set, as when one follows another, and that the one before
 * was not finished; each queue begun wrote its first song down as skipped
 * after nought seconds (see `isLanding`). Nobody skips a song in less than a
 * second of it but somebody flicking through, which says nothing about the
 * song either.
 */
const LANDINGS_NOT_SKIPS = `
  DELETE FROM skips WHERE seconds_played < 1;
`;

/**
 * Which lists a track is in, found without reading every list: what taking a
 * track out of every list, following it to a new file and telling two copies
 * of a song apart all ask, for every track they touch.
 */
const LIST_MEMBERS_BY_TRACK = `
  CREATE INDEX IF NOT EXISTS playlist_tracks_track ON playlist_tracks (track_id);
`;

/**
 * How long each tape was listened to, and when (2 Dec, Kayra: the tapes on
 * cards of their own at the end of the recap). Apart from the plays, which a
 * tape is kept out of so that it is not the most played song, Discover's lesson
 * or a listen sent to ListenBrainz; here only to be counted.
 */
const TAPE_LISTENS = `
  CREATE TABLE IF NOT EXISTS tape_listens (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    track_id       TEXT    NOT NULL,
    started_at     INTEGER NOT NULL,
    seconds_played REAL    NOT NULL
  );
  CREATE INDEX IF NOT EXISTS tape_listens_started_at ON tape_listens (started_at);
`;

/**
 * The YouTube video a song heard on YouTube Music was, for a song brought in
 * with another app's history that is not on the phone (`absent:` ids): what
 * fetching it later downloads, the very video rather than a search for its
 * name (2 Dec, Kayra: the songs listened to and not here, found and fetched).
 */
const HISTORY_VIDEOS = `
  CREATE TABLE IF NOT EXISTS history_videos (
    track_id TEXT PRIMARY KEY,
    video_id TEXT NOT NULL
  );
`;

/**
 * The sync with Jukebox on a computer (docs/sync-protocol.md §5.3): the change
 * log both devices keep, what each has seen of the other's, and which song
 * here a shared song id stands for. The text is the protocol's, word for
 * word: the desktop makes the same tables from it and its test holds them to
 * this.
 */
export const SYNC_TABLES = `
  CREATE TABLE IF NOT EXISTS sync_log (
    device  TEXT    NOT NULL,
    seq     INTEGER NOT NULL,
    ms      INTEGER NOT NULL,
    counter INTEGER NOT NULL,
    kind    TEXT    NOT NULL,
    key     TEXT    NOT NULL,
    value   TEXT,
    applied INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (device, seq)
  );
  CREATE INDEX IF NOT EXISTS sync_log_kind_key ON sync_log (kind, key);
  CREATE TABLE IF NOT EXISTS sync_seen (
    device TEXT PRIMARY KEY NOT NULL,
    seq    INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sync_songs (
    sid      TEXT PRIMARY KEY NOT NULL,
    track_id TEXT,
    size     INTEGER,
    dur_s    INTEGER,
    tail     TEXT
  );
  CREATE INDEX IF NOT EXISTS sync_songs_track ON sync_songs (track_id);
`;

/**
 * The sync's shared ids against this phone's own rows (docs/sync-protocol.md
 * §5.3): a list's, a tape mark's, and which computers the first meeting has
 * been seeded for. Apart from the first sync tables, which were already on
 * phones when it was added; the two together are the protocol's text.
 */
export const SYNC_IDS = `
  CREATE TABLE IF NOT EXISTS sync_ids (kind TEXT NOT NULL, gid TEXT NOT NULL, local TEXT NOT NULL, PRIMARY KEY (kind, gid));
  CREATE INDEX IF NOT EXISTS sync_ids_local ON sync_ids (kind, local);
`;

/**
 * What arrived from the computer and waits to be made real, found without
 * reading the whole log at every sync: this phone's own, not the protocol's.
 */
const SYNC_WAITING = `
  CREATE INDEX IF NOT EXISTS sync_log_waiting ON sync_log (applied, kind);
`;

/** The part of a song that is played (28 Dec, Kayra): the protocol's own text, §5.4, in milliseconds of the file. */
const SONG_TRIMS = `
  CREATE TABLE IF NOT EXISTS song_trims (
    track_id TEXT PRIMARY KEY NOT NULL,
    from_ms  INTEGER NOT NULL,
    to_ms    INTEGER
  );
  -- One the other device sent before this table was here may have been put by as seen to.
  UPDATE sync_log SET applied = 0 WHERE kind = 'song.trim';
`;

export const MIGRATIONS: string[] = [
  LEGACY_DATA,
  LYRICS_UNREACHABLE,
  NULLABLE_PLAY_FILENAME,
  LYRICS_SOURCE_AND_OFFSET,
  PLAYLIST_COVER,
  ALBUM_POSITION,
  PLAYLIST_COVER_IMAGE,
  PLAYLIST_FROM_TAG,
  ONE_SPELLING_PER_TAG,
  ARTIST_PHOTOS,
  SKIPS,
  DISCOVERY,
  CREDITS,
  `CREATE TABLE IF NOT EXISTS discover_state (
    id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS discover_exclusions (
    id TEXT PRIMARY KEY NOT NULL, song_key TEXT NOT NULL, title TEXT NOT NULL,
    artist TEXT NOT NULL, reason TEXT NOT NULL, until_at INTEGER
  );`,
  TRANSLATIONS_BY_PART,
  TRACK_IDENTITY,
  LISTENBRAINZ_LISTENS,
  COVER_SEARCHED,
  EXCLUSIONS_DATED,
  ALBUM_ARTIST_AND_SHARED_COVERS,
  NAMES_IN_TWO_WRITINGS,
  LIST_KIND,
  LOOPS_NOT_SKIPS,
  LIST_USED,
  PODCASTS,
  FETCH_NEXT_AND_MARKS,
  NEXT_COUNT,
  PODCAST_FOLDER,
  EPISODE_EXTRAS,
  SMART_LISTS,
  PLAYS_FROM_ELSEWHERE,
  SET_ASIDE,
  LANDINGS_NOT_SKIPS,
  LIST_MEMBERS_BY_TRACK,
  LIST_PINNED,
  LIST_ORIGIN_AND_PLACE,
  TAPE_LISTENS,
  HISTORY_VIDEOS,
  SYNC_TABLES,
  SYNC_IDS,
  SYNC_WAITING,
  SONG_TRIMS,
];

/**
 * Which migration to start from.
 *
 * `user_version` is 0 both for a database that has never been opened and for
 * one written before any of this existed, and only the second must be kept away
 * from the genre backfill. `track_tags` tells them apart: the table and the
 * backfill arrived in the same release, and the backfill ran on every open from
 * then until now, so a database that has the table has certainly had the
 * backfill — and one that does not cannot have had it, whether it is empty or a
 * three-releases-old install that never saw tags at all.
 *
 * This has to be asked before `BASE_SCHEMA` runs, since that creates the table.
 */
function baselineOf(database: MigrationTarget): number {
  const row = database.getFirstSync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;
  if (version > 0) return version;

  const existing = database.getFirstSync<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'track_tags'`
  );
  return existing ? 1 : 0;
}

/**
 * A statement in the middle of a `BEGIN; ...; COMMIT;` failing leaves the
 * transaction open: SQLite stops at the offending statement and never reaches
 * the `COMMIT`. Left that way the connection is unusable — the next `BEGIN`
 * fails with "cannot start a transaction within a transaction", and anything
 * that does get through reads uncommitted half-migrated tables.
 */
function applyAtomically(database: MigrationTarget, sql: string): void {
  try {
    database.execSync(`BEGIN; ${sql} COMMIT;`);
  } catch (error) {
    try {
      database.execSync('ROLLBACK');
    } catch {
      // Nothing to roll back, which happens when it was `BEGIN` itself that
      // failed. Reporting that instead of the real failure would only hide it.
    }
    throw error;
  }
}

/** A mark of [text], as a whole number SQLite keeps as a database's application id: FNV-1a, never nought. */
export function schemaMark(text: string): number {
  let hash = 0x811c9dc5;
  for (let at = 0; at < text.length; at += 1) {
    hash ^= text.charCodeAt(at);
    hash = Math.imul(hash, 0x01000193);
  }
  // Signed, as SQLite holds it, and never the nought every database starts with.
  return hash | 0 || 1;
}

/** Bring `database` up to date. Returns the version it now holds. */
export function migrate(database: MigrationTarget): number {
  const target = MIGRATIONS.length;
  const baseline = baselineOf(database);

  /*
    The tables as they are written above, put in place where the database has
    not had them as they are written now: told by a mark of the text, kept in
    the database's application id. Nothing to do on nearly every open, and the
    two dozen statements were run all the same, on the thread that draws the
    first frame. A table added above, or changed, is a new mark, and runs them.
  */
  const mark = schemaMark(BASE_SCHEMA);
  const had = database.getFirstSync<{ application_id: number }>('PRAGMA application_id')?.application_id ?? 0;
  if (baseline < target || had !== mark) {
    applyAtomically(database, `${BASE_SCHEMA} PRAGMA application_id = ${mark};`);
  }

  for (let version = baseline; version < target; version += 1) {
    // The version bump rides inside the same transaction as the work it
    // describes, so a migration that fails part way is rolled back whole and
    // not recorded as done.
    applyAtomically(database, `${MIGRATIONS[version]!} PRAGMA user_version = ${version + 1};`);
  }
  return target;
}
