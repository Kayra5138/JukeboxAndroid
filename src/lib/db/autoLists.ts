import { db } from './index.ts';
import { rangeOf } from '../stats/period.ts';
import { jobsNow } from '../youtube/watch.ts';

/**
 * Lists nobody made, read out of what has actually been listened to.
 *
 * They are queries rather than rows: there is nothing to keep in step, nothing
 * to go stale, and no way for one to disagree with the history it came from.
 * The cost is that they cannot be reordered or pruned — which is right, since
 * they are not anybody's choices. A list you want to edit is a list you should
 * have made.
 */
export type AutoListId =
  | 'mostPlayed'
  | 'recentlyPlayed'
  | 'recentlyFound'
  | 'neverPlayed'
  | 'forgotten'
  | 'skipped'
  | 'thisHour'
  | 'morning'
  | 'evening'
  | 'night'
  | 'weekend'
  | 'recentlyAdded'
  | 'downloaded'
  | 'lastYearThisMonth'
  | 'thisYear'
  | 'notLately'
  | 'neverSkipped'
  | 'heardOnce'
  | 'lovedRarely';

/**
 * In the order they are shown.
 *
 * What each is called, and the line under its name, are `lists.auto` in the
 * string tables under these same ids: Most played, New this month, Forgotten,
 * Skipped most.
 */
export const AUTO_LISTS: readonly AutoListId[] = [
  // What is played most and last, and what is new.
  'mostPlayed',
  'recentlyPlayed',
  'recentlyFound',
  'recentlyAdded',
  'downloaded',
  // By the time: this hour, the part of the day, the weekend.
  'thisHour',
  'morning',
  'evening',
  'night',
  'weekend',
  // Looking back.
  'thisYear',
  'lastYearThisMonth',
  'notLately',
  'forgotten',
  // How things are listened to.
  'neverPlayed',
  'neverSkipped',
  'heardOnce',
  'lovedRarely',
  'skipped',
];

/** Long enough that not hearing something is a lapse rather than a gap. */
const FORGOTTEN_AFTER_MONTHS = 6;

/** Below this, not playing something for six months is not much of a story. */
const FORGOTTEN_MINIMUM_PLAYS = 5;

/** Past this a list stops being a list and starts being the library again. */
const LIMIT = 100;

export function autoListTrackIds(
  id: AutoListId,
  now: number,
  /**
   * The songs of the library, for the one list that is made of what the
   * history has not got: the history knows only what was played. Without
   * it that list is empty. The tapes are left out by whoever passes it.
   */
  library: readonly { id: string }[] = []
): string[] {
  switch (id) {
    case 'thisHour': {
      // The hour it is now and the one either side, in the phone's own time, over the last few months.
      const hour = new Date(now).getHours();
      const hours = [hour - 1, hour, hour + 1].map((at) => ((at + 24) % 24).toString().padStart(2, '0'));
      return byHours(hours, now);
    }
    case 'morning':
      return byHours(range(5, 11), now);
    case 'evening':
      return byHours(range(17, 21), now);
    case 'night':
      return byHours([...range(22, 23), ...range(0, 4)], now);

    case 'weekend':
      // Saturday and Sunday, in the phone's own time; SQLite numbers the days from Sunday, nought.
      return ids(
        `SELECT track_id FROM plays
         WHERE started_at >= ? AND strftime('%w', started_at / 1000, 'unixepoch', 'localtime') IN ('0', '6')
         GROUP BY track_id
         ORDER BY COUNT(*) DESC, MAX(started_at) DESC
         LIMIT ?`,
        now - RECENT_MS,
        LIMIT
      );

    case 'recentlyAdded':
      // Newest first, by the number the phone gave each file as it came, which goes up as files are added.
      return library
        .map((track) => track.id)
        .sort((a, b) => (Number(b) || 0) - (Number(a) || 0))
        .slice(0, LIMIT);

    case 'downloaded': {
      // What came in by a download, from YouTube or Discover, newest first: the jobs as the downloads last read them.
      const jobs = jobsNow()?.jobs ?? [];
      const seen = new Set<string>();
      const out: string[] = [];
      for (const job of [...jobs].reverse()) {
        if (job.status !== 'done' || job.hold || !job.trackId || seen.has(job.trackId)) continue;
        seen.add(job.trackId);
        out.push(job.trackId);
        if (out.length >= LIMIT) break;
      }
      return out;
    }

    case 'thisYear':
      return ids(
        `SELECT track_id FROM plays
         WHERE started_at >= ?
         GROUP BY track_id
         ORDER BY COUNT(*) DESC, SUM(seconds_played) DESC
         LIMIT ?`,
        new Date(new Date(now).getFullYear(), 0, 1).getTime(),
        LIMIT
      );

    case 'lastYearThisMonth': {
      // The same month a year ago, by the calendar.
      const date = new Date(now);
      const from = new Date(date.getFullYear() - 1, date.getMonth(), 1).getTime();
      const to = new Date(date.getFullYear() - 1, date.getMonth() + 1, 1).getTime();
      return ids(
        `SELECT track_id FROM plays
         WHERE started_at >= ? AND started_at < ?
         GROUP BY track_id
         ORDER BY COUNT(*) DESC, MAX(started_at) DESC
         LIMIT ?`,
        from,
        to,
        LIMIT
      );
    }

    case 'notLately':
      // Played often, last a month to half a year ago: what has dropped away lately, before it is forgotten.
      return ids(
        `SELECT track_id FROM plays
         GROUP BY track_id
         HAVING COUNT(*) >= ? AND MAX(started_at) < ? AND MAX(started_at) >= ?
         ORDER BY COUNT(*) DESC
         LIMIT ?`,
        NOT_LATELY_MINIMUM_PLAYS,
        monthsBefore(now, 1),
        monthsBefore(now, FORGOTTEN_AFTER_MONTHS),
        LIMIT
      );

    case 'neverSkipped':
      // Heard a few times at least, and never once passed over.
      return ids(
        `SELECT track_id FROM plays
         WHERE track_id NOT IN (SELECT track_id FROM skips)
         GROUP BY track_id
         HAVING COUNT(*) >= ?
         ORDER BY COUNT(*) DESC
         LIMIT ?`,
        NEVER_SKIPPED_AT_LEAST,
        LIMIT
      );

    case 'heardOnce':
      // Once, and not again: the last of them first, the likeliest to be remembered.
      return ids(
        `SELECT track_id FROM plays
         GROUP BY track_id
         HAVING COUNT(*) = 1
         ORDER BY MAX(started_at) DESC
         LIMIT ?`,
        LIMIT
      );

    case 'lovedRarely':
      // In Favorites, and played twice at most: the least played first.
      return ids(
        `SELECT t.track_id AS track_id FROM playlist_tracks t
         JOIN playlists p ON p.id = t.playlist_id AND p.kind = 'favorites'
         LEFT JOIN plays l ON l.track_id = t.track_id
         GROUP BY t.track_id
         HAVING COUNT(l.id) <= ?
         ORDER BY COUNT(l.id) ASC, MIN(t.position) ASC
         LIMIT ?`,
        LOVED_RARELY_AT_MOST,
        LIMIT
      );

    case 'recentlyPlayed':
      // The last listens, each song once, at the time it was last heard.
      return ids(
        `SELECT track_id FROM plays
         GROUP BY track_id
         ORDER BY MAX(started_at) DESC
         LIMIT ?`,
        LIMIT
      );

    case 'neverPlayed': {
      /*
        Newest first, by the number the phone gave each file as it came,
        which goes up as files are added: what came in lately and has not
        been put on yet is the most likely to be wanted.
      */
      const played = new Set(ids(`SELECT DISTINCT track_id FROM plays`));
      return library
        .filter((track) => !played.has(track.id))
        .map((track) => track.id)
        .sort((a, b) => (Number(b) || 0) - (Number(a) || 0))
        .slice(0, LIMIT);
    }

    case 'mostPlayed':
      return ids(
        `SELECT track_id FROM plays
         GROUP BY track_id
         ORDER BY COUNT(*) DESC, SUM(seconds_played) DESC
         LIMIT ?`,
        LIMIT
      );

    case 'recentlyFound':
      // Judged by the first time a track was ever played, not the last: this
      // is what turned up this month, not what happened to be on this month.
      return ids(
        `SELECT track_id FROM plays
         GROUP BY track_id
         HAVING MIN(started_at) >= ?
         ORDER BY MIN(started_at) DESC
         LIMIT ?`,
        rangeOf('month', now).since,
        LIMIT
      );

    case 'forgotten':
      return ids(
        `SELECT track_id FROM plays
         GROUP BY track_id
         HAVING COUNT(*) >= ? AND MAX(started_at) < ?
         ORDER BY COUNT(*) DESC
         LIMIT ?`,
        FORGOTTEN_MINIMUM_PLAYS,
        monthsBefore(now, FORGOTTEN_AFTER_MONTHS),
        LIMIT
      );

    case 'skipped':
      /*
        Twice, at least. Pressing next once can mean nothing more than being
        in the wrong mood, and a list of every track that ever happened to be
        skipped is most of the library — which is to say, not a list.

        Ordered by how often, then by how soon: of two tracks each walked out
        on five times, the one never heard past the opening bar is the one the
        list is really about.
      */
      return ids(
        `SELECT track_id FROM skips
         GROUP BY track_id
         HAVING COUNT(*) >= ?
         ORDER BY COUNT(*) DESC, AVG(seconds_played) ASC
         LIMIT ?`,
        SKIPPED_AT_LEAST,
        LIMIT
      );
  }
}

/** Below this, pressing next is a mood rather than an opinion. */
const SKIPPED_AT_LEAST = 2;

/** How far back the lists by the time of day and of the week look: a few months, so that what is played now counts. */
const RECENT_MS = 90 * 24 * 60 * 60 * 1000;

/** How often a song is to have been played to have dropped away lately, rather than to have been tried once. */
const NOT_LATELY_MINIMUM_PLAYS = 3;

/** How often a song is to have been heard to have been heard through every time. */
const NEVER_SKIPPED_AT_LEAST = 3;

/** How often, at most, a favourite has been played to be one played rarely. */
const LOVED_RARELY_AT_MOST = 2;

/** The hours from [from] to [to], both in, as SQLite writes them. */
function range(from: number, to: number): string[] {
  return Array.from({ length: to - from + 1 }, (_unused, at) => String(from + at).padStart(2, '0'));
}

/** What is played most in [hours] of the day, in the phone's own time, over the last few months. */
function byHours(hours: readonly string[], now: number): string[] {
  return ids(
    `SELECT track_id FROM plays
     WHERE started_at >= ? AND strftime('%H', started_at / 1000, 'unixepoch', 'localtime') IN (${hours.map(() => '?').join(',')})
     GROUP BY track_id
     ORDER BY COUNT(*) DESC, MAX(started_at) DESC
     LIMIT ?`,
    now - RECENT_MS,
    ...hours,
    LIMIT
  );
}

/**
 * [months] before [now], by the calendar rather than by arithmetic.
 *
 * Six months is not a hundred and eighty days, and the difference shows up as
 * a list that quietly changes what it means depending on which months it
 * happens to be spanning.
 */
function monthsBefore(now: number, months: number): number {
  const date = new Date(now);
  date.setMonth(date.getMonth() - months);
  return +date;
}

function ids(sql: string, ...parameters: (string | number)[]): string[] {
  return db()
    .getAllSync<{ track_id: string }>(sql, ...parameters)
    .map((row) => row.track_id);
}
