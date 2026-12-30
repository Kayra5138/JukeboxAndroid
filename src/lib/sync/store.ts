import { playedSec, type Trim } from '../media/trim.ts';
import { absentId } from '../history/import.ts';
import { TAPE_FOLDERS } from '../tapes/rule.ts';
import { sleep } from '../metadata/http.ts';
import { foldForMatch } from '../metadata/text.ts';
import { seenTick, type Hlc } from './hlc.ts';
import { clockOf, GAP, syncLog, type Entry, type SyncDb } from './log.ts';

/**
 * What the sync keeps of this phone's listening and makes of the computer's
 * (docs/sync-protocol.md §4–§6): each song named by a shared id (sid), found
 * again by its file's fingerprint; this phone's plays, skips and tape
 * listens put into the change log, and those that arrive written into its
 * own history, where Stats and Recap count them with the rest.
 *
 * What is logged is read from the history itself, from the last row logged
 * on, rather than told at each place a listen is written: the player, an
 * imported history and a restored backup all write there, and all are
 * caught. A listen already in the log, by its song and the moment it
 * started, is not logged twice: a backup restored writes the same listens
 * under new rows, and a listen that came from the computer is in the
 * history too.
 */

/** A file's size and the hash of its end (§4). */
export type Print = { size: number; tail: string };

export type SyncDeps = {
  /** This phone's device id. */
  me: string;
  now(): number;
  /** A new UUIDv4. */
  newId(): string;
  /** The fingerprint of each song's file, null where it has none or it cannot be read. */
  prints(trackIds: string[]): Promise<(Print | null)[]>;
  /** The last row of [what] logged, kept on this phone only. */
  mark(what: Watched): number;
  setMark(what: Watched, row: number): void;
  /** Each setting key's mark in the shared list (data/sync-settings.json): "shared", "local" or a group's name. */
  sharing: Record<string, string>;
  /** The groups of settings this phone keeps apart (`sync:apart`). */
  apart(): string[];
  /** A setting as stored, null where it is not set. */
  setting(key: string): string | null;
  /** A setting written, or taken away with null: inside the transaction that applies it. */
  setSetting(key: string, value: string | null): void;
  /** What Favorites is called where a heart from the computer is the first: in the language the app speaks. */
  favoritesName(): string;
  /** Where each tape was left, by its song, as the player keeps it (outside the database). */
  tapePlaces(): Promise<Record<string, TapePlace>>;
  /** Places from the computer given to the player, which keeps the later of two for a tape. */
  bringTapePlaces(places: Record<string, TapePlace>): Promise<void>;
  /** Whether a song in [folder] is a tape (a book, a show's episode), which the list of songs marks as one. */
  isTape(folder: string | null): boolean;
  /** Each of the app's own `file://` pictures' hash, the SHA-256 of its bytes; null for one not read. */
  pictureHashes(uris: string[]): Promise<(string | null)[]>;
  /** When a song came into the library, in milliseconds (the media store's DATE_ADDED); null where that is not known. */
  addedOf(track: string): number | null;
  /** The picture each finished download kept, by the song it made: the sleeve the song wears where its row has no cover. */
  downloadSleeves(): Promise<{ track: string; uri: string }[]>;
};

/** One of the songs a device has, as the list of them goes (§8.1). */
export type SongItem = { sid: string; path: string; size: number; dur_s: number; title: string; artist: string | null; tape?: boolean };

/** How many songs one page of the list holds (§8.1). */
const PAGE = 1000;

/** A tape's place as the player keeps it: seconds, and when it was left in milliseconds. */
export type TapePlace = { positionSec: number; durationSec: number; at: number; finished: boolean };

/** The tables of listening read for what to log, each by its row number. */
export type Watched = 'plays' | 'skips' | 'tapes' | 'lyrics';

/** How many rows are logged at a time, the thread let go between: a first sync logs years of history. */
const CHUNK = 500;

type SongRow = { track_id: string; title: string | null; artist: string | null; duration_sec: number; size: number | null; folder: string | null; filename: string | null };

type About = { title?: string; artist?: string; album?: string; dur_s?: number; size?: number; tail?: string; path?: string; added?: number };

/** Where a shared song is here: a song in the library, or one only known by name (`absent:`), as an imported history files it. */
type Found = { track: string; named: { title: string; artist: string | null; filename: string | null; durationSec: number } } | null;

const LISTENS = ['play', 'skip', 'tape.listen'];

export function syncStore(db: SyncDb, deps: SyncDeps) {
  const log = syncLog(db);
  let clock: Hlc | null = null;

  const record = (kind: string, key: string, value: unknown) => {
    if (kind === 'song.alias') aliases = null;
    const made = log.record(deps.me, clock ?? log.latestClock(), deps.now(), kind, key, value);
    clock = made.clock;
    return made.entry;
  };

  const songOf = (track: string): SongRow | null =>
    db.all<SongRow>(`SELECT track_id, title, artist, duration_sec, size, folder, filename FROM track_files WHERE track_id = ?`, track)[0] ?? null;

  /*
    The aliases held, read once and kept until one is added or arrives: a
    question for each song asked was most of a sync over a large library.
  */
  let aliases: Map<string, string> | null = null;
  const aliasesNow = (): Map<string, string> => {
    if (!aliases) {
      aliases = new Map();
      for (const { key } of db.all<{ key: string }>(`SELECT DISTINCT key FROM sync_log WHERE kind = 'song.alias'`)) {
        const to = (log.latest('song.alias', key)?.v as { to?: string } | null)?.to;
        if (to && to !== key) aliases.set(key, to);
      }
    }
    return aliases;
  };

  /** The sid an alias stands for (§4: from the larger to the smaller, never undone). */
  const followed = (sid: string): string => {
    const all = aliasesNow();
    let at = sid;
    for (let step = 0; step < 16 && all.has(at); step++) at = all.get(at)!;
    return at;
  };

  /** What a song with a file is said to be by (`song.about`): its names, length, size and tail, its place and when it came. */
  const aboutOfFile = (
    track: string,
    file: NonNullable<ReturnType<typeof songOf>>,
    print: { size: number; tail: string } | null | undefined,
    named: { title: string; artist: string | null }
  ): About => ({
    title: file.title ?? named.title,
    artist: file.artist ?? named.artist ?? undefined,
    dur_s: Math.round(file.duration_sec),
    ...(print ? { size: print.size, tail: print.tail } : {}),
    path: [fromRoot(file.folder ?? '') ?? file.folder, file.filename].filter(Boolean).join('/'),
    // When it came into the library: what tells a song new since the two met, to be brought by itself (§8.2b).
    ...(deps.addedOf(track) != null ? { added: deps.addedOf(track)! } : {}),
  });

  /*
    Songs given a sid before their file was in the library, said to the
    computer by name alone: a track found to complete a record is filed (its
    corrections logged, with a sid) as the download lands, a moment before
    the library has read its file (13 Dec: 27 of a soundtrack's songs the
    computer never brought, their only word an empty title). Said again in
    full once the file is there, under the same sid. A file that cannot be
    read has no fingerprint to add, and is said again only where the rest
    differs from what was said (25 Dec: 78 songs whose files were gone were
    said over again every half minute the two were linked).
  */
  const mendAbouts = async (): Promise<number> => {
    const rows = db.all<{ sid: string; track_id: string }>('SELECT sid, track_id FROM sync_songs WHERE track_id IS NOT NULL AND size IS NULL');
    const lacking = rows.filter((row) => {
      if (!songOf(row.track_id)) return false;
      const about = log.latest('song.about', row.sid)?.v as About | null;
      return !about?.path || about.size == null;
    });
    if (lacking.length === 0) return 0;
    const prints = await deps.prints(lacking.map((row) => row.track_id));
    let count = 0;
    db.transaction(() => {
      lacking.forEach((row, at) => {
        const file = songOf(row.track_id)!;
        const print = prints[at] ?? null;
        const told = log.latest('song.about', row.sid)?.v as About | null;
        const about = aboutOfFile(row.track_id, file, print, { title: told?.title ?? '', artist: told?.artist ?? null });
        if (!print && told?.path === about.path && told?.title === about.title && (told?.artist ?? null) === (about.artist ?? null)) return;
        db.run('UPDATE sync_songs SET size = ?, dur_s = ?, tail = ? WHERE sid = ?', print?.size ?? null, about.dur_s ?? null, print?.tail ?? null, row.sid);
        record('song.about', row.sid, about);
        count += 1;
      });
    });
    return count;
  };

  /**
   * The sids of [tracks], made where a song has none yet: a new id, its
   * fingerprint, and a `song.about` logged for the computer to match it by.
   * A song not in the library (an imported listen's) is told by name.
   */
  const sidsOf = async (tracks: { track: string; title?: string; artist?: string | null }[]): Promise<Map<string, string>> => {
    const sids = new Map<string, string>();
    const wanted = new Map<string, { title: string; artist: string | null }>();
    // Every song's sid read at once: one question rather than one a song.
    const known = new Map<string, string>();
    for (const row of db.all<{ track_id: string; sid: string }>('SELECT track_id, sid FROM sync_songs WHERE track_id IS NOT NULL ORDER BY sid DESC'))
      known.set(row.track_id, row.sid);
    for (const one of tracks) {
      if (sids.has(one.track) || wanted.has(one.track)) continue;
      const sid = known.get(one.track);
      if (sid) sids.set(one.track, followed(sid));
      else wanted.set(one.track, { title: one.title ?? '', artist: one.artist ?? null });
    }
    if (wanted.size === 0) return sids;
    const ids = [...wanted.keys()];
    const files = ids.map(songOf);
    const prints = await deps.prints(ids.filter((_, at) => files[at] != null));
    let printAt = 0;
    db.transaction(() => {
      ids.forEach((track, at) => {
        const file = files[at];
        const print = file ? prints[printAt++] : null;
        const named = wanted.get(track)!;
        const sid = deps.newId();
        const about: About = file ? aboutOfFile(track, file, print, named) : { title: named.title, artist: named.artist ?? undefined };
        db.run(
          'INSERT OR REPLACE INTO sync_songs (sid, track_id, size, dur_s, tail) VALUES (?, ?, ?, ?, ?)',
          sid,
          track,
          print?.size ?? null,
          about.dur_s ?? null,
          print?.tail ?? null
        );
        record('song.about', sid, about);
        sids.set(track, sid);
      });
    });
    return sids;
  };

  /**
   * Of [sids], one song for each sid: where two songs here are one song
   * there (two copies of a file, their sids joined), the one the sid was
   * made for, else the first. What is said of a song's own (its fields, its
   * cover) is said of it alone: each twin saying its own undid the other's
   * at every round (16 Dec: a soundtrack's song downloaded twice, filed as
   * two of its songs, its title and number logged back and forth).
   */
  const oneEach = (sids: Map<string, string>): Map<string, string> => {
    const tracks = new Map<string, string[]>();
    for (const [track, sid] of sids) tracks.set(sid, [...(tracks.get(sid) ?? []), track]);
    const kept = new Map<string, string>();
    for (const [sid, twins] of tracks) {
      const own = db.all<{ track_id: string }>('SELECT track_id FROM sync_songs WHERE sid = ?', sid)[0]?.track_id;
      kept.set(own && twins.includes(own) ? own : twins.sort()[0]!, sid);
    }
    return kept;
  };

  /** Whether a listen of [sid] begun at [at] is in the log already, from either device. */
  const logged = (kind: string, sid: string, at: number) =>
    db.all(`SELECT 1 FROM sync_log WHERE kind = ? AND key = ? AND json_extract(value, '$.at') = ? LIMIT 1`, kind, sid, at).length > 0;

  type Listen = { id: number; track_id: string; title: string; artist: string | null; started_at: number; seconds_played: number; completed?: number; source?: string | null; duration_sec?: number };

  const READS: Record<Exclude<Watched, 'lyrics'>, { kind: string; sql: string; value: (row: Listen) => unknown }> = {
    plays: {
      kind: 'play',
      sql: `SELECT id, track_id, title, artist, started_at, seconds_played, completed, source FROM plays WHERE id > ? ORDER BY id LIMIT ${CHUNK}`,
      value: (row) => ({
        at: row.started_at,
        heard: Math.round(row.seconds_played * 1000),
        done: row.completed === 1,
        from: 'phone',
        ...(row.source ? { source: row.source } : {}),
      }),
    },
    skips: {
      kind: 'skip',
      sql: `SELECT id, track_id, title, artist, started_at, seconds_played FROM skips WHERE id > ? ORDER BY id LIMIT ${CHUNK}`,
      value: (row) => ({ at: row.started_at, after: Math.round(row.seconds_played * 1000) }),
    },
    tapes: {
      kind: 'tape.listen',
      sql: `SELECT l.id, l.track_id, COALESCE(f.title, '') AS title, f.artist, l.started_at, l.seconds_played
            FROM tape_listens l LEFT JOIN track_files f ON f.track_id = l.track_id WHERE l.id > ? ORDER BY l.id LIMIT ${CHUNK}`,
      value: (row) => ({ at: row.started_at, heard: Math.round(row.seconds_played * 1000) }),
    },
  };

  /** Listening written here since it was last looked at, put into the log; answers how many entries. */
  const logListening = async (): Promise<number> => {
    let count = 0;
    for (const what of Object.keys(READS) as (keyof typeof READS)[]) {
      const read = READS[what];
      for (;;) {
        const rows = db.all<Listen>(read.sql, deps.mark(what));
        if (rows.length === 0) break;
        const sids = await sidsOf(rows.map((row) => ({ track: row.track_id, title: row.title, artist: row.artist })));
        db.transaction(() => {
          for (const row of rows) {
            const sid = sids.get(row.track_id)!;
            if (logged(read.kind, sid, row.started_at)) continue;
            record(read.kind, sid, read.value(row));
            count += 1;
          }
        });
        deps.setMark(what, rows[rows.length - 1]!.id);
        await sleep(0);
      }
    }
    return count;
  };

  /*
    What matching a song asks of the library, worked out once while the
    library stays as it is: how it stands, and its songs by name. A song not
    matched is remembered with how the library and the computer's word on it
    stood, and is not looked for again until either changes: a sync went
    through every song only the computer has, file by file, each time.
  */
  let library: { mark: string; at: number } | null = null;
  const libraryMark = (): string => {
    const now = deps.now();
    if (!library || now - library.at > 2000) {
      const row = db.all<{ n: number; last: number | null }>('SELECT COUNT(*) AS n, MAX(seen_at) AS last FROM track_files')[0];
      library = { mark: `${row?.n ?? 0}:${row?.last ?? 0}`, at: now };
    }
    return library.mark;
  };
  const nameKey = (title: string, artist: string) => `${foldForMatch(title)}\u0000${foldForMatch(artist)}`;
  let names: { mark: string; byName: Map<string, string[]> } | null = null;
  const namesNow = (): Map<string, string[]> => {
    const mark = libraryMark();
    if (!names || names.mark !== mark) {
      const byName = new Map<string, string[]>();
      for (const one of db.all<{ track_id: string; title: string | null; artist: string | null }>('SELECT track_id, title, artist FROM track_files')) {
        const key = nameKey(one.title ?? '', one.artist ?? '');
        byName.set(key, [...(byName.get(key) ?? []), one.track_id]);
      }
      names = { mark, byName };
    }
    return names.byName;
  };
  const misses = new Map<string, { asked: string; found: Found }>();

  /**
   * The song [sid] is here (§4, "Matching"), matched once and remembered: the
   * same size and tail; else the same size and a length within a second; a
   * song with no file by its title and artist. A song the computer has and
   * this phone does not is filed by name, as an imported history files one,
   * so that its listens are counted; it is not remembered, so that its file,
   * sent later, is matched then.
   */
  const songHere = async (sid: string): Promise<Found> => {
    const own = followed(sid);
    const known = db.all<{ track_id: string | null }>('SELECT track_id FROM sync_songs WHERE sid = ?', own)[0]?.track_id;
    const told = log.latest('song.about', own);
    const about = told?.v as About | null;
    // Not matched before, and neither the library nor what the computer says of the song changed since: the same answer, without the looking.
    const asked = `${libraryMark()}|${told?.c ?? ''}|${told?.d ?? ''}`;
    const missed = misses.get(own);
    if (!known && missed && missed.asked === asked) return missed.found;
    const named = (track: string): NonNullable<Found> => {
      const file = songOf(track);
      return {
        track,
        named: {
          title: file?.title ?? about?.title ?? '',
          artist: file?.artist ?? about?.artist ?? null,
          filename: file?.filename ?? null,
          durationSec: file?.duration_sec ?? about?.dur_s ?? 0,
        },
      };
    };
    if (known) return named(known);
    if (!about) {
      misses.set(own, { asked, found: null });
      return null;
    }

    let found: string | null = null;
    if (about.size != null) {
      const sameSize = db.all<SongRow>(
        'SELECT track_id, title, artist, duration_sec, size, folder, filename FROM track_files WHERE size = ?',
        about.size
      );
      const prints = about.tail && sameSize.length > 0 ? await deps.prints(sameSize.map((one) => one.track_id)) : [];
      const byTail = sameSize.filter((_, at) => prints[at]?.tail === about.tail);
      const byLength = sameSize.filter((one) => Math.abs(one.duration_sec - (about.dur_s ?? -10)) <= 1);
      found = byTail.length === 1 ? byTail[0]!.track_id : byTail.length === 0 && byLength.length === 1 ? byLength[0]!.track_id : null;
    } else if (about.title) {
      const byName = namesNow().get(nameKey(about.title, about.artist ?? '')) ?? [];
      found = byName.length === 1 ? byName[0]! : null;
    }

    if (!found) {
      const absent: Found = about.title
        ? {
            track: absentId(about.title, about.artist ?? null),
            named: { title: about.title, artist: about.artist ?? null, filename: null, durationSec: about.dur_s ?? 0 },
          }
        : null;
      misses.set(own, { asked, found: absent });
      return absent;
    }
    db.transaction(() => {
      // The same song under a sid of this phone's own, made before the two met: the two joined, for good (§4, "Aliases").
      const other = db.all<{ sid: string }>('SELECT sid FROM sync_songs WHERE track_id = ? AND sid != ?', found, own)[0]?.sid;
      if (other && followed(other) !== own) {
        const [smaller, larger] = [followed(other), own].sort();
        record('song.alias', larger!, { to: smaller });
      }
      db.run(
        'INSERT OR REPLACE INTO sync_songs (sid, track_id, size, dur_s, tail) VALUES (?, ?, ?, ?, ?)',
        own,
        found,
        about.size ?? null,
        about.dur_s ?? null,
        about.tail ?? null
      );
    });
    return named(found);
  };

  /** Whether [key] travels now: shared always, or in a group this phone does not keep apart. */
  const travels = (key: string): boolean => {
    const mark = deps.sharing[key];
    if (!mark || mark === 'local') return false;
    return mark === 'shared' || !deps.apart().includes(mark);
  };

  /** The stored text of a setting's entry: its value is the setting as stored, a string. */
  const textOf = (value: unknown): string | null => (value == null ? null : typeof value === 'string' ? value : JSON.stringify(value));

  /**
   * The shared settings that are not as the log last has them, logged: every
   * way a setting is written is caught, the settings' own and a restored
   * backup's. On the first meeting that is each one set here. Answers how
   * many were logged.
   */
  const logSettings = (): number => {
    let count = 0;
    db.transaction(() => {
      for (const key of Object.keys(deps.sharing)) {
        if (!travels(key)) continue;
        const now = deps.setting(key);
        const latest = log.latest('setting', key, undefined, true);
        if (latest ? textOf(latest.v) === now : now == null) continue;
        record('setting', key, now);
        count += 1;
      }
    });
    return count;
  };

  // ---- Pictures (§5.2, §8.2): a chosen cover by the hash of its bytes, the file itself fetched by it.

  /** The app's own picture with [hash], by its `file://` address; null where it is not here. */
  const pictureOf = (hash: string): string | null => localOf('picture', hash);

  /** Pictures the computer named and this phone has not got, to be fetched by their hash. */
  const wanted = new Set<string>();

  /**
   * The hashes worked out since the app opened, by address: the table holds
   * one picture for each hash, so that of two of the same bytes (a record's
   * cover kept for each of its songs) only the last is found in it. The other
   * was read and written again at every look, and put the first out in its
   * turn (25 Dec).
   */
  const hashed = new Map<string, string>();

  /** Each of [uris] that is one of the app's own pictures, by its hash: worked out once for each and remembered (`sync_ids` 'picture', {@link hashed}). */
  const hashesOf = async (uris: readonly (string | null)[]): Promise<Map<string, string>> => {
    const stored = [...new Set(uris.filter((uri): uri is string => uri != null && uri.startsWith('file://')))];
    const known = new Map(hashed);
    for (const row of db.all<{ gid: string; local: string }>(`SELECT gid, local FROM sync_ids WHERE kind = 'picture'`)) known.set(row.local, row.gid);
    const fresh = stored.filter((uri) => !known.has(uri));
    if (fresh.length > 0) {
      const hashes = await deps.pictureHashes(fresh);
      db.transaction(() => {
        fresh.forEach((uri, at) => {
          const hash = hashes[at];
          if (!hash) return;
          bind('picture', hash, uri);
          known.set(uri, hash);
        });
      });
      for (const uri of fresh) if (known.has(uri)) hashed.set(uri, known.get(uri)!);
    }
    return known;
  };

  // ---- Lists and Favorites (§5.2): a list by a shared id of its own (`sync_ids`), Favorites as a heart on each song.

  const gidOf = (kind: string, local: string): string | null =>
    db.all<{ gid: string }>('SELECT gid FROM sync_ids WHERE kind = ? AND local = ?', kind, local)[0]?.gid ?? null;
  const localOf = (kind: string, gid: string): string | null =>
    db.all<{ local: string }>('SELECT local FROM sync_ids WHERE kind = ? AND gid = ?', kind, gid)[0]?.local ?? null;
  const bind = (kind: string, gid: string, local: string) =>
    db.run('INSERT OR REPLACE INTO sync_ids (kind, gid, local) VALUES (?, ?, ?)', kind, gid, local);
  const unbind = (kind: string, gid: string) => db.run('DELETE FROM sync_ids WHERE kind = ? AND gid = ?', kind, gid);

  const favoritesId = (): number | null =>
    db.all<{ id: number }>(`SELECT id FROM playlists WHERE kind = 'favorites' ORDER BY id LIMIT 1`)[0]?.id ?? null;
  const membersOf = (id: number): string[] =>
    db.all<{ track_id: string }>('SELECT track_id FROM playlist_tracks WHERE playlist_id = ? ORDER BY position', id).map((row) => row.track_id);
  /** The list's songs put as [tracks], in that order, from nought upwards, as the lists keep them. */
  const setMembers = (id: number, tracks: string[], at: number) => {
    db.run('DELETE FROM playlist_tracks WHERE playlist_id = ?', id);
    tracks.forEach((track, position) =>
      db.run('INSERT OR IGNORE INTO playlist_tracks (playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)', id, track, position, at)
    );
    db.run('UPDATE playlists SET updated_at = ? WHERE id = ?', at, id);
  };

  /** The sid a song here goes by, where it has one: logged songs and matched ones. */
  const sidHere = (track: string): string | null => {
    const sid = db.all<{ sid: string }>('SELECT sid FROM sync_songs WHERE track_id = ? ORDER BY sid LIMIT 1', track)[0]?.sid;
    return sid ? followed(sid) : null;
  };
  /** The song in the library a sid is here, by what was matched; null for one only known by name, or not at all. */
  const trackHere = (sid: string): string | null =>
    db.all<{ track_id: string | null }>('SELECT track_id FROM sync_songs WHERE sid = ?', followed(sid))[0]?.track_id ?? null;

  type ListRow = { id: number; name: string; kind: string | null; rules: string | null; tag: string | null; pinned_at: number | null; cover_track_id: string | null; cover_uri: string | null };

  /** The fields of `list` this phone knows; any other a value carries is kept as it is. */
  const LIST_FIELDS = ['name', 'smart', 'rule', 'tag', 'pinned', 'cover_sid', 'cover_hash'];

  /**
   * The songs a list holds as they travel: those here in their order, with
   * the songs the computer's last order held that are not here kept at their
   * places in it (after the song they followed), so that a change made here
   * to a list with songs only the computer has does not take them out of it.
   */
  const itemsOf = (tracks: string[], sids: Map<string, string>, held: unknown, here: (sid: string) => string | null): string[] => {
    const own = tracks.map((track) => sids.get(track)!).filter(Boolean);
    if (!Array.isArray(held)) return own;
    const out = [...own];
    let after: string | null = null;
    for (const sid of held as string[]) {
      if (here(sid) != null) {
        if (out.includes(followed(sid))) after = followed(sid);
        continue;
      }
      if (out.includes(sid)) continue;
      const at = after == null ? 0 : out.indexOf(after) + 1;
      out.splice(at, 0, sid);
      after = sid;
    }
    return out;
  };

  /** A list's songs as sids: those held for it last, or where none are, its songs here that have one. */
  const heldItems = (gid: string | null, local: number): string[] => {
    const held = gid ? log.latest('list.items', gid)?.v : null;
    if (Array.isArray(held)) return held.filter((sid): sid is string => typeof sid === 'string');
    return membersOf(local)
      .map(sidHere)
      .filter((sid): sid is string => sid != null);
  };

  /**
   * [into]'s songs with [more]'s after them, each once: a list joined to its
   * twin, or a twin mended into the one kept, loses none of either's songs
   * (§5.2). Made real here for the songs here; logged whole, so that those
   * only the computer has stay in it.
   */
  const unite = (gid: string, local: number, into: string[], more: string[]) => {
    const all = [...into];
    for (const sid of more) if (!all.some((one) => followed(one) === followed(sid))) all.push(sid);
    // Its own songs as they stand first, whatever is known of them, then the other's that are here.
    const tracks = [...membersOf(local), ...more.map(trackHere).filter((track): track is string => track != null)];
    setMembers(local, [...new Set(tracks)], deps.now());
    record('list.items', gid, all);
  };

  /**
   * The lists and marks the computer sends that this phone has under ids of
   * its own, or none, joined to them before anything is logged: a list of
   * the same name and kind not yet shared, a mark on the same tape at the
   * same moment with the same note. Both devices knew them before they met
   * (the computer's from a backup of this phone), and made apart they were
   * each made again on the other side (10 Dec: twelve lists twice over).
   */
  const joinKnown = async () => {
    const sharedBy = (kind: string, gid: string) =>
      db.all<{ device: string }>('SELECT DISTINCT device FROM sync_log WHERE kind = ? AND key = ?', kind, gid).map((row) => row.device);
    const unshared = (kind: string, local: string): boolean => {
      const gid = gidOf(kind, String(local));
      return gid == null || sharedBy(kind === 'list' ? 'list' : 'tape.mark', gid).every((device) => device === deps.me);
    };
    const waiting = log.waiting(['list', 'tape.mark']);
    if (waiting.length === 0) return;
    for (const entry of waiting) {
      const sid = entry.k === 'tape.mark' ? (entry.v as { sid?: string } | null)?.sid : null;
      if (sid && trackHere(sid) == null) await songHere(sid);
      // A list's songs found here, and this phone's lists' songs named, before the two are put together.
      const items = entry.k === 'list' ? log.latest('list.items', entry.key)?.v : null;
      if (Array.isArray(items)) for (const one of items) if (typeof one === 'string' && trackHere(one) == null) await songHere(one);
    }
    if (waiting.some((entry) => entry.k === 'list'))
      await sidsOf(db.all<{ track_id: string }>('SELECT DISTINCT track_id FROM playlist_tracks').map((row) => ({ track: row.track_id })));
    db.transaction(() => {
      for (const entry of waiting) {
        const kind = entry.k === 'list' ? 'list' : 'mark';
        if (entry.v == null || localOf(kind, entry.key) != null) continue;
        let local: number | null = null;
        if (kind === 'list') {
          const what = entry.v as { name?: string; smart?: boolean; tag?: string };
          const same = db.all<{ id: number }>(
            `SELECT id FROM playlists WHERE name = ? AND COALESCE(kind, '') = ? AND COALESCE(tag, '') = ? ORDER BY id`,
            what.name ?? '',
            what.smart ? 'smart' : '',
            what.tag ?? ''
          );
          local = same.find((one) => unshared('list', String(one.id)))?.id ?? null;
        } else {
          const what = entry.v as { sid?: string; at?: number; note?: string };
          const track = what.sid ? trackHere(what.sid) : null;
          if (track == null) continue;
          const same = db.all<{ id: number; position_sec: number }>(
            `SELECT id, position_sec FROM tape_marks WHERE track_id = ? AND COALESCE(note, '') = ? ORDER BY id`,
            track,
            what.note ?? ''
          );
          local = same.find((one) => Math.abs(one.position_sec * 1000 - (what.at ?? 0)) < 1000 && unshared('mark', String(one.id)))?.id ?? null;
        }
        if (local == null) continue;
        // Its own id, if it had one, gone where it went: the computer made it again from it.
        const own = gidOf(kind, String(local));
        if (kind === 'list') {
          // The two lists' songs together, this phone's first, under the computer's id from now on.
          const theirs = log.latest('list.items', entry.key)?.v;
          const mine = heldItems(own, local);
          if (Array.isArray(theirs)) unite(entry.key, local, mine, theirs.filter((sid): sid is string => typeof sid === 'string'));
        }
        if (own) {
          if (kind === 'list') {
            record('list', own, null);
            record('list.items', own, null);
          } else record('tape.mark', own, null);
          unbind(kind, own);
        }
        bind(kind, entry.key, String(local));
      }
    });
  };

  /**
   * Lists and marks made twice before the two above were joined, put right
   * once: two lists of one name and kind, one of them made from the
   * computer's, or two marks of one tape, moment and note, are one, the one
   * made from the computer's deleted here; its deletion goes to the computer,
   * which deletes the one it had. Two made here alike are somebody's and stay.
   */
  const mendTwice = (): boolean => {
    const fromThere = (kind: string, local: number): boolean => {
      const gid = gidOf(kind, String(local));
      if (!gid) return false;
      const first = db.all<{ device: string }>(
        'SELECT device FROM sync_log WHERE kind = ? AND key = ? ORDER BY ms, counter LIMIT 1',
        kind === 'list' ? 'list' : 'tape.mark',
        gid
      )[0];
      return first != null && first.device !== deps.me;
    };
    const lists = db.all<{ id: number; name: string; kind: string | null; tag: string | null; rules: string | null }>(
      `SELECT id, name, kind, tag, rules FROM playlists WHERE kind IS NULL OR kind != 'favorites' ORDER BY id`
    );
    const byLook = new Map<string, number[]>();
    for (const list of lists) {
      // Not by their songs: the one made from the computer's holds only those found here, in the computer's order.
      const look = JSON.stringify([list.name, list.kind ?? '', list.tag ?? '', list.rules ?? '']);
      byLook.set(look, [...(byLook.get(look) ?? []), list.id]);
    }
    const marks = db.all<{ id: number; track_id: string; position_sec: number; note: string | null }>('SELECT id, track_id, position_sec, note FROM tape_marks ORDER BY id');
    let mended = false;
    db.transaction(() => {
      for (const ids of byLook.values()) {
        if (ids.length < 2) continue;
        const keep = ids.find((id) => !fromThere('list', id)) ?? ids[0]!;
        const keepGid = gidOf('list', String(keep));
        for (const id of ids) {
          if (id === keep || !fromThere('list', id)) continue;
          // Its songs into the one kept, after the kept one's: none only the computer's version held is lost.
          if (keepGid) unite(keepGid, keep, heldItems(keepGid, keep), heldItems(gidOf('list', String(id)), id));
          db.run('DELETE FROM playlist_tracks WHERE playlist_id = ?', id);
          db.run('DELETE FROM playlists WHERE id = ?', id);
          db.run(`DELETE FROM set_aside WHERE kind = 'list' AND key = ?`, String(id));
          mended = true;
        }
      }
      const kept: typeof marks = [];
      for (const mark of marks) {
        const twin = kept.find(
          (one) => one.track_id === mark.track_id && (one.note ?? '') === (mark.note ?? '') && Math.abs(one.position_sec - mark.position_sec) < 1
        );
        if (!twin) {
          kept.push(mark);
          continue;
        }
        const gone = fromThere('mark', mark.id) ? mark : fromThere('mark', twin.id) ? twin : null;
        if (!gone) continue;
        db.run('DELETE FROM tape_marks WHERE id = ?', gone.id);
        if (gone === twin) kept.splice(kept.indexOf(twin), 1, mark);
        mended = true;
      }
    });
    return mended;
  };

  /**
   * The lists and hearts that are not as the log last has them, logged:
   * whichever way they were changed here. A list gone is logged gone; a
   * heart taken off a song here is logged taken off, one on a song this
   * phone does not have is left as it is. Answers how many were logged.
   */
  const logLists = async (): Promise<number> => {
    const lists = db.all<ListRow>('SELECT id, name, kind, rules, tag, pinned_at, cover_track_id, cover_uri FROM playlists ORDER BY id');
    const pictures = await hashesOf(lists.map((list) => list.cover_uri));
    const favorites = favoritesId();
    const members = new Map<number, string[]>();
    const wanted: { track: string }[] = [];
    for (const list of lists) {
      const tracks = list.kind === 'smart' || list.tag ? [] : membersOf(list.id);
      members.set(list.id, tracks);
      for (const track of [...tracks, ...(list.cover_track_id ? [list.cover_track_id] : [])]) wanted.push({ track });
    }
    const sids = await sidsOf(wanted);
    // Read at once, for the thousands of songs the lists and Favorites hold: one question each was most of a sync.
    const tracksBySid = new Map<string, string>();
    for (const row of db.all<{ sid: string; track_id: string }>('SELECT sid, track_id FROM sync_songs WHERE track_id IS NOT NULL'))
      tracksBySid.set(row.sid, row.track_id);
    const here = (sid: string) => tracksBySid.get(followed(sid)) ?? null;
    const hearts = new Map<string, boolean>();
    for (const row of db.all<{ key: string; value: string | null }>(
      `SELECT key, value FROM sync_log WHERE kind = 'song.fav' AND applied = 1 ORDER BY ms, counter, device`
    ))
      hearts.set(row.key, row.value === 'true');
    let count = 0;
    db.transaction(() => {
      // Hearts: every song in Favorites hearted, every song here no longer in it not.
      const hearted = new Set((favorites != null ? members.get(favorites) ?? [] : []).map((track) => sids.get(track)!));
      for (const sid of hearted) {
        if (hearts.get(sid) !== true) {
          record('song.fav', sid, true);
          count += 1;
        }
      }
      for (const [key, on] of hearts) {
        if (!on || hearted.has(followed(key)) || here(key) == null) continue;
        record('song.fav', key, null);
        count += 1;
      }

      for (const list of lists) {
        if (list.kind === 'favorites') continue;
        let gid = gidOf('list', String(list.id));
        if (!gid) {
          gid = deps.newId();
          bind('list', gid, String(list.id));
        }
        const what: Record<string, unknown> = { name: list.name };
        if (list.kind === 'smart') {
          what.smart = true;
          what.rule = list.rules ?? '';
        }
        if (list.tag) what.tag = list.tag;
        if (list.pinned_at != null) what.pinned = true;
        if (list.cover_track_id && sids.get(list.cover_track_id)) what.cover_sid = sids.get(list.cover_track_id);
        else if (list.cover_uri && pictures.get(list.cover_uri)) what.cover_hash = pictures.get(list.cover_uri);
        const held = log.latest('list', gid, undefined, true)?.v as Record<string, unknown> | null | undefined;
        if (held && typeof held === 'object') {
          for (const [field, value] of Object.entries(held)) if (!LIST_FIELDS.includes(field)) what[field] = value;
          // A picture of the computer's this phone cannot show yet: kept, as long as nothing else was chosen here.
          if (held.cover_hash && !list.cover_track_id && !list.cover_uri) what.cover_hash = held.cover_hash;
        }
        if (JSON.stringify(held ?? null) !== JSON.stringify(what)) {
          record('list', gid, what);
          count += 1;
        }
        const heldItems = log.latest('list.items', gid)?.v;
        const items = itemsOf(members.get(list.id) ?? [], sids, heldItems, here);
        if (JSON.stringify(heldItems ?? null) !== JSON.stringify(items)) {
          record('list.items', gid, items);
          count += 1;
        }
      }

      // Lists deleted here: gone on the computer too.
      const standing = new Set(lists.map((list) => String(list.id)));
      for (const { gid, local } of db.all<{ gid: string; local: string }>(`SELECT gid, local FROM sync_ids WHERE kind = 'list'`)) {
        if (standing.has(local)) continue;
        record('list', gid, null);
        record('list.items', gid, null);
        unbind('list', gid);
        count += 2;
      }
    });
    return count;
  };

  /**
   * The hearts and lists that arrived, made real where they are the latest:
   * a heart on a song here puts it in Favorites or takes it out; a list is
   * made, changed or deleted, and holds those of its songs this phone has, in
   * their order, waiting for the rest. Answers whether anything changed.
   */
  const applyLists = async (): Promise<boolean> => {
    const waiting = log.waiting(['song.fav', 'list', 'list.items']);
    if (waiting.length === 0) return false;
    // Each song they name found here first, which may read files: outside the transaction.
    const named = new Set<string>();
    for (const entry of waiting) {
      if (entry.k === 'song.fav') named.add(entry.key);
      if (entry.k === 'list.items' && Array.isArray(entry.v)) for (const sid of entry.v) if (typeof sid === 'string') named.add(sid);
      if (entry.k === 'list' && typeof (entry.v as { cover_sid?: unknown } | null)?.cover_sid === 'string')
        named.add((entry.v as { cover_sid: string }).cover_sid);
    }
    for (const sid of named) if (trackHere(sid) == null) await songHere(sid);
    let changed = false;
    // A list before its songs: what it is, then what is in it.
    const order = (entry: Entry) => (entry.k === 'list' ? 0 : 1);
    db.transaction(() => {
      for (const entry of [...waiting].sort((a, b) => order(a) - order(b))) {
        const at = clockOf(entry).ms;
        if (entry.key === 'favorites' || !log.isLatest(entry)) {
          log.setApplied(entry);
          continue;
        }
        if (entry.k === 'song.fav') {
          const track = trackHere(entry.key);
          if (track == null) continue;
          let favorites = favoritesId();
          if (entry.v === true) {
            if (favorites == null) {
              db.run(`INSERT INTO playlists (name, created_at, updated_at, kind, pinned_at) VALUES (?, ?, ?, 'favorites', 0)`, deps.favoritesName(), at, at);
              favorites = favoritesId();
            }
            const tracks = membersOf(favorites!);
            // Favorites newest first, as a heart is pressed.
            if (!tracks.includes(track)) setMembers(favorites!, [track, ...tracks], at);
          } else if (favorites != null) {
            const tracks = membersOf(favorites);
            if (tracks.includes(track)) setMembers(favorites, tracks.filter((one) => one !== track), at);
          }
          changed = true;
          log.setApplied(entry);
        } else if (entry.k === 'list') {
          const local = localOf('list', entry.key);
          const id = local == null ? null : Number(local);
          const what = entry.v as Record<string, unknown> | null;
          if (!what || typeof what !== 'object') {
            if (id != null) {
              db.run('DELETE FROM playlist_tracks WHERE playlist_id = ?', id);
              db.run(`DELETE FROM playlists WHERE id = ? AND (kind IS NULL OR kind != 'favorites')`, id);
              db.run(`DELETE FROM set_aside WHERE kind = 'list' AND key = ?`, String(id));
              unbind('list', entry.key);
            }
          } else {
            const name = typeof what.name === 'string' ? what.name : '';
            const smart = what.smart === true;
            const rule = typeof what.rule === 'string' ? what.rule : '';
            const tag = typeof what.tag === 'string' && what.tag ? what.tag : null;
            let list = id;
            if (list != null && db.all('SELECT 1 FROM playlists WHERE id = ?', list).length === 0) list = null;
            if (list == null) {
              db.run(
                'INSERT INTO playlists (name, created_at, updated_at, kind, rules, tag) VALUES (?, ?, ?, ?, ?, ?)',
                name,
                at,
                at,
                smart ? 'smart' : null,
                smart ? rule : null,
                tag
              );
              list = db.all<{ id: number }>('SELECT last_insert_rowid() AS id')[0]!.id;
              bind('list', entry.key, String(list));
            } else {
              db.run(
                `UPDATE playlists SET name = ?, updated_at = ?, tag = ?, rules = CASE WHEN kind = 'smart' THEN ? ELSE rules END WHERE id = ?`,
                name,
                at,
                tag,
                rule,
                list
              );
            }
            const pinned = what.pinned === true;
            db.run('UPDATE playlists SET pinned_at = CASE WHEN ? THEN COALESCE(pinned_at, ?) ELSE NULL END WHERE id = ?', pinned ? 1 : 0, at, list);
            const cover = typeof what.cover_sid === 'string' ? trackHere(what.cover_sid) : null;
            const picture = typeof what.cover_hash === 'string' ? pictureOf(what.cover_hash) : null;
            if (cover) db.run('UPDATE playlists SET cover_track_id = ?, cover_uri = NULL WHERE id = ?', cover, list);
            else if (picture) db.run('UPDATE playlists SET cover_uri = ?, cover_track_id = NULL WHERE id = ?', picture, list);
            else if (typeof what.cover_hash === 'string') wanted.add(what.cover_hash);
            else db.run('UPDATE playlists SET cover_track_id = NULL, cover_uri = NULL WHERE id = ?', list);
            changed = true;
            // Its picture not here yet: made real again once it is fetched.
            if (!cover && !picture && typeof what.cover_hash === 'string') continue;
          }
          changed = true;
          log.setApplied(entry);
        } else {
          if (!Array.isArray(entry.v)) {
            log.setApplied(entry);
            continue;
          }
          const local = localOf('list', entry.key);
          if (local == null) continue;
          const tracks: string[] = [];
          let unknown = false;
          for (const sid of entry.v) {
            const track = typeof sid === 'string' ? trackHere(sid) : null;
            if (track == null) unknown = true;
            else if (!tracks.includes(track)) tracks.push(track);
          }
          const id = Number(local);
          if (JSON.stringify(membersOf(id)) !== JSON.stringify(tracks)) {
            setMembers(id, tracks, at);
            changed = true;
          }
          // Waits for the songs not known yet, made real again as they become known.
          if (!unknown) log.setApplied(entry);
        }
      }
    });
    return changed;
  };

  // ---- Set aside and own tags (§5.2): latest wins per key, logged by the difference, as the lists are.

  /**
   * The latest value of each key of [kind] this phone has made or taken in,
   * read at once: what a change here is told by (see `log.latest`'s seen).
   */
  const latestOf = (kind: string): Map<string, unknown> => {
    const out = new Map<string, unknown>();
    for (const row of db.all<{ key: string; value: string | null }>(
      `SELECT key, value FROM sync_log WHERE kind = ? AND applied = 1 ORDER BY ms, counter, device`,
      kind
    ))
      out.set(row.key, row.value == null ? null : JSON.parse(row.value));
    return out;
  };

  /** The library's root (`library:root`), which a folder's path between devices is written from. */
  const root = () => (deps.setting('library:root') ?? 'Music').replace(/^\/+|\/+$/g, '');
  const fromRoot = (folder: string): string | null => {
    const base = root();
    const path = folder.replace(/^\/+|\/+$/g, '');
    if (!base) return path;
    if (path === base) return '';
    return path.startsWith(`${base}/`) ? path.slice(base.length + 1) : null;
  };
  const underRoot = (relative: string): string => [root(), relative.replace(/^\/+|\/+$/g, '')].filter(Boolean).join('/');

  /**
   * What is set aside and the tags given by hand that are not as the log last
   * has them, logged; one taken away here logged taken away, where its song
   * is here. A list set aside stays this phone's (§5.2). Answers how many.
   */
  const logAsideAndTags = async (): Promise<number> => {
    const aside = db.all<{ kind: string; key: string }>(`SELECT kind, key FROM set_aside WHERE kind != 'list'`);
    const tags = db.all<{ track_id: string; tag: string; position: number }>(`SELECT track_id, tag, position FROM track_tags WHERE source = 'manual'`);
    const sids = await sidsOf([
      ...aside.filter((one) => one.kind === 'track').map((one) => ({ track: one.key })),
      ...tags.map((one) => ({ track: one.track_id })),
    ]);
    const tracksBySid = new Map<string, string>();
    for (const row of db.all<{ sid: string; track_id: string }>('SELECT sid, track_id FROM sync_songs WHERE track_id IS NOT NULL'))
      tracksBySid.set(row.sid, row.track_id);
    const here = (sid: string) => tracksBySid.get(followed(sid)) != null;
    let count = 0;
    db.transaction(() => {
      const asideNow = new Set<string>();
      for (const one of aside) {
        const key =
          one.kind === 'track' ? `track/${sids.get(one.key)}` : one.kind === 'folder' ? (fromRoot(one.key) == null ? null : `folder/${fromRoot(one.key)}`) : `${one.kind}/${one.key}`;
        if (key) asideNow.add(key);
      }
      const asideHeld = latestOf('aside');
      for (const key of asideNow) {
        if (asideHeld.get(key) !== true) {
          record('aside', key, true);
          count += 1;
        }
      }
      for (const [key, on] of asideHeld) {
        if (on !== true || asideNow.has(key)) continue;
        if (key.startsWith('track/') && !here(key.slice(6))) continue;
        record('aside', key, null);
        count += 1;
      }

      const tagsNow = new Map<string, number>();
      for (const one of tags) tagsNow.set(`${sids.get(one.track_id)}/${one.tag}`, one.position);
      const tagsHeld = latestOf('song.tags');
      for (const [key, at] of tagsNow) {
        if ((tagsHeld.get(key) as { at?: number } | null | undefined)?.at !== at) {
          record('song.tags', key, { at });
          count += 1;
        }
      }
      for (const [key, value] of tagsHeld) {
        if (value == null || tagsNow.has(key)) continue;
        if (!here(key.slice(0, key.indexOf('/')))) continue;
        record('song.tags', key, null);
        count += 1;
      }
    });
    return count;
  };

  /** What is set aside and the own tags that arrived, made real where they are the latest; answers whether anything changed. */
  const applyAsideAndTags = async (): Promise<boolean> => {
    const waiting = log.waiting(['aside', 'song.tags']);
    if (waiting.length === 0) return false;
    const sidOfEntry = (entry: Entry) => (entry.k === 'aside' ? (entry.key.startsWith('track/') ? entry.key.slice(6) : null) : entry.key.slice(0, entry.key.indexOf('/')));
    for (const entry of waiting) {
      const sid = sidOfEntry(entry);
      if (sid && trackHere(sid) == null) await songHere(sid);
    }
    let changed = false;
    const retagged = new Set<string>();
    db.transaction(() => {
      for (const entry of waiting) {
        if (!log.isLatest(entry)) {
          log.setApplied(entry);
          continue;
        }
        const at = clockOf(entry).ms;
        if (entry.k === 'aside') {
          const slash = entry.key.indexOf('/');
          const kind = entry.key.slice(0, slash);
          const rest = entry.key.slice(slash + 1);
          let key: string | null = rest;
          if (kind === 'track') key = trackHere(rest);
          else if (kind === 'folder') key = underRoot(rest);
          else if (!['album', 'artist', 'tag'].includes(kind)) {
            log.setApplied(entry);
            continue;
          }
          if (key == null) continue;
          if (entry.v === true) db.run('INSERT OR IGNORE INTO set_aside (kind, key, added_at) VALUES (?, ?, ?)', kind, key, at);
          else db.run('DELETE FROM set_aside WHERE kind = ? AND key = ?', kind, key);
        } else {
          const slash = entry.key.indexOf('/');
          const track = slash > 0 ? trackHere(entry.key.slice(0, slash)) : null;
          const tag = entry.key.slice(slash + 1);
          if (track == null || !tag) {
            if (slash <= 0 || !tag) log.setApplied(entry);
            continue;
          }
          if (entry.v == null) db.run(`DELETE FROM track_tags WHERE track_id = ? AND tag = ? AND source = 'manual'`, track, tag);
          else
            db.run(
              `INSERT OR REPLACE INTO track_tags (track_id, tag, position, source) VALUES (?, ?, ?, 'manual')`,
              track,
              tag,
              (entry.v as { at?: number }).at ?? 0
            );
          retagged.add(track);
        }
        changed = true;
        log.setApplied(entry);
      }
      // A song's genre is its first tag, where a lookup or an edit has made its row (`refreshGenres`).
      for (const track of retagged)
        db.run(
          `UPDATE track_metadata SET genre = (SELECT tag FROM track_tags WHERE track_id = ? ORDER BY position LIMIT 1) WHERE track_id = ? AND status != 'not_found'`,
          track,
          track
        );
    });
    return changed;
  };

  // ---- Trims (§5.4): latest wins per song, logged by the difference.

  type TrimRow = { track_id: string; from_ms: number; to_ms: number | null };
  const trimText = (value: unknown): string | null => {
    const trim = value as { from?: unknown; to?: unknown } | null | undefined;
    return typeof trim?.from === 'number' ? `${trim.from}/${typeof trim.to === 'number' ? trim.to : ''}` : null;
  };

  const trimHeld = (trackId: string): Trim | null => {
    const row = db.all<TrimRow>('SELECT track_id, from_ms, to_ms FROM song_trims WHERE track_id = ?', trackId)[0];
    return row ? { from: row.from_ms, to: row.to_ms } : null;
  };

  /** The trims that are not as the log last has them, logged; one taken off here logged null, where its song is here. Answers how many. */
  const logTrims = async (): Promise<number> => {
    const trims = db.all<TrimRow>('SELECT track_id, from_ms, to_ms FROM song_trims');
    const held = latestOf('song.trim');
    if (trims.length === 0 && held.size === 0) return 0;
    const sids = await sidsOf(trims.map((one) => ({ track: one.track_id })));
    let count = 0;
    db.transaction(() => {
      const now = new Set<string>();
      for (const one of trims) {
        const sid = sids.get(one.track_id);
        if (!sid) continue;
        now.add(sid);
        const trim = { from: one.from_ms, to: one.to_ms };
        if (trimText(held.get(sid)) === trimText(trim)) continue;
        record('song.trim', sid, trim);
        count += 1;
      }
      for (const [sid, value] of held) {
        if (value == null || now.has(sid) || trackHere(sid) == null) continue;
        record('song.trim', sid, null);
        count += 1;
      }
    });
    return count;
  };

  /** The trims that arrived, made real where they are the latest; one for a song not here waits for it. Answers whether anything changed. */
  const applyTrims = async (): Promise<boolean> => {
    const waiting = log.waiting(['song.trim']);
    if (waiting.length === 0) return false;
    for (const entry of waiting) if (trackHere(entry.key) == null) await songHere(entry.key);
    let changed = false;
    db.transaction(() => {
      for (const entry of waiting) {
        if (!log.isLatest(entry)) {
          log.setApplied(entry);
          continue;
        }
        const track = trackHere(entry.key);
        if (track == null) continue;
        const trim = entry.v as { from?: unknown; to?: unknown } | null;
        if (trimText(trim) == null) db.run('DELETE FROM song_trims WHERE track_id = ?', track);
        else
          db.run(
            'INSERT OR REPLACE INTO song_trims (track_id, from_ms, to_ms) VALUES (?, ?, ?)',
            track,
            Math.round(trim!.from as number),
            typeof trim!.to === 'number' ? Math.round(trim!.to) : null
          );
        changed = true;
        log.setApplied(entry);
      }
    });
    return changed;
  };

  // ---- Tapes (§5.2): where each was left, its marks, and the shows followed.

  /** A place as it travels: milliseconds, and when it was left. */
  const placeOf = (place: TapePlace) => ({
    p: Math.round(place.positionSec * 1000),
    d: Math.round(place.durationSec * 1000),
    u: Math.round(place.at),
    f: place.finished,
  });

  type MarkRow = { id: number; track_id: string; position_sec: number; note: string | null };
  type ShowRow = { feed_url: string; title: string; author: string | null; image: string | null; subscribed_at: number; next_count: number; folder: string | null };

  /**
   * Where tapes were left, their marks and the shows followed, logged where
   * they are not as the log last has them; a mark taken away logged taken
   * away, and a show no longer followed. Answers how many.
   */
  const logTapes = async (): Promise<number> => {
    const places = await deps.tapePlaces();
    const marks = db.all<MarkRow>('SELECT id, track_id, position_sec, note FROM tape_marks ORDER BY id');
    const shows = db.all<ShowRow>('SELECT feed_url, title, author, image, subscribed_at, next_count, folder FROM podcasts');
    const sids = await sidsOf([...Object.keys(places).map((track) => ({ track })), ...marks.map((mark) => ({ track: mark.track_id }))]);
    let count = 0;
    // By what they say, not the order the other device wrote their fields in.
    const same = (value: unknown): string =>
      JSON.stringify(value ?? null, (_, field: unknown) =>
        field && typeof field === 'object' && !Array.isArray(field) ? Object.fromEntries(Object.entries(field).sort(([a], [b]) => a.localeCompare(b))) : field
      );
    const differs = (held: unknown, now: unknown) => same(held) !== same(now);
    db.transaction(() => {
      const placesHeld = latestOf('tape.place');
      for (const [track, place] of Object.entries(places)) {
        const sid = sids.get(track);
        if (!sid) continue;
        const now = placeOf(place);
        if (differs(placesHeld.get(sid), now)) {
          record('tape.place', sid, now);
          count += 1;
        }
      }

      const marksHeld = latestOf('tape.mark');
      const standing = new Set<string>();
      for (const mark of marks) {
        let gid = gidOf('mark', String(mark.id));
        if (!gid) {
          gid = deps.newId();
          bind('mark', gid, String(mark.id));
        }
        standing.add(gid);
        const now = { sid: sids.get(mark.track_id), at: Math.round(mark.position_sec * 1000), note: mark.note ?? '' };
        if (differs(marksHeld.get(gid), now)) {
          record('tape.mark', gid, now);
          count += 1;
        }
      }
      for (const { gid } of db.all<{ gid: string }>(`SELECT gid FROM sync_ids WHERE kind = 'mark'`)) {
        if (standing.has(gid)) continue;
        record('tape.mark', gid, null);
        unbind('mark', gid);
        count += 1;
      }

      const showsHeld = latestOf('tape.follow');
      const followed = new Set<string>();
      for (const show of shows) {
        followed.add(show.feed_url);
        const now: Record<string, unknown> = { title: show.title, next: show.next_count, folder: show.folder ?? show.title, subscribed_at: show.subscribed_at };
        if (show.author) now.author = show.author;
        if (show.image) now.image = show.image;
        if (differs(showsHeld.get(show.feed_url), now)) {
          record('tape.follow', show.feed_url, now);
          count += 1;
        }
      }
      for (const [feed, held] of showsHeld) {
        if (held == null || followed.has(feed)) continue;
        record('tape.follow', feed, null);
        count += 1;
      }
    });
    return count;
  };

  /**
   * Where tapes were left and their marks, from the computer, made real
   * where they are the latest and their tape is here; a place given to the
   * player, which keeps whichever was left later; and the shows followed
   * there followed here, or let go of (11 Dec: the computer follows shows
   * too). Answers whether anything changed; the folders of shows let go of
   * are in [unfollowed], for what they were fetching to be dropped.
   */
  const applyTapes = async (unfollowed: string[] = []): Promise<boolean> => {
    const waiting = log.waiting(['tape.place', 'tape.mark', 'tape.follow']);
    if (waiting.length === 0) return false;
    for (const entry of waiting) {
      const sid = entry.k === 'tape.place' ? entry.key : entry.k === 'tape.mark' ? (entry.v as { sid?: string } | null)?.sid : null;
      if (sid && trackHere(sid) == null) await songHere(sid);
    }
    const places: Record<string, TapePlace> = {};
    const placed: Entry[] = [];
    let changed = false;
    db.transaction(() => {
      for (const entry of waiting) {
        if (!log.isLatest(entry)) {
          log.setApplied(entry);
          continue;
        }
        if (entry.k === 'tape.follow') {
          const v = entry.v as { title?: string; next?: number; folder?: string; subscribed_at?: number; author?: string; image?: string } | null;
          if (!v) {
            const was = db.all<{ folder: string | null; title: string }>('SELECT folder, title FROM podcasts WHERE feed_url = ?', entry.key)[0];
            if (was) {
              db.run('DELETE FROM podcasts WHERE feed_url = ?', entry.key);
              db.run('DELETE FROM podcast_episodes WHERE feed_url = ?', entry.key);
              unfollowed.push(was.folder ?? was.title);
              changed = true;
            }
          } else {
            const title = v.title ?? '';
            db.run(
              `INSERT INTO podcasts (feed_url, title, author, image, subscribed_at, next_count, folder) VALUES (?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(feed_url) DO UPDATE SET title = excluded.title, author = COALESCE(excluded.author, author),
                 image = COALESCE(excluded.image, image), next_count = excluded.next_count, folder = excluded.folder`,
              entry.key,
              title,
              v.author ?? null,
              v.image ?? null,
              v.subscribed_at ?? clockOf(entry).ms,
              v.next ?? 3,
              v.folder ?? title
            );
            changed = true;
          }
          log.setApplied(entry);
          continue;
        }
        if (entry.k === 'tape.place') {
          const track = trackHere(entry.key);
          if (track == null) continue;
          const v = entry.v as { p?: number; d?: number; u?: number; f?: boolean } | null;
          if (v) places[track] = { positionSec: (v.p ?? 0) / 1000, durationSec: (v.d ?? 0) / 1000, at: v.u ?? 0, finished: v.f === true };
          placed.push(entry);
          continue;
        }
        const local = localOf('mark', entry.key);
        const v = entry.v as { sid?: string; at?: number; note?: string } | null;
        if (!v) {
          if (local != null) {
            db.run('DELETE FROM tape_marks WHERE id = ?', Number(local));
            unbind('mark', entry.key);
            changed = true;
          }
          log.setApplied(entry);
          continue;
        }
        const track = v.sid ? trackHere(v.sid) : null;
        if (track == null) continue;
        if (local != null && db.all('SELECT 1 FROM tape_marks WHERE id = ?', Number(local)).length > 0) {
          db.run('UPDATE tape_marks SET track_id = ?, position_sec = ?, note = ? WHERE id = ?', track, (v.at ?? 0) / 1000, v.note ?? '', Number(local));
        } else {
          db.run('INSERT INTO tape_marks (track_id, position_sec, note, created_at) VALUES (?, ?, ?, ?)', track, (v.at ?? 0) / 1000, v.note ?? '', clockOf(entry).ms);
          bind('mark', entry.key, String(db.all<{ id: number }>('SELECT last_insert_rowid() AS id')[0]!.id));
        }
        changed = true;
        log.setApplied(entry);
      }
    });
    if (placed.length > 0) {
      if (Object.keys(places).length > 0) await deps.bringTapePlaces(places);
      db.transaction(() => placed.forEach((entry) => log.setApplied(entry)));
      changed = true;
    }
    return changed;
  };

  // ---- A song's own fields as somebody edited them (§5.2 `song.field`): latest wins per field.

  /** The fields that travel, each against its column in the edits' row. */
  const FIELDS: Record<string, string> = {
    title: 'title',
    artist: 'artist',
    album: 'album',
    albumArtist: 'album_artist',
    genre: 'genre',
    year: 'year',
    track: 'track_number',
    disc: 'disc_number',
  };
  const NUMBERS = new Set(['year', 'track', 'disc']);

  /**
   * The songs' fields somebody edited here that are not as the log last has
   * them, logged, field by field; a song whose edits were forgotten here
   * (back to its file) logged back to its own. Answers how many.
   */
  const logEdits = async (): Promise<number> => {
    const columns = Object.values(FIELDS).join(', ');
    const rows = db.all<Record<string, string | number | null> & { track_id: string }>(
      `SELECT track_id, ${columns} FROM track_metadata WHERE status = 'manual'`
    );
    const sids = oneEach(await sidsOf(rows.map((row) => ({ track: row.track_id }))));
    const tracksBySid = new Map<string, string>();
    for (const row of db.all<{ sid: string; track_id: string }>('SELECT sid, track_id FROM sync_songs WHERE track_id IS NOT NULL'))
      tracksBySid.set(row.sid, row.track_id);
    let count = 0;
    db.transaction(() => {
      const held = latestOf('song.field');
      const edited = new Set<string>();
      for (const row of rows) {
        const sid = sids.get(row.track_id);
        if (!sid) continue;
        edited.add(sid);
        for (const [field, column] of Object.entries(FIELDS)) {
          const key = `${sid}/${field}`;
          const now = row[column] ?? null;
          if ((held.get(key) ?? null) === now && held.has(key)) continue;
          if (!held.has(key) && now == null) continue;
          record('song.field', key, now);
          count += 1;
        }
      }
      for (const [key, value] of held) {
        const sid = key.slice(0, key.indexOf('/'));
        if (value == null || edited.has(followed(sid)) || tracksBySid.get(followed(sid)) == null) continue;
        record('song.field', key, null);
        count += 1;
      }
    });
    return count;
  };

  /**
   * The fields that arrived, written as somebody's edits where they are the
   * latest and their song is here: the song's row made an edit, keeping what
   * a lookup had found for the rest of it. Answers the songs edited.
   */
  const applyEdits = async (): Promise<string[]> => {
    const waiting = log.waiting(['song.field']);
    if (waiting.length === 0) return [];
    for (const entry of waiting) {
      const sid = entry.key.slice(0, entry.key.indexOf('/'));
      if (trackHere(sid) == null) await songHere(sid);
    }
    const edited = new Set<string>();
    db.transaction(() => {
      for (const entry of waiting) {
        const slash = entry.key.indexOf('/');
        const field = entry.key.slice(slash + 1);
        const column = FIELDS[field];
        if (slash <= 0 || !column || !log.isLatest(entry)) {
          log.setApplied(entry);
          continue;
        }
        const track = trackHere(entry.key.slice(0, slash));
        if (track == null) continue;
        let value = entry.v ?? null;
        if (value != null) value = NUMBERS.has(field) ? Math.round(Number(value)) || null : String(value);
        const at = clockOf(entry).ms;
        const row = db.all<{ status: string; value: string | number | null }>(`SELECT status, ${column} AS value FROM track_metadata WHERE track_id = ?`, track)[0];
        // Already so, as somebody's: nothing to write, and no file to ask about (10 Dec: 635 files asked about for what they already said).
        if (row?.status === 'manual' && (row.value ?? null) === value) {
          log.setApplied(entry);
          continue;
        }
        if (row) {
          db.run(`UPDATE track_metadata SET status = 'manual', source = 'manual', ${column} = ?, fetched_at = ? WHERE track_id = ?`, value as string | number | null, at, track);
        } else {
          db.run(
            `INSERT INTO track_metadata (track_id, status, source, ${column}, fetched_at) VALUES (?, 'manual', 'manual', ?, ?)`,
            track,
            value as string | number | null,
            at
          );
        }
        edited.add(track);
        log.setApplied(entry);
      }
    });
    return [...edited];
  };

  // ---- Shared caches (§5.2 `cache.lyrics`): words found once, used on both.

  type LyricsRow = { track_id: string; plain: string | null; synced: string | null; source: string | null; fetched_at: number };

  /**
   * The words found or chosen here since the last looked at (by when they
   * were fetched), logged: those a lookup found and those somebody chose, not
   * those read from a song's own file or a .lrc beside it, which the computer
   * reads from its own. Answers how many.
   */
  const logLyrics = async (): Promise<number> => {
    let count = 0;
    for (;;) {
      const rows = db.all<LyricsRow>(
        `SELECT track_id, plain, synced, source, fetched_at FROM track_lyrics
         WHERE fetched_at > ? AND (plain IS NOT NULL OR synced IS NOT NULL) AND COALESCE(source, 'lookup') IN ('lookup', 'manual')
         ORDER BY fetched_at LIMIT ${CHUNK}`,
        deps.mark('lyrics')
      );
      if (rows.length === 0) break;
      const sids = await sidsOf(rows.map((row) => ({ track: row.track_id })));
      db.transaction(() => {
        for (const row of rows) {
          const sid = sids.get(row.track_id);
          if (!sid) continue;
          const now: Record<string, string> = { source: row.source ?? 'lookup' };
          if (row.synced) now.synced = row.synced;
          if (row.plain) now.plain = row.plain;
          const held = log.latest('cache.lyrics', sid, undefined, true)?.v;
          if (JSON.stringify(held ?? null) === JSON.stringify(now)) continue;
          record('cache.lyrics', sid, now);
          count += 1;
        }
        deps.setMark('lyrics', rows[rows.length - 1]!.fetched_at);
      });
      await sleep(0);
    }
    return count;
  };

  /**
   * The words that arrived, kept for their song where they are the latest and
   * it is here; never over words read from the song's own file or a .lrc,
   * which are this phone's. Answers whether any were kept.
   */
  const applyLyrics = async (): Promise<boolean> => {
    const waiting = log.waiting(['cache.lyrics']);
    if (waiting.length === 0) return false;
    for (const entry of waiting) if (trackHere(entry.key) == null) await songHere(entry.key);
    // This phone's own first, so that what is written now is not taken for it.
    await logLyrics();
    let changed = false;
    db.transaction(() => {
      for (const entry of waiting) {
        if (!log.isLatest(entry)) {
          log.setApplied(entry);
          continue;
        }
        const track = trackHere(entry.key);
        if (track == null) continue;
        const own = db.all<{ source: string | null }>('SELECT source FROM track_lyrics WHERE track_id = ?', track)[0]?.source;
        if (own === 'file' || own === 'lrc') {
          log.setApplied(entry);
          continue;
        }
        const v = entry.v as { plain?: string; synced?: string; source?: string } | null;
        if (v == null) db.run('DELETE FROM track_lyrics WHERE track_id = ?', track);
        else
          db.run(
            `INSERT INTO track_lyrics (track_id, plain, synced, fetched_at, source) VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(track_id) DO UPDATE SET plain = excluded.plain, synced = excluded.synced,
               fetched_at = excluded.fetched_at, source = excluded.source, unreachable_at = NULL`,
            track,
            v.plain ?? null,
            v.synced ?? null,
            clockOf(entry).ms,
            v.source === 'manual' ? 'manual' : 'lookup'
          );
        db.run('DELETE FROM lyric_translations WHERE track_id = ?', track);
        changed = true;
        log.setApplied(entry);
      }
      // What was just kept is the computer's, already in the log: not to be read again as this phone's.
      const last = db.all<{ at: number | null }>('SELECT MAX(fetched_at) AS at FROM track_lyrics')[0]?.at ?? 0;
      deps.setMark('lyrics', Math.max(deps.mark('lyrics'), last));
    });
    return changed;
  };

  // ---- Files (§8): the songs this phone has, as the computer asks for them, and which file a sid is.

  /**
   * A page of the songs this phone has, for the computer to see which it
   * lacks (§8.1): every song with a file in the library, its tapes among
   * them marked as tapes (Kayra, 11 Dec: shown under Tapes), from item [from], each named by its sid (made now where it has none, its
   * `song.about` logged), its place under the library's root, its size and
   * length. Answers the page and where the next begins, or null at the end.
   */
  const songsPage = async (from: number): Promise<{ items: SongItem[]; next: number | null }> => {
    const rows = db
      .all<SongRow>(
        `SELECT track_id, title, artist, duration_sec, size, folder, filename FROM track_files
         WHERE filename IS NOT NULL ORDER BY CAST(track_id AS INTEGER), track_id`
      )
      .filter((row) => /^\d+$/.test(row.track_id) && fromRoot(row.folder ?? '') != null);
    const page = rows.slice(from, from + PAGE);
    const sids = await sidsOf(page.map((row) => ({ track: row.track_id, title: row.title ?? '', artist: row.artist })));
    const items = page.map((row) => ({
      sid: sids.get(row.track_id)!,
      path: [fromRoot(row.folder ?? ''), row.filename].filter(Boolean).join('/'),
      size: row.size ?? 0,
      dur_s: Math.round(row.duration_sec),
      title: row.title ?? row.filename ?? '',
      artist: row.artist,
      ...(deps.isTape(row.folder) ? { tape: true } : {}),
    }));
    return { items, next: from + PAGE < rows.length ? from + PAGE : null };
  };

  /**
   * Of the computer's songs, those this phone does not have (§8.1): not one
   * whose sid is a song here, nor one a song here matches by size and a
   * length within a second. Asked of the list the computer gives.
   */
  const lacking = (items: readonly SongItem[]): SongItem[] => {
    const bySize = new Map<number, number[]>();
    for (const row of db.all<{ size: number | null; duration_sec: number }>('SELECT size, duration_sec FROM track_files WHERE size IS NOT NULL'))
      bySize.set(row.size!, [...(bySize.get(row.size!) ?? []), row.duration_sec]);
    return items.filter((item) => {
      if (trackHere(item.sid) != null) return false;
      return !(bySize.get(item.size) ?? []).some((seconds) => Math.abs(seconds - item.dur_s) <= 1);
    });
  };

  /**
   * The covers somebody chose for songs here (an edit's own picture, the
   * app's copy), logged by their picture's hash where not as the log last
   * has them; a song here whose chosen cover went, back to its own, logged
   * so. Answers how many.
   */
  const logCovers = async (): Promise<number> => {
    const rows = db.all<{ track_id: string; artwork_url: string | null }>(`SELECT track_id, artwork_url FROM track_metadata WHERE status = 'manual'`);
    const pictures = await hashesOf(rows.map((row) => row.artwork_url));
    const sids = oneEach(await sidsOf(rows.filter((row) => row.artwork_url && pictures.has(row.artwork_url)).map((row) => ({ track: row.track_id }))));
    const tracksBySid = new Map<string, string>();
    for (const row of db.all<{ sid: string; track_id: string }>('SELECT sid, track_id FROM sync_songs WHERE track_id IS NOT NULL'))
      tracksBySid.set(row.sid, row.track_id);
    let count = 0;
    db.transaction(() => {
      const held = latestOf('song.cover');
      const chosen = new Set<string>();
      for (const row of rows) {
        const hash = row.artwork_url ? pictures.get(row.artwork_url) : undefined;
        const sid = sids.get(row.track_id);
        if (!hash || !sid) continue;
        chosen.add(sid);
        if ((held.get(sid) as { hash?: string } | null | undefined)?.hash === hash) continue;
        record('song.cover', sid, { hash });
        count += 1;
      }
      for (const [sid, value] of held) {
        if (value == null || chosen.has(followed(sid)) || tracksBySid.get(followed(sid)) == null) continue;
        // A cover of the computer's this phone has not got yet is no cover taken off here.
        const hash = (value as { hash?: string }).hash;
        if (hash && !pictureOf(hash)) continue;
        record('song.cover', sid, null);
        count += 1;
      }
    });
    return count;
  };

  /**
   * The covers that arrived, made the songs' where they are the latest, the
   * song is here and so is the picture; one whose picture is not here waits,
   * its hash among those to fetch. A cover of nobody's choosing (null) is the
   * song's own again. Answers whether any changed.
   */
  const applyCovers = async (): Promise<boolean> => {
    const waiting = log.waiting(['song.cover']);
    if (waiting.length === 0) return false;
    for (const entry of waiting) if (trackHere(entry.key) == null) await songHere(entry.key);
    let changed = false;
    db.transaction(() => {
      for (const entry of waiting) {
        if (!log.isLatest(entry)) {
          log.setApplied(entry);
          continue;
        }
        const track = trackHere(entry.key);
        if (track == null) continue;
        const hash = (entry.v as { hash?: string } | null)?.hash;
        const row = db.all<{ status: string; artwork_url: string | null }>('SELECT status, artwork_url FROM track_metadata WHERE track_id = ?', track)[0];
        if (!hash) {
          if (row?.status === 'manual' && row.artwork_url) {
            db.run('UPDATE track_metadata SET artwork_url = NULL, cover_removed_at = NULL WHERE track_id = ?', track);
            changed = true;
          }
          log.setApplied(entry);
          continue;
        }
        const picture = pictureOf(hash);
        if (!picture) {
          wanted.add(hash);
          continue;
        }
        if (row?.artwork_url !== picture || row.status !== 'manual') {
          if (row) db.run(`UPDATE track_metadata SET status = 'manual', source = 'manual', artwork_url = ?, cover_removed_at = NULL WHERE track_id = ?`, picture, track);
          else
            db.run(`INSERT INTO track_metadata (track_id, status, source, artwork_url, fetched_at) VALUES (?, 'manual', 'manual', ?, ?)`, track, picture, clockOf(entry).ms);
          changed = true;
        }
        log.setApplied(entry);
      }
    });
    return changed;
  };

  /*
    Covers a lookup found, shared (§5.2 `cache.lookup`, `sid/cover` = {hash};
    13 Dec, Kayra: a song's right cover on the phone, its video's picture on
    the computer). Those on a row no one edited, and those a record's cover
    search or a fill gave a song with no row (`shared_covers`), wherever they
    are the app's own pictures; an edit's cover goes as `song.cover`. Each
    said once, and again only where it changed, so that one that came from
    the computer is never said back.
  */
  const FOUND_COVER = '/cover';

  /**
   * The covers lookups found here, logged by their picture's hash where the
   * log does not already say so, under any sid the song has. Answers how many.
   *
   * Every row that wears one of the app's own pictures, edited or not, unless
   * that picture already went as the song's chosen cover (`song.cover`): a
   * song edited on the computer is a row edited here, its found cover kept
   * (13 Dec: the computer's own case went unsent). And the covers given to
   * songs with none in their row and none taken off (`shared_covers`). Each
   * song is known by all of its sids, the sids it is under here and those
   * joined to them (`song.alias`), so that a cover from the computer, said
   * under one sid of a pair, is not said back under the other; and by the sid
   * itself, for one made for a twin that is gone (25 Dec: said of the song
   * still here, looked for under the one gone, said again every time). And the
   * sleeves of downloads on songs that wear them (`bareSleeves`).
   */
  /**
   * The sleeves this phone's downloads kept, on songs that wear them: those
   * with no cover in their row or given them (`shared_covers`) and none taken
   * off, which is where the song shows its download's picture (16 Dec: two
   * songs downloaded on the computer had a cover there and none here; the
   * computer otherwise guesses the phone's from the video).
   */
  const bareSleeves = async (): Promise<{ track_id: string; artwork_url: string }[]> => {
    const sleeves = (await deps.downloadSleeves()).filter((sleeve) => sleeve.uri.startsWith('file://'));
    if (sleeves.length === 0) return [];
    const covered = new Set<string>();
    for (const row of db.all<{ track_id: string }>(
      `SELECT track_id FROM track_metadata WHERE cover_removed_at IS NOT NULL OR artwork_url LIKE 'file://%'
       UNION SELECT track_id FROM shared_covers WHERE artwork_url LIKE 'file://%'`
    ))
      covered.add(row.track_id);
    return sleeves.filter((sleeve) => !covered.has(sleeve.track)).map((sleeve) => ({ track_id: sleeve.track, artwork_url: sleeve.uri }));
  };

  const logFoundCovers = async (): Promise<number> => {
    const rows = [
      ...db.all<{ track_id: string; artwork_url: string }>(
        `SELECT track_id, artwork_url FROM track_metadata WHERE cover_removed_at IS NULL AND artwork_url LIKE 'file://%'`
      ),
      ...db.all<{ track_id: string; artwork_url: string }>(
        `SELECT s.track_id, s.artwork_url FROM shared_covers s
         WHERE s.artwork_url LIKE 'file://%'
           AND NOT EXISTS (SELECT 1 FROM track_metadata m WHERE m.track_id = s.track_id AND (m.cover_removed_at IS NOT NULL OR m.artwork_url LIKE 'file://%'))`
      ),
      ...(await bareSleeves()),
    ];
    if (rows.length === 0) return 0;
    const pictures = await hashesOf(rows.map((row) => row.artwork_url));
    const known = rows.filter((row) => pictures.has(row.artwork_url));
    const sids = oneEach(await sidsOf(known.map((row) => ({ track: row.track_id }))));
    // What the log already says of each song's cover, chosen or found, under whichever of its sids it was said.
    const tracksBySid = new Map<string, string>();
    for (const row of db.all<{ sid: string; track_id: string }>('SELECT sid, track_id FROM sync_songs WHERE track_id IS NOT NULL'))
      tracksBySid.set(row.sid, row.track_id);
    const trackOf = (sid: string) => tracksBySid.get(followed(sid)) ?? tracksBySid.get(sid) ?? null;
    const saidOf = (kind: string, suffix: string): Map<string, Set<string>> => {
      const said = new Map<string, Set<string>>();
      for (const [key, value] of latestOf(kind)) {
        if (!key.endsWith(suffix)) continue;
        const sid = key.slice(0, key.length - suffix.length);
        const hash = (value as { hash?: string } | null)?.hash;
        if (!hash) continue;
        for (const name of [trackOf(sid), followed(sid)]) if (name) said.set(name, (said.get(name) ?? new Set()).add(hash));
      }
      return said;
    };
    let count = 0;
    db.transaction(() => {
      const chosen = saidOf('song.cover', '');
      const found = saidOf('cache.lookup', FOUND_COVER);
      for (const row of known) {
        const sid = sids.get(row.track_id);
        const hash = pictures.get(row.artwork_url);
        if (!sid || !hash) continue;
        if ([chosen, found].some((said) => said.get(row.track_id)?.has(hash) || said.get(sid)?.has(hash))) continue;
        record('cache.lookup', sid + FOUND_COVER, { hash });
        found.set(row.track_id, (found.get(row.track_id) ?? new Set()).add(hash));
        count += 1;
      }
    });
    return count;
  };

  /**
   * The covers the computer's lookups found, worn here as a given cover
   * (`shared_covers`) by a song that has no picture of the app's own and has
   * not had its cover taken off; never written into its row, and so never
   * said back. One whose picture is not here waits, its hash among those to
   * fetch. What else a lookup found (`sid/<what>`) waits for a reader.
   * Answers whether any song's cover changed.
   */
  const applyFoundCovers = async (): Promise<boolean> => {
    const waiting = log.waiting(['cache.lookup']).filter((entry) => entry.key.endsWith(FOUND_COVER));
    if (waiting.length === 0) return false;
    const sidOf = (key: string) => key.slice(0, -FOUND_COVER.length);
    for (const entry of waiting) if (trackHere(sidOf(entry.key)) == null) await songHere(sidOf(entry.key));
    // This phone's own first, so that what is worn now is not taken for one found here.
    await logFoundCovers();
    let changed = false;
    db.transaction(() => {
      for (const entry of waiting) {
        if (!log.isLatest(entry)) {
          log.setApplied(entry);
          continue;
        }
        const track = trackHere(sidOf(entry.key));
        if (track == null) continue;
        const hash = (entry.v as { hash?: string } | null)?.hash;
        if (!hash) {
          log.setApplied(entry);
          continue;
        }
        const picture = pictureOf(hash);
        if (!picture) {
          wanted.add(hash);
          continue;
        }
        const own = db.all<{ artwork_url: string | null; cover_removed_at: number | null }>(
          'SELECT artwork_url, cover_removed_at FROM track_metadata WHERE track_id = ?',
          track
        )[0];
        if (own?.cover_removed_at == null && !own?.artwork_url?.startsWith('file://')) {
          const was = db.all<{ artwork_url: string }>('SELECT artwork_url FROM shared_covers WHERE track_id = ?', track)[0]?.artwork_url;
          if (was !== picture) {
            db.run(
              `INSERT INTO shared_covers (track_id, artwork_url, shared_at) VALUES (?, ?, ?)
               ON CONFLICT(track_id) DO UPDATE SET artwork_url = excluded.artwork_url, shared_at = excluded.shared_at`,
              track,
              picture,
              clockOf(entry).ms
            );
            changed = true;
          }
        }
        log.setApplied(entry);
      }
    });
    return changed;
  };

  /**
   * The songs and tapes [device] has named that came into its library after
   * the two met ([met]) and are not here (§8.2b): those to bring by
   * themselves. One its word carries no `added` for is never among them.
   */
  const newThere = (device: string, met: number): SongItem[] => {
    const latest = new Map<string, About>();
    for (const row of db.all<{ key: string; value: string | null }>(
      `SELECT key, value FROM sync_log WHERE kind = 'song.about' AND device = ? ORDER BY ms, counter`,
      device
    ))
      if (row.value) latest.set(row.key, JSON.parse(row.value) as About);
    const items: SongItem[] = [];
    for (const [sid, about] of latest) {
      if (about.added == null || about.added <= met || about.size == null || !about.path) continue;
      items.push({ sid, path: about.path, size: about.size, dur_s: about.dur_s ?? 0, title: about.title ?? '', artist: about.artist ?? null });
    }
    return lacking(items);
  };

  /**
   * The tapes folder of this phone's library, as it is named here (Tapes,
   * Kasetler…): the first folder under the root the tapes are in, or Tapes
   * where there is none yet (§8.1: a tape received goes into it).
   */
  const tapesFolder = (): string => {
    const counts = new Map<string, number>();
    for (const row of db.all<{ folder: string | null }>('SELECT DISTINCT folder FROM track_files')) {
      const under = fromRoot(row.folder ?? '');
      const first = under?.split('/')[0] ?? '';
      if ((TAPE_FOLDERS as readonly string[]).includes(first.toLowerCase())) counts.set(first, (counts.get(first) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Tapes';
  };

  return {
    log,
    newThere,
    /** The sids of [tracks] (songs here), named now where they have none. */
    sidsFor: async (tracks: readonly string[]): Promise<Map<string, string>> => sidsOf(tracks.map((track) => ({ track }))),
    /** What the computer's word on [sid] says of it, as a song to fetch; null where it has said nothing with a file. */
    itemOf(sid: string): SongItem | null {
      const about = log.latest('song.about', followed(sid))?.v as About | null;
      if (!about || about.size == null || !about.path) return null;
      return { sid: followed(sid), path: about.path, size: about.size, dur_s: about.dur_s ?? 0, title: about.title ?? '', artist: about.artist ?? null };
    },
    /**
     * The songs and tapes that came into this phone's library after [since]
     * (the two met) named, their `song.about` logged with when they came: so
     * that the computer brings them by itself (§8.2b) without waiting for them
     * to be played or put in a list. Answers how many were named.
     */
    async nameNew(since: number): Promise<number> {
      // And those named before their file was there, said again in full now that it is.
      const mended = await mendAbouts();
      const named = new Set(db.all<{ track_id: string }>('SELECT track_id FROM sync_songs WHERE track_id IS NOT NULL').map((row) => row.track_id));
      const fresh = db
        .all<{ track_id: string; folder: string | null }>('SELECT track_id, folder FROM track_files WHERE filename IS NOT NULL')
        .filter((row) => /^\d+$/.test(row.track_id) && !named.has(row.track_id) && (deps.addedOf(row.track_id) ?? 0) > since && fromRoot(row.folder ?? '') != null);
      if (fresh.length === 0) return mended;
      await sidsOf(fresh.map((row) => ({ track: row.track_id })));
      return fresh.length + mended;
    },
    /**
     * Where a song or tape from the computer goes under the library's root
     * (§8.1): at its path there; a tape in this phone's own tapes folder,
     * whatever the computer calls its own, and one under none put in it.
     */
    placeOf(item: SongItem): string {
      const parts = item.path.split('/').filter(Boolean);
      const first = parts[0]?.toLowerCase() ?? '';
      if (parts.length > 1 && (TAPE_FOLDERS as readonly string[]).includes(first)) return [tapesFolder(), ...parts.slice(1)].join('/');
      return item.tape ? [tapesFolder(), ...parts].join('/') : parts.join('/');
    },
    logCovers,
    applyCovers,
    logFoundCovers,
    applyFoundCovers,
    /** The pictures named by what arrived and not here, to be fetched; taken, so that each is asked for once. */
    picturesWanted(): string[] {
      const all = [...wanted].filter((hash) => !pictureOf(hash));
      wanted.clear();
      return all;
    },
    /** A picture fetched and kept at [uri]: the cover or list that waited for it is made real at the next turn. */
    pictureReceived(hash: string, uri: string) {
      db.transaction(() => bind('picture', hash, uri));
    },
    /** The app's own picture of [hash], for the computer to fetch; null where it is not here. */
    pictureOf,
    /** The hash of one of the app's own pictures, by its `file://` address (worked out once); null for any other. */
    hashOfPicture: async (uri: string | null): Promise<string | null> => (uri ? ((await hashesOf([uri])).get(uri) ?? null) : null),
    songsPage,
    lacking,
    /**
     * A song received from the computer and put in the library as [track]:
     * its sid is that song from now on, so that its listens, lists and hearts
     * that waited for it are made real at the next sync (§8.1).
     */
    received(item: SongItem, track: string) {
      db.run(
        'INSERT OR REPLACE INTO sync_songs (sid, track_id, size, dur_s, tail) VALUES (?, ?, ?, ?, NULL)',
        followed(item.sid),
        track,
        item.size,
        item.dur_s
      );
      misses.delete(followed(item.sid));
    },
    /** The song in the library a sid is here, for a file the computer asks for; null where it is no file here. */
    fileOf: (sid: string): string | null => {
      const track = trackHere(sid);
      return track && /^\d+$/.test(track) ? track : null;
    },
    joinKnown,
    mendTwice,
    logListening,
    logSettings,
    logLyrics,
    applyLyrics,
    logLists,
    applyLists,
    logAsideAndTags,
    applyAsideAndTags,
    logTrims,
    applyTrims,
    logTapes,
    applyTapes,
    logEdits,
    applyEdits,
    travels,

    /**
     * A group of settings shared again after it was kept apart (§5.2): the
     * latest held of each of its keys made this phone's, and one held of none
     * logged from here. Answers the keys whose value changed.
     */
    joinGroup(group: string): string[] {
      const changed: string[] = [];
      db.transaction(() => {
        for (const [key, mark] of Object.entries(deps.sharing)) {
          if (mark !== group) continue;
          const latest = log.latest('setting', key);
          if (!latest) {
            const now = deps.setting(key);
            if (now != null) record('setting', key, now);
          } else if (textOf(latest.v) !== deps.setting(key)) {
            deps.setSetting(key, textOf(latest.v));
            changed.push(key);
          }
        }
      });
      return changed;
    },

    /**
     * The settings that arrived, made this phone's where they are its latest
     * and travel; one kept apart, or local here, only kept. Answers the keys
     * whose value changed, for what shows them to be told.
     */
    applySettings(): string[] {
      const changed: string[] = [];
      const waiting = log.waiting(['setting']);
      if (waiting.length === 0) return changed;
      db.transaction(() => {
        for (const entry of waiting) {
          if (travels(entry.key) && log.isLatest(entry)) {
            const value = textOf(entry.v);
            if (value !== deps.setting(entry.key)) {
              deps.setSetting(entry.key, value);
              changed.push(entry.key);
            }
          }
          log.setApplied(entry);
        }
      });
      return changed;
    },

    /**
     * A batch from the computer kept, each new entry held to be made real by
     * [applyWaiting]; GAP where it would leave a hole, so that nothing of it
     * is taken.
     */
    take(batch: Entry[]): typeof GAP | number {
      const fresh = log.newIn(batch);
      if (fresh === GAP) return GAP;
      if (fresh.some((entry) => entry.k === 'song.alias')) aliases = null;
      db.transaction(() => {
        for (const entry of fresh) log.keep(entry, false);
      });
      for (const entry of batch) clock = seenTick(clock ?? log.latestClock(), clockOf(entry));
      return fresh.length;
    },

    /**
     * What arrived and is waiting, made real where this phase makes it real:
     * listens written into the history, where each song is here. A listen
     * already in the history (the same song, begun at the same moment) is
     * not written twice. Answers how many were written.
     */
    async applyWaiting(): Promise<number> {
      const waiting = log.waiting(['song.about', 'song.alias', ...LISTENS]);
      const hints = waiting.filter((entry) => entry.k === 'song.about' || entry.k === 'song.alias');
      if (hints.length > 0) db.transaction(() => hints.forEach((entry) => log.setApplied(entry)));
      const listens = waiting.filter((entry) => LISTENS.includes(entry.k));
      const places = new Map<string, Found>();
      for (const entry of listens) if (!places.has(entry.key)) places.set(entry.key, await songHere(entry.key));
      let written = 0;
      // Everything of this phone's own written before these, so that what is written now is not taken for it.
      await logListening();
      db.transaction(() => {
        for (const entry of listens) {
          const found = places.get(entry.key);
          if (!found) continue;
          const v = entry.v as { at?: number; heard?: number; after?: number; done?: boolean; source?: string };
          const at = v.at ?? 0;
          if (entry.k === 'play') {
            const there = db.all('SELECT 1 FROM plays WHERE track_id = ? AND started_at = ? LIMIT 1', found.track, at).length > 0;
            if (!there) {
              db.run(
                `INSERT INTO plays (track_id, title, artist, filename, started_at, seconds_played, completed, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                found.track,
                found.named.title,
                found.named.artist,
                found.named.filename,
                at,
                (v.heard ?? 0) / 1000,
                v.done ? 1 : 0,
                v.source ?? null
              );
              written += 1;
            }
          } else if (entry.k === 'skip' && !found.track.startsWith('absent:')) {
            db.run(
              `INSERT INTO skips (track_id, title, artist, started_at, seconds_played, duration_sec) VALUES (?, ?, ?, ?, ?, ?)`,
              found.track,
              found.named.title,
              found.named.artist,
              at,
              (v.after ?? 0) / 1000,
              playedSec(found.named.durationSec ?? 0, trimHeld(found.track))
            );
          } else if (entry.k === 'tape.listen' && !found.track.startsWith('absent:')) {
            db.run(`INSERT INTO tape_listens (track_id, started_at, seconds_played) VALUES (?, ?, ?)`, found.track, at, (v.heard ?? 0) / 1000);
          } else if (entry.k === 'tape.listen' && (log.latest('song.about', followed(entry.key))?.v as About | null)?.size != null) {
            // A tape the computer has as a file: its listen waits for it to be fetched (§5.2), not let go of as a skip is.
            continue;
          }
          log.setApplied(entry);
        }
        // What was just written is the computer's, already in the log: not to be read again as this phone's.
        for (const [what, table] of [['plays', 'plays'], ['skips', 'skips'], ['tapes', 'tape_listens']] as const) {
          const last = db.all<{ id: number | null }>(`SELECT MAX(id) AS id FROM ${table}`)[0]?.id ?? 0;
          deps.setMark(what, Math.max(deps.mark(what), last));
        }
      });
      return written;
    },
  };
}

export type SyncStore = ReturnType<typeof syncStore>;
