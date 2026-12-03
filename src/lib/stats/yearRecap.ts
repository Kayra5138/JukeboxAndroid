import type { Which } from './period.ts';

/**
 * The first day of December from which the year's recap is offered: the
 * first, between YouTube Music's at the end of November and Spotify's in the
 * first days of December (2 Dec, Kayra). The recap is worked out to the day
 * it is opened, so offering it early leaves out nothing of the year.
 */
const FROM_DAY = 1;

/**
 * Whether the year's recap is to be offered now, and which year's (2 Dec,
 * Kayra): from the first of December to the end of the year this year's, and
 * through January the year just gone, so that whoever opens the app after
 * New Year's Day is offered it as well. Once a year: [offeredFor] is the year
 * last offered, answered or put away.
 */
export function yearRecapDue(now: Date, offeredFor: number | null): { year: number; which: Which } | null {
  const month = now.getMonth();
  const due =
    month === 11 && now.getDate() >= FROM_DAY
      ? { year: now.getFullYear(), which: 'this' as const }
      : month === 0
        ? { year: now.getFullYear() - 1, which: 'last' as const }
        : null;
  return due && due.year !== offeredFor ? due : null;
}
