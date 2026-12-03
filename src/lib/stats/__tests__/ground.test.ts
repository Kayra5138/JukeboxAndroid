import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CARD_PALETTES, readableUnder } from '../cardPalette.ts';
import { hasOwnGround, listeningStripes, stripeColours, stripeOf } from '../ground.ts';
import { ALL_TIME, rangeOf, type Listen } from '../period.ts';
import type { ReportCard } from '../report.ts';

const listen = (at: Date, seconds: number): Listen => ({ at: +at, seconds, completed: 1 });

describe('the stripes of a period', () => {
  it('are weeks of a year, days of a week or a month, hours of a day and months of all time', () => {
    assert.equal(stripeOf('year'), 'week');
    assert.equal(stripeOf('week'), 'day');
    assert.equal(stripeOf('month'), 'day');
    assert.equal(stripeOf('day'), 'hour');
    assert.equal(stripeOf('all'), 'month');
  });

  it('count a week from its Monday, and stop at now', () => {
    const now = +new Date(2026, 11, 3, 12);
    const year = rangeOf('year', now);
    const stripes = listeningStripes(
      [listen(new Date(2026, 0, 1, 10), 600), listen(new Date(2026, 0, 4, 23, 30), 60), listen(new Date(2026, 0, 5, 0, 30), 120)],
      year,
      'week',
      now
    );
    // The 1st of January 2026 is a Thursday: its week began on Monday the 29th of December.
    // To the week of the 3rd of December: forty-nine weeks.
    assert.equal(stripes.length, 49);
    assert.equal(stripes[0], 660);
    assert.equal(stripes[1], 120);
    assert.ok(stripes.slice(2).every((seconds) => seconds === 0));
  });

  it('split days at local midnight', () => {
    const now = +new Date(2026, 11, 10, 12);
    const week = rangeOf('week', now, 'last');
    const stripes = listeningStripes(
      [listen(new Date(2026, 11, 1, 23, 59), 30), listen(new Date(2026, 11, 2, 0, 1), 45), listen(new Date(2026, 11, 6, 22), 10), listen(new Date(2026, 11, 7, 1), 99)],
      week,
      'day',
      now
    );
    assert.deepEqual(stripes, [0, 30, 45, 0, 0, 0, 10]);
  });

  it('begin all time with the first listen, a month to a stripe', () => {
    const now = +new Date(2026, 11, 3);
    const stripes = listeningStripes([listen(new Date(2026, 9, 20), 100), listen(new Date(2026, 11, 1), 50)], ALL_TIME, 'month', now);
    assert.deepEqual(stripes, [100, 0, 50]);
  });

  it('are none with nothing listened to', () => {
    assert.deepEqual(listeningStripes([], ALL_TIME, 'month', Date.now()), []);
  });
});

describe('the colours of the stripes', () => {
  const stops = CARD_PALETTES.artists;

  it('run from the darkest colour for nothing most of the way to the middle one for the most', () => {
    const colours = stripeColours([0, 25, 100], stops);
    assert.equal(colours[0], stops[0].toLowerCase());
    assert.notEqual(colours[2], stops[1].toLowerCase());
    assert.notEqual(colours[2], colours[0]);
    assert.notEqual(colours[1], colours[0]);
    assert.notEqual(colours[1], colours[2]);
  });

  it('are all written on, from colours as light as any cover', () => {
    for (const colour of stripeColours([0, 1, 5, 50, 300], ['#d0d0ff', '#fff3a0', '#ffffff'])) {
      assert.ok(readableUnder(colour), colour);
    }
  });
});

describe('the cards the chosen ground is drawn under', () => {
  const card = (kind: string, of?: string) => ({ kind, of }) as unknown as ReportCard;

  it('leave the opening, the songs, the figures and the last card their own', () => {
    for (const each of [card('opening'), card('ranking', 'tracks'), card('numbers'), card('closing')]) assert.equal(hasOwnGround(each), true);
  });

  it('are every other card, one yet to be made among them', () => {
    for (const each of [card('ranking', 'artists'), card('ranking', 'genres'), card('clock'), card('tapes'), card('tape'), card('someday')]) {
      assert.equal(hasOwnGround(each), false);
    }
  });
});
