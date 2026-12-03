import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  albumOfPeriod,
  firstAndLast,
  LISTENER_LEAST_PLAYS,
  listenerOf,
  measuresOf,
  monthsOf,
  newFacesOf,
  firstHeardByName,
  obsessionOf,
  recapMoreOf,
  type HeardPlay,
  type Measures,
  type NamesOn,
} from '../recapMore.ts';

/** A credit's names, as the app's reader gives them for a plain list. */
const namesOn: NamesOn = (listen) => listen.artist.split(', ');
const everything = () => true;

/** A listen at a local moment: [month] counted from nought, as `Date` does. */
function play(id: string, month: number, day: number, hour: number, over: Partial<HeardPlay> = {}): HeardPlay {
  return { id, at: new Date(2026, month, day, hour, 0, 0).getTime(), seconds: 200, completed: 1, title: `Song ${id}`, artist: 'Artist', ...over };
}

const YEAR = { since: new Date(2026, 0, 1).getTime(), until: new Date(2027, 0, 1).getTime() };

describe('how a period began and ended', () => {
  const plays = [play('b', 0, 2, 9), play('a', 0, 1, 8), play('c', 5, 1, 20), play('d', 11, 30, 23)];

  it('is its earliest listen and its latest', () => {
    const ends = firstAndLast(plays, everything);
    assert.equal(ends?.first.id, 'a');
    assert.equal(ends?.last?.id, 'd');
  });

  it('passes over a song kept off the recap', () => {
    const ends = firstAndLast(plays, (one) => one.id !== 'a' && one.id !== 'd');
    assert.equal(ends?.first.id, 'b');
    assert.equal(ends?.last?.id, 'c');
  });

  it('has no last where it ended with the song it began with', () => {
    const ends = firstAndLast([play('a', 0, 1, 8), play('a', 3, 1, 8)], everything);
    assert.equal(ends?.last, null);
  });
});

describe('the obsession', () => {
  it('is the song played most in one local day, and that day', () => {
    const plays = [
      play('x', 2, 14, 9), play('x', 2, 14, 13), play('x', 2, 14, 23),
      // Twice as many on two days are not one day.
      play('y', 2, 15, 10), play('y', 2, 15, 11), play('y', 2, 16, 10), play('y', 2, 16, 11),
    ];
    const found = obsessionOf(plays, everything);
    assert.equal(found?.play.id, 'x');
    assert.equal(found?.count, 3);
    assert.equal(found?.day, new Date(2026, 2, 14).getTime());
  });

  it('is nothing under three in a day', () => {
    assert.equal(obsessionOf([play('x', 2, 14, 9), play('x', 2, 14, 10)], everything), null);
  });

  it('breaks a tie by the time listened', () => {
    const plays = [
      play('x', 2, 14, 9), play('x', 2, 14, 10), play('x', 2, 14, 11),
      play('y', 2, 20, 9, { seconds: 300 }), play('y', 2, 20, 10, { seconds: 300 }), play('y', 2, 20, 11, { seconds: 300 }),
    ];
    assert.equal(obsessionOf(plays, everything)?.play.id, 'y');
  });
});

describe('the new faces', () => {
  const firsts = firstHeardByName(
    [
      { artist: 'Old', title: null, first: new Date(2024, 4, 1).getTime() },
      // A credit of two is the first listen of both.
      { artist: 'Nova, Guest', title: null, first: new Date(2026, 3, 2).getTime() },
      { artist: 'Late', title: null, first: new Date(2026, 6, 2).getTime() },
    ],
    namesOn
  );
  const plays = [
    play('o', 1, 1, 10, { artist: 'Old', seconds: 900 }),
    play('n', 3, 2, 10, { artist: 'Nova, Guest', seconds: 400 }),
    play('l', 6, 2, 10, { artist: 'Late', seconds: 600 }),
  ];

  it('counts each artist first heard inside the period, a credit of two as two', () => {
    const faces = newFacesOf(plays, firsts, YEAR, namesOn, () => false);
    assert.equal(faces?.count, 3);
    assert.equal(faces?.stuck?.name, 'Late');
    assert.equal(faces?.stuck?.seconds, 600);
  });

  it('names the next of them where the first is kept off the recap', () => {
    const faces = newFacesOf(plays, firsts, YEAR, namesOn, (name) => name === 'Late');
    assert.equal(faces?.stuck?.seconds, 400);
  });

  it('is nothing where nothing was heard before the period', () => {
    const fresh = firstHeardByName([{ artist: 'Late', title: null, first: new Date(2026, 6, 2).getTime() }], namesOn);
    assert.equal(newFacesOf(plays, fresh, YEAR, namesOn, () => false), null);
  });
});

describe('the album of the period', () => {
  const records: Record<string, { key: string; name: string; artist: string | null }> = {
    a1: { key: 'one', name: 'One', artist: 'Band' },
    a2: { key: 'one', name: 'One', artist: 'Band' },
    b1: { key: 'two', name: 'Two', artist: 'Other' },
  };
  const albumOf = (id: string) => records[id] ?? null;

  it('is the record listened to longest, with its song heard longest for a cover', () => {
    const plays = [play('a1', 0, 1, 9), play('a2', 0, 1, 10, { seconds: 500 }), play('b1', 0, 1, 11, { seconds: 600 })];
    const album = albumOfPeriod(plays, albumOf, everything);
    assert.equal(album?.name, 'One');
    assert.equal(album?.tracks, 2);
    assert.equal(album?.sample, 'a2');
    assert.deepEqual(album?.rest.map((one) => one.key), ['two']);
  });

  it('does not count a song the library no longer has', () => {
    const plays = [play('gone', 0, 1, 9, { seconds: 5000 }), play('a1', 0, 1, 10), play('a2', 0, 1, 11)];
    assert.equal(albumOfPeriod(plays, albumOf, everything)?.name, 'One');
  });

  it('is nothing where its one song played had little of the period', () => {
    const plays = [play('b1', 0, 1, 9), play('gone', 0, 1, 10, { seconds: 5000 })];
    assert.equal(albumOfPeriod(plays, albumOf, everything), null);
  });
});

describe('month by month', () => {
  it('is the year\'s twelve months, the busiest and its song', () => {
    const plays = [play('a', 0, 5, 9), play('b', 6, 5, 9, { seconds: 900 }), play('c', 6, 6, 9, { seconds: 100 })];
    const months = monthsOf(plays, YEAR, new Date(2026, 11, 3).getTime(), everything);
    assert.equal(months?.months.length, 12);
    assert.equal(months?.months[0]!.start, new Date(2026, 0, 1).getTime());
    assert.equal(months?.peak, 6);
    assert.equal(months?.months[6]!.seconds, 1000);
    assert.equal(months?.play?.id, 'b');
  });

  it('runs from the period\'s first month even where it is still going', () => {
    const plays = [play('a', 0, 5, 9), play('b', 1, 5, 9)];
    const months = monthsOf(plays, YEAR, new Date(2026, 2, 3).getTime(), everything);
    assert.equal(months?.months[0]!.start, new Date(2026, 0, 1).getTime());
  });

  it('is the twelve months up to now for all time', () => {
    const all = { since: 0, until: Number.MAX_SAFE_INTEGER };
    const plays = [play('a', 0, 5, 9), play('b', 10, 5, 9)];
    const months = monthsOf(plays, all, new Date(2026, 11, 3).getTime(), everything);
    assert.equal(months?.months[0]!.start, new Date(2026, 0, 1).getTime());
    assert.equal(months?.months[11]!.start, new Date(2026, 11, 1).getTime());
  });

  it('is nothing for a single month: one column is not a chart', () => {
    assert.equal(monthsOf([play('a', 4, 5, 9), play('b', 4, 6, 9)], YEAR, new Date(2026, 11, 3).getTime(), everything), null);
  });
});

describe('the kind of listener', () => {
  const measures = (over: Partial<Measures>): Measures => ({
    night: 0.1, morning: 0.1, top: 0.1, replay: 0.1, finished: 0.8, fresh: 0.1, plays: 100, ...over,
  });

  it('is the kind its strongest measure makes, that measure first among the chips', () => {
    const kind = listenerOf(measures({ night: 0.45 }));
    assert.equal(kind?.type, 'night');
    assert.equal(kind?.chips.length, 3);
    assert.equal(kind?.chips[0]!.measure, 'night');
    assert.equal(kind?.chips[0]!.share, 0.45);
  });

  it('is the stronger of two', () => {
    assert.equal(listenerOf(measures({ night: 0.35, top: 0.5 }))?.type, 'devoted');
  });

  it('skips and finishes by the share of listens seen through', () => {
    assert.equal(listenerOf(measures({ finished: 0.3 }))?.type, 'restless');
    assert.equal(listenerOf(measures({ finished: 0.97 }))?.type, 'whole');
  });

  it('is an explorer only where new artists can be told', () => {
    assert.equal(listenerOf(measures({ fresh: 0.5 }))?.type, 'explorer');
    const unknown = listenerOf(measures({ fresh: null }));
    assert.equal(unknown?.type, 'allRounder');
    assert.ok(!unknown?.chips.some((chip) => chip.measure === 'fresh'));
  });

  it('is an all-rounder where nothing stands out', () => {
    // Nothing half way from the usual to its line: a little more night than most, four songs in five seen through.
    assert.equal(listenerOf(measures({ night: 0.18 }))?.type, 'allRounder');
  });

  it('is nothing for too few listens', () => {
    assert.equal(listenerOf(measures({ plays: LISTENER_LEAST_PLAYS - 1, night: 0.9 })), null);
  });

  it('measures the night, the replays and the artist from the listens', () => {
    const plays = [
      play('a', 0, 1, 23, { seconds: 300 }),
      play('a', 0, 1, 23, { seconds: 300 }),
      play('b', 0, 1, 14, { seconds: 400, artist: 'Other', completed: 0 }),
    ];
    const got = measuresOf(plays, namesOn, null);
    assert.equal(got.night, 0.6);
    assert.equal(got.replay, 1 / 3);
    assert.equal(got.finished, 2 / 3);
    assert.equal(got.top, 0.6);
    assert.equal(got.fresh, null);
  });
});

describe('everything the later cards say', () => {
  it('keeps hidden songs off what is named and names songs as the library does', () => {
    const plays = [play('a', 0, 1, 8), play('b', 0, 2, 8), play('c', 3, 2, 8)];
    const more = recapMoreOf({
      plays,
      firsts: [],
      range: YEAR,
      at: new Date(2026, 11, 3).getTime(),
      period: 'year',
      namesOn,
      albumOf: () => null,
      now: (id) => (id === 'b' ? { title: 'Bee', artist: 'Library' } : null),
      hidden: { tracks: ['a'], artists: [] },
    });
    assert.equal(more.first?.song.title, 'Bee');
    assert.equal(more.first?.song.artist, 'Library');
    assert.equal(more.first?.last?.id, 'c');
    assert.equal(more.newFaces, null);
    assert.ok(more.months);
  });

  it('has no months but for a year or all time', () => {
    const plays = [play('a', 0, 1, 8), play('b', 3, 2, 8)];
    const more = recapMoreOf({ plays, firsts: [], range: YEAR, at: YEAR.until, period: 'month', namesOn, albumOf: () => null, now: () => null });
    assert.equal(more.months, null);
  });
});
