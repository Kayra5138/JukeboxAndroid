import { laterOf, localTick, readHlc, writeHlc, ZERO, type Hlc } from './hlc.ts';

/**
 * The change log (docs/sync-protocol.md §5, §6): every change a device makes
 * is an entry (device, sequence, clock, kind, key, value), kept in `sync_log`
 * beside the highest sequence held of each device (`sync_seen`, the vector a
 * `have` sends). Entries are passed on as they are, third devices' too; what
 * one means is decided where it is applied. The same rules as the desktop's
 * `log.rs`, so that the two keep one log between them.
 */

/** One change, as it travels (§5.1). [v] null is a tombstone: the thing was deleted. */
export type Entry = { d: string; s: number; c: string; k: string; key: string; v: unknown };

/** The highest seq held of each device. */
export type Vector = Record<string, number>;

/** The kinds every entry of which is kept: nothing supersedes a play. */
export const APPENDED = ['play', 'skip', 'tape.listen'];

/** What the log asks of the database: the app's own, or a test's. */
export type SyncDb = {
  all<T>(sql: string, ...params: (string | number | null)[]): T[];
  run(sql: string, ...params: (string | number | null)[]): void;
  /** Everything in [work] or none of it. */
  transaction(work: () => void): void;
};

type Row = { device: string; seq: number; ms: number; counter: number; kind: string; key: string; value: string | null };

const COLUMNS = 'device, seq, ms, counter, kind, key, value';

function entryOf(row: Row): Entry {
  let v: unknown = null;
  if (row.value != null) {
    try {
      v = JSON.parse(row.value);
    } catch {
      v = null;
    }
  }
  return { d: row.device, s: row.seq, c: writeHlc({ ms: row.ms, counter: row.counter }), k: row.kind, key: row.key, v };
}

export function clockOf(entry: Entry): Hlc {
  return readHlc(entry.c) ?? ZERO;
}

/** A batch with a gap in a device's sequence: nothing of it is taken (§10). */
export const GAP = 'gap';

export function syncLog(db: SyncDb) {
  const vector = (): Vector => {
    const out: Vector = {};
    for (const row of db.all<{ device: string; seq: number }>('SELECT device, seq FROM sync_seen')) out[row.device] = row.seq;
    return out;
  };

  const insert = (entry: Entry, applied: boolean) => {
    const clock = clockOf(entry);
    db.run(
      `INSERT OR IGNORE INTO sync_log (device, seq, ms, counter, kind, key, value, applied) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      entry.d,
      entry.s,
      clock.ms,
      clock.counter,
      entry.k,
      entry.key,
      entry.v == null ? null : JSON.stringify(entry.v),
      applied ? 1 : 0
    );
  };

  const raiseSeen = (device: string, seq: number) => {
    db.run(
      `INSERT INTO sync_seen (device, seq) VALUES (?, ?) ON CONFLICT(device) DO UPDATE SET seq = max(seq, excluded.seq)`,
      device,
      seq
    );
  };

  /*
    The latest entry held for (kind, key); with [seen], the latest this device
    has made or taken in, leaving out what arrived and waits: what a change
    here is told by, so that a value come from the other device and not yet
    made real is not taken for one made here.
  */
  const latest = (kind: string, key: string, except?: { d: string; s: number }, seen = false): Entry | null => {
    const rows = db.all<Row>(
      `SELECT ${COLUMNS} FROM sync_log WHERE kind = ? AND key = ? AND NOT (device = ? AND seq = ?)${seen ? ' AND applied = 1' : ''}
       ORDER BY ms DESC, counter DESC, device DESC LIMIT 1`,
      kind,
      key,
      except?.d ?? '',
      except?.s ?? -1
    );
    return rows[0] ? entryOf(rows[0]) : null;
  };

  return {
    vector,

    /** The latest clock held, which this device's clock starts from. */
    latestClock(): Hlc {
      const row = db.all<{ ms: number; counter: number }>('SELECT ms, counter FROM sync_log ORDER BY ms DESC, counter DESC LIMIT 1')[0];
      return row ? { ms: row.ms, counter: row.counter } : ZERO;
    },

    /**
     * A change made here logged: the next seq of [me], the clock stepped on
     * from [clock] at [now]. Already made real, so applied. Answers the entry
     * and the clock to go on from.
     */
    record(me: string, clock: Hlc, now: number, kind: string, key: string, value: unknown): { entry: Entry; clock: Hlc } {
      const seq = (vector()[me] ?? 0) + 1;
      const next = localTick(clock, now);
      const entry: Entry = { d: me, s: seq, c: writeHlc(next), k: kind, key, v: value ?? null };
      insert(entry, true);
      raiseSeen(me, seq);
      return { entry, clock: next };
    },

    /** What [theirs] lacks of what is held, oldest first, at most [most]. */
    missing(theirs: Vector, most: number): Entry[] {
      const out: Entry[] = [];
      for (const [device, held] of Object.entries(vector())) {
        const had = theirs[device] ?? 0;
        if (held > had)
          out.push(...db.all<Row>(`SELECT ${COLUMNS} FROM sync_log WHERE device = ? AND seq > ? ORDER BY seq`, device, had).map(entryOf));
      }
      // Oldest first; within a device its clock grows with its seq, so each device's entries stay in order, which the receiver's gap rule needs.
      out.sort((a, b) => laterOf({ clock: clockOf(a), device: a.d }, { clock: clockOf(b), device: b.d }) || a.s - b.s);
      return out.slice(0, most);
    },

    /** The entries of [batch] that are new here, in each device's order; GAP if any device's would leave a hole after what is held. */
    newIn(batch: Entry[]): Entry[] | typeof GAP {
      const seen = vector();
      const byDevice = new Map<string, Entry[]>();
      for (const entry of batch) byDevice.set(entry.d, [...(byDevice.get(entry.d) ?? []), entry]);
      const fresh: Entry[] = [];
      for (const [device, entries] of byDevice) {
        entries.sort((a, b) => a.s - b.s);
        let next = (seen[device] ?? 0) + 1;
        for (const entry of entries) {
          if (entry.s < next) continue;
          if (entry.s !== next) return GAP;
          fresh.push(entry);
          next += 1;
        }
      }
      return fresh;
    },

    /** [entry] received and kept, and whether it was made real; its device's seq raised. */
    keep(entry: Entry, applied: boolean) {
      insert(entry, applied);
      raiseSeen(entry.d, entry.s);
    },

    latest,

    /** Whether [entry] is the state of its (kind, key): later than every other entry held for it. */
    isLatest(entry: Entry): boolean {
      const other = latest(entry.k, entry.key, entry);
      return !other || laterOf({ clock: clockOf(entry), device: entry.d }, { clock: clockOf(other), device: other.d }) > 0;
    },

    /** The entries held but not yet made real, oldest first; only those of [kinds] where given, so that the rest are not read. */
    waiting(kinds?: readonly string[]): Entry[] {
      if (!kinds) return db.all<Row>(`SELECT ${COLUMNS} FROM sync_log WHERE applied = 0 ORDER BY ms, counter, device`).map(entryOf);
      return db
        .all<Row>(
          `SELECT ${COLUMNS} FROM sync_log WHERE applied = 0 AND kind IN (SELECT value FROM json_each(?)) ORDER BY ms, counter, device`,
          JSON.stringify(kinds)
        )
        .map(entryOf);
    },

    setApplied(entry: Entry) {
      db.run('UPDATE sync_log SET applied = 1 WHERE device = ? AND seq = ?', entry.d, entry.s);
    },

    /**
     * Drops what every paired device has acknowledged ([acked], the least of
     * their vectors) and a later entry for the same (kind, key) supersedes.
     * Plays, skips and tape listens are never dropped.
     */
    compact(acked: Vector) {
      for (const [device, seq] of Object.entries(acked)) {
        db.run(
          `DELETE FROM sync_log AS old WHERE device = ? AND seq <= ? AND kind NOT IN ('play', 'skip', 'tape.listen')
           AND EXISTS (SELECT 1 FROM sync_log AS new WHERE new.kind = old.kind AND new.key = old.key
             AND (new.ms > old.ms OR (new.ms = old.ms AND (new.counter > old.counter
               OR (new.counter = old.counter AND new.device > old.device)))))`,
          device,
          seq
        );
      }
    },
  };
}

export type SyncLog = ReturnType<typeof syncLog>;

