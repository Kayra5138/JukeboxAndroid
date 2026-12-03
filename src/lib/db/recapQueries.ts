import { db } from './index.ts';
import { leavingOut } from './history.ts';
import type { CreditFirst, HeardPlay } from '../stats/recapMore.ts';
import type { Range } from '../stats/period.ts';

/*
  What the recap's later cards are read from (2 Dec, Kayra): the first song,
  the obsession, the new faces, the album, the months and the listening type.
  The database only hands the rows over; every one of those is worked out in
  `stats/recapMore.ts`, where local days and months and who a credit names can
  be checked without a phone.
*/

/**
 * Every listen of [range] with its track, in the order they began, the
 * listens of [skip] left out as the recap's other readings leave them
 * (`leavingOut`). One row a listen, which for a year is some thousands: the
 * statistics already read that many for the hours, and these carry only the
 * few columns the cards ask about.
 */
export function heardIn(range: Range, skip?: readonly string[]): Promise<HeardPlay[]> {
  const out = leavingOut(skip);
  return db().getAllAsync<HeardPlay>(
    `SELECT track_id AS id, started_at AS at, seconds_played AS seconds, completed, title, artist
     FROM plays WHERE started_at >= ? AND started_at < ?${out.sql}
     ORDER BY started_at, id`,
    range.since,
    range.until,
    ...out.values
  );
}

/**
 * When each credit, with the title it was heard under, was first listened to
 * at all, over the whole history: who an artist is depends on the title as
 * well as the credit (`creditReader`), so the names are found from these
 * rather than in SQL. One row a song, not a listen.
 */
export function firstHeardByCredit(skip?: readonly string[]): Promise<CreditFirst[]> {
  const out = leavingOut(skip);
  return db().getAllAsync<CreditFirst>(
    `SELECT artist, title, MIN(started_at) AS first
     FROM plays WHERE artist IS NOT NULL${out.sql}
     GROUP BY artist, title`,
    ...out.values
  );
}
