import { mix } from '../theme/colour.ts';
import { legibleStop } from './cardPalette.ts';
import type { Listen, PeriodId, Range } from './period.ts';
import type { ReportCard } from './report.ts';

/*
  What a recap card is drawn on, under its writing (3 Dec, Kayra chose the
  stripes; the cover's colours as a mesh, Cover glass's night sky, were
  tried and taken out the same day, too like the gradient to tell apart):
  the card's colours as a gradient, as it always was; over it, the grooves
  of a great record, the period as a sound wave, large shapes, or a halftone
  screen of dots, drawn by the phone (`GroundView.kt`; chosen the same day);
  the period as stripes, one band to a week, lighter the more was
  listened to that week, as the warming stripes draw a century of heat; or
  the cover out of focus. The cards with a ground of their own (the opening's
  wall, the songs' poster, the bright fields of the figures and the last
  card) keep it whatever is chosen (`hasOwnGround`, drawn by `CardGround`).

  Every colour laid under the writing is put through the cards' one rule
  (`legibleStop`): a cover can be as light as it likes, and a busy week as
  bright, and the white writing over them still has to be read.

  Nothing here knows about React, so it can be tested.
*/

/** The grounds a card can be drawn on, as the recap's page offers them. */
export const GROUNDS = ['gradient', 'stripes', 'grooves', 'wave', 'shapes', 'dots', 'blurred'] as const;
export type Ground = (typeof GROUNDS)[number];

/**
 * Whether [card] is drawn on a ground of its own, which the chosen one does
 * not take the place of: the opening's wall of covers, the songs' leader as
 * a poster, the bright fields of the figures and the last card. Every other
 * card, and any card yet to be made, takes the chosen ground.
 */
export function hasOwnGround(card: ReportCard): boolean {
  return card.kind === 'opening' || card.kind === 'numbers' || card.kind === 'closing' || (card.kind === 'ranking' && card.of === 'tracks');
}

/** How far the busiest stripe goes from the card's darkest colour to its middle one. */
const STRIPE_REACH = 0.75;

/** How wide a stripe is: an hour, a day, a week, a month. */
export type Stripe = 'hour' | 'day' | 'week' | 'month';

/**
 * How wide each stripe of [period] is: a week of a year, which is the warming
 * stripes' own count of fifty-odd; a day of a week or a month, which in weeks
 * would be four or five bands and no picture; an hour of a day; and a month
 * of all time, which can be years.
 */
export function stripeOf(period: PeriodId): Stripe {
  switch (period) {
    case 'day':
      return 'hour';
    case 'week':
    case 'month':
      return 'day';
    case 'year':
      return 'week';
    case 'all':
      return 'month';
  }
}

/** Where the stripe holding [at] begins, on the phone's own calendar. */
function stripeStart(at: number, stripe: Stripe): Date {
  const date = new Date(at);
  if (stripe === 'month') return new Date(date.getFullYear(), date.getMonth(), 1);
  date.setMinutes(0, 0, 0);
  if (stripe === 'hour') return date;
  date.setHours(0);
  // A week from its Monday, as the statistics count one (`period.ts`).
  if (stripe === 'week') date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date;
}

/** The stripe after the one beginning at [from]: moved on the calendar, so a day of a clock change is still a day. */
function nextStripe(from: Date, stripe: Stripe): Date {
  const next = new Date(from);
  if (stripe === 'hour') next.setHours(next.getHours() + 1);
  else if (stripe === 'day') next.setDate(next.getDate() + 1);
  else if (stripe === 'week') next.setDate(next.getDate() + 7);
  else next.setMonth(next.getMonth() + 1);
  return next;
}

/**
 * The seconds listened in each stripe of [range], first to last: a stripe
 * for every [stripe] from the one the range begins in to the one [now] is in,
 * or the range's end where that is sooner, so that the rest of a period still
 * going is not drawn as time nobody listened. All time, which has no
 * beginning, begins with the first listen. Empty where nothing was listened to.
 */
export function listeningStripes(listens: readonly Listen[], range: Range, stripe: Stripe, now: number): number[] {
  if (listens.length === 0) return [];
  let first = Infinity;
  for (const listen of listens) first = Math.min(first, listen.at);
  const since = range.since > 0 ? range.since : first;
  // The range's end is the first moment past it; now is a moment still in it.
  const end = Math.min(range.until, now + 1);
  const starts: number[] = [];
  for (let at = stripeStart(since, stripe); +at < end; at = nextStripe(at, stripe)) starts.push(+at);
  if (starts.length === 0) return [];
  const seconds = starts.map(() => 0);
  for (const listen of listens) {
    if (listen.at < starts[0]! || listen.at >= end) continue;
    // The last stripe that begins at or before it.
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (starts[middle]! <= listen.at) low = middle;
      else high = middle - 1;
    }
    seconds[low]! +=Math.max(0, listen.seconds);
  }
  return seconds;
}

/**
 * The colour of each stripe, from the card's darkest colour for a stripe
 * nothing was listened in to its middle one for the most listened to, each
 * made one the writing reads on. As the square root of the share of the
 * most, so that the ordinary weeks are told apart and not all dark under one
 * busy one.
 */
export function stripeColours(seconds: readonly number[], stops: readonly [string, string, string]): string[] {
  let most = 0;
  for (const each of seconds) most = Math.max(most, each);
  // From the card's darkest to most of the way to its middle colour: the whole way, the stripes stood out from each other harder than a ground should (3 Dec, Kayra).
  return seconds.map((each) => legibleStop(mix(stops[0], stops[1], STRIPE_REACH * (most > 0 ? Math.sqrt(Math.max(0, each) / most) : 0))));
}
