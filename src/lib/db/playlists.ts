import { listsChanged } from '../playlists/listEvents.ts';
import { moveOnto } from '../playlists/members.ts';
import { db } from './index.ts';

export type Playlist = {
  id: number;
  name: string;
  createdAt: number;
  updatedAt: number;
  /**
   * How many members are written down, which is not always how many can be
   * played: a member whose file is outside the library today is still counted
   * here. A screen that has the library in hand counts against it instead.
   */
  trackCount: number;
  /** Whose cover stands for the list, or null for the first four in a square. */
  coverTrackId: string | null;
  /** A picture chosen from the phone, which outranks both of those. */
  coverUri: string | null;
  /**
   * The tag this list is a standing question about, or null if it is a list of
   * chosen tracks.
   *
   * The one field that changes what the list *is*. With a tag there is nothing
   * in `playlist_tracks` at all: membership is read from the tag every time,
   * so a track tagged next week is in the list next week and there is no copy
   * to fall out of step. Without one it is the ordinary kind — an order
   * somebody chose, which is the thing a tag can never express.
   */
  tag: string | null;
  /**
   * `favorites` for the list the heart fills, of which there is one and which
   * cannot be deleted; `smart` for a list of rules (see [rules]); null for any
   * other.
   */
  kind: string | null;
  /**
   * A smart list's rules, as `lists/smart.ts` writes them, and null for every
   * other list. Like a tag, they are a standing question: nothing is kept in
   * `playlist_tracks` for a smart list, and its songs are worked out from the
   * library and the history each time it is shown, so its stored count is
   * nought and the screens count it themselves.
   */
  rules: string | null;
  /**
   * When it was pinned to the head of the Lists tab, or null where it is not:
   * the pinned stand there in the order they were pinned. Favorites is pinned
   * from the start, at nought, so that it comes first until somebody unpins it.
   */
  pinnedAt: number | null;
  /** Where it came from: `import` for a playlist file or another service's, `youtube` for a playlist downloaded, null for one made here. */
  origin: string | null;
  /** Its place in an order of somebody's own on the Lists tab, or null before one was made. */
  position: number | null;
};

/**
 * What is read of a list, the same for one as for all of them. Its members are
 * counted from whichever side holds them. The tagged count can read a little
 * high on a library that has lost files, since a tag outlives the track it was
 * put on; the list itself is resolved against the library when it is opened,
 * which is where the number has to be right.
 */
const LIST_COLUMNS = `p.id,
            p.name,
            p.created_at    AS createdAt,
            p.updated_at    AS updatedAt,
            p.cover_track_id AS coverTrackId,
            p.cover_uri      AS coverUri,
            p.tag            AS tag,
            p.kind           AS kind,
            p.rules          AS rules,
            p.pinned_at      AS pinnedAt,
            p.origin         AS origin,
            p.position       AS position,
            CASE WHEN p.kind = 'smart' THEN 0
              WHEN p.tag IS NULL
              THEN (SELECT COUNT(*) FROM playlist_tracks t WHERE t.playlist_id = p.id)
              ELSE (SELECT COUNT(DISTINCT t.track_id) FROM track_tags t WHERE t.tag = p.tag)
            END AS trackCount`;

/**
 * The lists, most recently touched first.
 *
 * Counted in the query rather than by loading the members, because the screen
 * that shows these only needs the number — and reading every list's tracks to
 * say "12" would make opening the tab cost the whole library.
 */
export function playlists(): Playlist[] {
  return db().getAllSync<Playlist>(
    `SELECT ${LIST_COLUMNS}
     FROM playlists p
     ORDER BY COALESCE(p.used_at, p.updated_at) DESC, p.id DESC`
  );
}

export function playlist(id: number): Playlist | null {
  return db().getFirstSync<Playlist>(
    `SELECT ${LIST_COLUMNS}
     FROM playlists p WHERE p.id = ?`,
    id
  );
}

/**
 * @param tag Makes the list a standing question about that tag rather than a
 *   set of chosen tracks. Nothing is ever written to `playlist_tracks` for it.
 */
export function createPlaylist(name: string, at: number, tag?: string): number {
  const result = db().runSync(
    `INSERT INTO playlists (name, created_at, updated_at, tag) VALUES (?, ?, ?, ?)`,
    name.trim(),
    Math.round(at),
    Math.round(at),
    tag ?? null
  );
  return result.lastInsertRowId;
}

/** A smart list of [rules] (as `lists/smart.ts` writes them), under [name]. */
export function createSmartList(name: string, rules: string, at: number): number {
  const result = db().runSync(
    `INSERT INTO playlists (name, created_at, updated_at, kind, rules) VALUES (?, ?, ?, 'smart', ?)`,
    name.trim(),
    Math.round(at),
    Math.round(at),
    rules
  );
  listsChanged();
  return result.lastInsertRowId;
}

/** Gives smart list [id] new rules. A list of any other kind is left as it is. */
export function setSmartRules(id: number, rules: string, at: number): void {
  db().runSync(
    `UPDATE playlists SET rules = ?, updated_at = ? WHERE id = ? AND kind = 'smart'`,
    rules,
    Math.round(at),
    id
  );
  listsChanged();
}

export function renamePlaylist(id: number, name: string, at: number): void {
  db().runSync(
    `UPDATE playlists SET name = ?, updated_at = ? WHERE id = ?`,
    name.trim(),
    Math.round(at),
    id
  );
}

/**
 * Pins the list's cover to one track, or lets it go back to the default.
 *
 * Not counted as touching the list: `updated_at` orders the lists on screen by
 * when they were last worked on, and choosing a picture is not work on the
 * list's contents.
 */
export function setPlaylistCover(id: number, trackId: string | null): void {
  // Clears the picked image as it goes. The two are alternatives, and a list
  // holding both would show whichever the drawing code happened to prefer.
  db().runSync(
    `UPDATE playlists SET cover_track_id = ?, cover_uri = NULL WHERE id = ?`,
    trackId,
    id
  );
}

/** A picture chosen from the phone, or null to go back to the tracks' own. */
export function setPlaylistImage(id: number, uri: string | null): void {
  db().runSync(
    `UPDATE playlists SET cover_uri = ?, cover_track_id = NULL WHERE id = ?`,
    uri,
    id
  );
}

/** The list and everything in it, in one change or none. */
export function deletePlaylist(id: number): void {
  const database = db();
  // Favorites are not deleted, whoever asks: the heart has to have somewhere to put a song.
  if (database.getFirstSync<{ kind: string | null }>(`SELECT kind FROM playlists WHERE id = ?`, id)?.kind === 'favorites') return;
  database.withTransactionSync(() => {
    database.runSync(`DELETE FROM playlist_tracks WHERE playlist_id = ?`, id);
    database.runSync(`DELETE FROM playlists WHERE id = ?`, id);
    // Set aside, it is set aside no more: there is nothing left of it to keep out.
    database.runSync(`DELETE FROM set_aside WHERE kind = 'list' AND key = ?`, String(id));
  });
  listsChanged();
}

/** The id of Favorites, or null before it has been made. */
export function favoritesId(): number | null {
  return db().getFirstSync<{ id: number }>(`SELECT id FROM playlists WHERE kind = 'favorites' ORDER BY id LIMIT 1`)?.id ?? null;
}

/** Favorites, made under [name] where there is none yet; its id either way. */
export function ensureFavorites(name: string, at: number): number {
  const had = favoritesId();
  if (had != null) return had;
  const result = db().runSync(
    `INSERT INTO playlists (name, created_at, updated_at, kind, pinned_at) VALUES (?, ?, ?, 'favorites', 0)`,
    name.trim(),
    Math.round(at),
    Math.round(at)
  );
  listsChanged();
  return result.lastInsertRowId;
}

/** Pins the list [id] to the head of the Lists tab, after those pinned before it, or takes it off there. */
export function setPinned(id: number, pinned: boolean, at: number): void {
  db().runSync(`UPDATE playlists SET pinned_at = ? WHERE id = ?`, pinned ? Math.round(at) : null, id);
  listsChanged();
}

/** Says where the list [id] came from: see [Playlist.origin]. */
export function setListOrigin(id: number, origin: 'import' | 'youtube'): void {
  db().runSync(`UPDATE playlists SET origin = ? WHERE id = ?`, origin, id);
}

/** Writes an order of somebody's own: [ids] in the order they are to stand, each given its place. */
export function setListPositions(ids: readonly number[]): void {
  const database = db();
  database.withTransactionSync(() => {
    ids.forEach((id, at) => database.runSync(`UPDATE playlists SET position = ? WHERE id = ?`, at, id));
  });
  listsChanged();
}

/**
 * A copy of the list [id] under [name]: a smart list's rules, a followed
 * tag, or the songs of a list of chosen ones, in their order. Favorites'
 * copy is a list like any other. Answers the new list's id, or null where
 * there was no list.
 */
export function copyPlaylist(id: number, name: string, at: number): number | null {
  const from = playlist(id);
  if (!from) return null;
  if (from.kind === 'smart') return createSmartList(name, from.rules ?? '', at);
  if (from.tag) {
    const copy = createPlaylist(name, at, from.tag);
    listsChanged();
    return copy;
  }
  const copy = createPlaylist(name, at);
  addToPlaylist(copy, playlistTrackIds(id), at);
  return copy;
}

/** A new list of [trackIds], each once, in the order given: lists put together. Answers its id. */
export function playlistOf(name: string, trackIds: readonly string[], at: number): number {
  const id = createPlaylist(name, at);
  addToPlaylist(id, [...new Set(trackIds)], at);
  return id;
}

/** Whether [trackId] is in the list [id]. */
export function inPlaylist(id: number, trackId: string): boolean {
  return (
    db().getFirstSync<{ one: number }>(
      `SELECT 1 AS one FROM playlist_tracks WHERE playlist_id = ? AND track_id = ?`,
      id,
      trackId
    ) != null
  );
}

/** Track ids in the order the list holds them. */
export function playlistTrackIds(id: number): string[] {
  return db()
    .getAllSync<{ track_id: string }>(
      `SELECT track_id FROM playlist_tracks WHERE playlist_id = ? ORDER BY position`,
      id
    )
    .map((row) => row.track_id);
}

/**
 * Notes that list [id] was just played, which brings it to the top of the
 * Lists tab as putting something in it does. Nothing about the list itself
 * changes, so its `updated_at` is left alone.
 */
export function markListPlayed(id: number, at: number): void {
  db().runSync(`UPDATE playlists SET used_at = ? WHERE id = ?`, Math.round(at), id);
}

/**
 * Appends tracks, skipping any the list already holds.
 *
 * Answers how many were actually new, which is what the confirmation needs to
 * say: adding an album you half-added last week should report the half it
 * added, not the whole of it.
 */
export function addToPlaylist(id: number, trackIds: string[], at: number): number {
  if (trackIds.length === 0) return 0;
  const database = db();
  let added = 0;

  // Favorites newest first, as a heart is pressed; every other list in the order things were put in it.
  const favorites =
    database.getFirstSync<{ kind: string | null }>(`SELECT kind FROM playlists WHERE id = ?`, id)?.kind === 'favorites';

  database.withTransactionSync(() => {
    const row = database.getFirstSync<{ next: number | null }>(
      favorites
        ? `SELECT MIN(position) - 1 AS next FROM playlist_tracks WHERE playlist_id = ?`
        : `SELECT MAX(position) + 1 AS next FROM playlist_tracks WHERE playlist_id = ?`,
      id
    );
    let position = row?.next ?? 0;

    // Taken from the end where each goes above the last, so that several added at once keep their order at the top.
    for (const trackId of favorites ? [...trackIds].reverse() : trackIds) {
      const result = database.runSync(
        // Already there is not a failure and not a duplicate. The position of
        // the copy already in the list is where the track belongs, since that
        // is where it was put.
        `INSERT OR IGNORE INTO playlist_tracks (playlist_id, track_id, position, added_at)
         VALUES (?, ?, ?, ?)`,
        id,
        trackId,
        position,
        Math.round(at)
      );
      if (result.changes > 0) {
        added += 1;
        position += favorites ? -1 : 1;
      }
    }

    if (added > 0) {
      // Back to nought upwards, which is how positions are kept everywhere else.
      if (favorites) renumber(id);
      database.runSync(`UPDATE playlists SET updated_at = ?, used_at = ? WHERE id = ?`, Math.round(at), Math.round(at), id);
    }
  });

  if (added > 0) listsChanged();
  return added;
}

/**
 * Puts [trackIds] in place of everything the list held, in that order, for
 * a playlist file brought in over a list of the same name.
 *
 * The list stays the same list -- its id, its name, a picture chosen for it
 * -- and only what is in it changes. A list that followed a tag stops
 * following it: what the file holds is an order somebody chose, which is the
 * one thing a tag list cannot be; a smart list stops being one, and its
 * rules go, for the same reason. A cover chosen from a track the list no
 * longer holds is let go, as taking that track off by hand would.
 *
 * Each track once, as everywhere else: the caller has already taken out the
 * repeats, and a repeat that got this far is ignored rather than refused.
 */
export function setPlaylistTracks(id: number, trackIds: string[], at: number): void {
  const database = db();
  database.withTransactionSync(() => {
    database.runSync(`DELETE FROM playlist_tracks WHERE playlist_id = ?`, id);
    trackIds.forEach((trackId, position) => {
      database.runSync(
        `INSERT OR IGNORE INTO playlist_tracks (playlist_id, track_id, position, added_at)
         VALUES (?, ?, ?, ?)`,
        id,
        trackId,
        position,
        Math.round(at)
      );
    });
    renumber(id);
    database.runSync(
      `UPDATE playlists
       SET tag = NULL,
           kind = CASE WHEN kind = 'smart' THEN NULL ELSE kind END,
           rules = NULL,
           updated_at = ?,
           cover_track_id = CASE
             WHEN cover_track_id IN (SELECT track_id FROM playlist_tracks WHERE playlist_id = ?)
             THEN cover_track_id ELSE NULL END
       WHERE id = ?`,
      Math.round(at),
      id,
      id
    );
  });
  listsChanged();
}

/** Where a track was in a list and since when, to be put back by {@link putBackInPlaylist}. */
export type ListPlace = { position: number; addedAt: number };

export function removeFromPlaylist(id: number, trackId: string, at: number): ListPlace | null {
  const database = db();
  let place: ListPlace | null = null;
  database.withTransactionSync(() => {
    const row = database.getFirstSync<{ position: number; added_at: number }>(
      `SELECT position, added_at FROM playlist_tracks WHERE playlist_id = ? AND track_id = ?`,
      id,
      trackId
    );
    if (row) place = { position: row.position, addedAt: row.added_at };
    database.runSync(
      `DELETE FROM playlist_tracks WHERE playlist_id = ? AND track_id = ?`,
      id,
      trackId
    );
    // The gap left behind is closed straight away rather than tolerated,
    // because a reorder writes positions back as 0..n-1 and a stale gap would
    // make the two disagree about what "position 4" means.
    renumber(id);
    database.runSync(`UPDATE playlists SET updated_at = ? WHERE id = ?`, Math.round(at), id);
  });
  listsChanged();
  return place;
}

/**
 * Takes back a {@link removeFromPlaylist}: the one track, where it was and
 * with the date it was first put in.
 *
 * Only that track. Whatever else has happened to the list since -- songs
 * added, others taken off, the order changed -- stays as it is. Nothing at
 * all if the list has gone in the meantime, or holds the track again.
 */
export function putBackInPlaylist(id: number, trackId: string, place: ListPlace, at: number): void {
  const database = db();
  let done = false;
  database.withTransactionSync(() => {
    if (!database.getFirstSync(`SELECT 1 FROM playlists WHERE id = ?`, id)) return;
    if (inPlaylist(id, trackId)) return;
    database.runSync(
      `UPDATE playlist_tracks SET position = position + 1 WHERE playlist_id = ? AND position >= ?`,
      id,
      place.position
    );
    database.runSync(
      `INSERT INTO playlist_tracks (playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)`,
      id,
      trackId,
      place.position,
      place.addedAt
    );
    renumber(id);
    database.runSync(`UPDATE playlists SET updated_at = ? WHERE id = ?`, Math.round(at), id);
    done = true;
  });
  if (done) listsChanged();
}

/**
 * Moves one track onto the row another holds, shifting whatever is in between.
 *
 * By id rather than by row: the screen shows only the members that are in the
 * library, so its row numbers are not positions in the list.
 *
 * The whole list is rewritten rather than the affected range patched. A range
 * update is two statements that have to agree about direction and inclusivity,
 * gets the edges wrong in one of the four cases, and saves nothing worth
 * having on lists of the size a person actually makes.
 */
export function reorderPlaylist(id: number, movedId: string, targetId: string, at: number): void {
  const database = db();
  database.withTransactionSync(() => {
    const order = moveOnto(playlistTrackIds(id), movedId, targetId);
    if (!order) return;

    write(id, order);
    database.runSync(`UPDATE playlists SET updated_at = ? WHERE id = ?`, Math.round(at), id);
  });
  listsChanged();
}

/**
 * Every list's members at once, in order.
 *
 * One query for the whole screen rather than one per list. The alternative is
 * a round trip per row, which on a screen that exists to show a dozen rows is
 * a dozen round trips before anything is drawn.
 *
 * All of them rather than the first few, because which are the first few on
 * show depends on what the library holds today, and so does the count.
 */
export function playlistMembers(): Map<number, string[]> {
  const rows = db().getAllSync<{ playlist_id: number; track_id: string }>(
    `SELECT playlist_id, track_id FROM playlist_tracks ORDER BY playlist_id, position`
  );

  const byList = new Map<number, string[]>();
  for (const row of rows) {
    const held = byList.get(row.playlist_id);
    if (held) held.push(row.track_id);
    else byList.set(row.playlist_id, [row.track_id]);
  }
  return byList;
}

/**
 * Takes tracks out of every list, for files that have been erased.
 *
 * The one way a track leaves a list without being taken off it by hand. A
 * track merely missing from the library is not this: the folder can be
 * widened again and a card put back, and a list that had dropped its members
 * in the meantime would have nothing to show for it. Only the user erasing the
 * file says it is not coming back.
 *
 * Runs inside the caller's transaction, alongside everything else forgotten
 * about the same tracks.
 */
export function dropFromEveryList(trackIds: string[]): void {
  if (trackIds.length === 0) return;
  // The ids as one value rather than one each, which past some thirty thousand SQLite would not take.
  const ids = JSON.stringify(trackIds.map(String));
  const database = db();

  const touched = database.getAllSync<{ playlist_id: number }>(
    `SELECT DISTINCT playlist_id FROM playlist_tracks WHERE track_id IN (SELECT value FROM json_each(?))`,
    ids
  );
  database.runSync(`DELETE FROM playlist_tracks WHERE track_id IN (SELECT value FROM json_each(?))`, ids);
  for (const row of touched) renumber(row.playlist_id);

  // A list cannot go on wearing the cover of a track that no longer exists.
  database.runSync(`UPDATE playlists SET cover_track_id = NULL WHERE cover_track_id IN (SELECT value FROM json_each(?))`, ids);
  listsChanged();
}

/** Rewrites positions as 0..n-1 in the order currently held. */
function renumber(id: number): void {
  write(id, playlistTrackIds(id));
}

/**
 * Gives each of [ids] its place in that order, in one statement: one each
 * was a round trip a song, and the heart renumbers Favorites every time.
 */
function write(id: number, ids: string[]): void {
  if (ids.length === 0) return;
  const order = JSON.stringify(ids);
  db().runSync(
    `UPDATE playlist_tracks
     SET position = (SELECT CAST(key AS INTEGER) FROM json_each(?) WHERE value = playlist_tracks.track_id)
     WHERE playlist_id = ? AND track_id IN (SELECT value FROM json_each(?))`,
    order,
    id,
    order
  );
}
