import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildReport, hoursOf, namedNow, RANKED, STORY_PIXELS, STORY_SHAPE, wallOf, wallRows, worthReporting, type ReportInput } from '../report.ts';
import type { ListeningSummary, TopEntry } from '../../db/history.ts';
import { stringsFor } from '../../i18n/languages.ts';
import type { Listen } from '../period.ts';
import type { RecapMore } from '../recapMore.ts';

const AT = Date.UTC(2026, 5, 15, 12, 0, 0);

function summary(over: Partial<ListeningSummary> = {}): ListeningSummary {
  return {
    playCount: 40,
    totalSeconds: 7200,
    distinctTracks: 22,
    distinctArtists: 9,
    completedCount: 30,
    ...over,
  };
}

function entries(count: number, prefix: string): TopEntry[] {
  return Array.from({ length: count }, (_, index) => ({
    key: `${prefix}-${index}`,
    label: `${prefix} ${index}`,
    detail: null,
    playCount: 20 - index,
    totalSeconds: 600 - index * 10,
  }));
}

/** Two listens a day for a fortnight, at a predictable hour. */
function listens(days = 14, hour = 21): Listen[] {
  const rows: Listen[] = [];
  for (let day = 0; day < days; day += 1) {
    const at = new Date(2026, 5, 1 + day, hour, 0, 0).getTime();
    rows.push({ at, seconds: 300, completed: 1 });
    rows.push({ at: at + 60_000, seconds: 200, completed: 0 });
  }
  return rows;
}

function input(over: Partial<ReportInput> = {}): ReportInput {
  return {
    period: 'year',
    at: AT,
    summary: summary(),
    before: summary({ totalSeconds: 3600 }),
    listens: listens(),
    tracks: entries(8, 'Track'),
    artists: entries(8, 'Artist'),
    genres: entries(4, 'Genre'),
    days: 14,
    ...over,
  };
}

const kinds = (cards: ReturnType<typeof buildReport>) => cards.map((card) => card.kind);

describe('worthReporting', () => {
  it('offers nothing for one or two plays', () => {
    assert.equal(worthReporting(summary({ playCount: 0 })), false);
    assert.equal(worthReporting(summary({ playCount: 2 })), false);
    assert.equal(worthReporting(summary({ playCount: 3 })), true);
  });
});

describe('hoursOf', () => {
  it('sums the seconds into the hour each listen began in', () => {
    const hours = hoursOf(listens(2, 9));
    assert.equal(hours.length, 24);
    assert.equal(hours[9], (300 + 200) * 2);
    assert.equal(
      hours.reduce((total, value) => total + value, 0),
      (300 + 200) * 2
    );
  });
});

describe('buildReport', () => {
  it('opens and closes the same way however much there is in between', () => {
    const cards = buildReport(input());
    assert.equal(cards[0].kind, 'opening');
    assert.equal(cards[cards.length - 1].kind, 'closing');
  });

  it('leaves out a chart there is nothing to put in', () => {
    // Genres only exist for tracks that have been looked up, so a report with
    // none is ordinary rather than broken.
    const cards = buildReport(input({ genres: [] }));
    assert.ok(!kinds(cards).includes('ranking') || !cards.some((card) => card.kind === 'ranking' && card.of === 'genres'));
    assert.ok(cards.some((card) => card.kind === 'ranking' && card.of === 'tracks'));
  });

  it('says nothing about the clock when nothing was listened to', () => {
    const cards = buildReport(input({ listens: [] }));
    assert.ok(!kinds(cards).includes('clock'));
  });

  it('keeps a chart to five however many were handed in', () => {
    const cards = buildReport(input());
    for (const card of cards) {
      if (card.kind === 'ranking') assert.ok(card.entries.length <= RANKED);
    }
  });

  it('measures each entry against the leader', () => {
    const cards = buildReport(input());
    const tracks = cards.find((card) => card.kind === 'ranking' && card.of === 'tracks');
    assert.ok(tracks && tracks.kind === 'ranking');
    assert.equal(tracks.entries[0].share, 1);
    assert.ok(tracks.entries[1].share < 1 && tracks.entries[1].share > 0);
  });

  it('carries the change against the period before, and drops it where there is none', () => {
    const withBefore = buildReport(input())[0];
    assert.ok(withBefore.kind === 'opening' && withBefore.change === 100);

    const without = buildReport(input({ before: null }))[0];
    assert.ok(without.kind === 'opening' && without.change === null);
  });

  it('prints a streak only once it is longer than the day any listening makes', () => {
    const many = buildReport(input()).find((card) => card.kind === 'numbers');
    assert.ok(many && many.kind === 'numbers');
    assert.ok(many.items.some((item) => item.label === 'Streak'));

    const one = buildReport(input({ listens: listens(1) })).find((card) => card.kind === 'numbers');
    assert.ok(one && one.kind === 'numbers');
    assert.ok(!one.items.some((item) => item.label === 'Streak'));
  });

  it('does not divide by a period that has covered no days', () => {
    const cards = buildReport(input({ days: 0 })).find((card) => card.kind === 'numbers');
    assert.ok(cards && cards.kind === 'numbers');
    assert.ok(!cards.items.some((item) => item.label === 'A day'));
  });

  it('names the leader on the closing card', () => {
    const last = buildReport(input()).at(-1);
    assert.ok(last && last.kind === 'closing');
    assert.equal(last.track, 'Track 0');
    assert.equal(last.artist, 'Artist 0');
  });

  it('closes without a leader when there was nothing to lead', () => {
    const last = buildReport(input({ tracks: [], artists: [], genres: [] })).at(-1);
    assert.ok(last && last.kind === 'closing');
    assert.equal(last.track, null);
    assert.equal(last.artist, null);
  });

  it('words the cards in English unless told otherwise', () => {
    const cards = buildReport(input());
    const opening = cards[0];
    assert.ok(opening.kind === 'opening');
    assert.equal(opening.title, '2026');
    assert.equal(opening.comparison, 'vs last year');
    const headed = cards.flatMap((card) =>
      card.kind === 'ranking' || card.kind === 'clock' ? [[card.heading, card.lead]] : []
    );
    assert.deepEqual(headed, [
      ['Your top tracks', 'What you reached for this year'],
      ['Your top artists', 'Who you spent this year with'],
      ['Your sound', 'The shape of this year'],
      ['Your hours', 'You listened most around 21:00'],
    ]);
    const numbers = cards.find((card) => card.kind === 'numbers');
    assert.ok(numbers && numbers.kind === 'numbers');
    assert.deepEqual(numbers.items, [
      { label: 'Minutes', value: '120' },
      { label: 'Plays', value: '40' },
      { label: 'Tracks', value: '22' },
      { label: 'Artists', value: '9' },
      { label: 'Finished', value: '75%' },
      { label: 'A day', value: '9 min' },
      { label: 'Streak', value: '14 days' },
    ]);
  });

  it('words them in Turkish, the same cards in the same order', () => {
    const tr = stringsFor('tr');
    const cards = buildReport(input({ period: 'week' }), tr);
    assert.deepEqual(kinds(cards), kinds(buildReport(input({ period: 'week' }))));
    const opening = cards[0];
    assert.ok(opening.kind === 'opening');
    assert.equal(opening.title, 'Bu hafta');
    assert.equal(opening.comparison, 'geçen haftaya göre');
    const headed = cards.flatMap((card) =>
      card.kind === 'ranking' || card.kind === 'clock' ? [[card.heading, card.lead]] : []
    );
    assert.deepEqual(headed, [
      ['En çok dinlediğin parçalar', 'Bu hafta en çok dinlediklerin'],
      ['En çok dinlediğin sanatçılar', 'Bu hafta sana eşlik edenler'],
      ['Tarzın', 'Bu haftanın havası'],
      ['Saatlerin', 'En çok 21:00 sularında dinledin'],
    ]);
    const numbers = cards.find((card) => card.kind === 'numbers');
    assert.ok(numbers && numbers.kind === 'numbers');
    assert.deepEqual(numbers.items, [
      { label: 'Dakika', value: '120' },
      { label: 'Dinlenme', value: '40' },
      { label: 'Parça', value: '22' },
      { label: 'Sanatçı', value: '9' },
      { label: 'Tamamlanan', value: '%75' },
      { label: 'Günlük', value: '9 dk' },
      { label: 'Seri', value: '14 gün' },
    ]);
  });
});

describe('the later cards', () => {
  const song = (id: string) => ({ id, title: `Song ${id}`, artist: 'Someone' });
  const more: RecapMore = {
    first: { song: song('f'), at: AT, last: { ...song('l'), at: AT + 1 } },
    obsession: { song: song('o'), day: AT, count: 7 },
    newFaces: { count: 12, stuck: { name: 'Nova', seconds: 3600, sample: 'n' } },
    album: { name: 'One', artist: 'Band', seconds: 4000, plays: 20, tracks: 6, sample: 'a', rest: [] },
    months: { months: Array.from({ length: 12 }, (_, at) => ({ start: AT + at, seconds: at * 60 })), peak: 11, song: song('m'), going: null },
    listener: { type: 'night', chips: [{ measure: 'night', share: 0.4 }], pictures: [{ sample: 'p', name: null }], times: null },
  };

  it('stand in the order Kayra laid out, each by what it follows', () => {
    const cards = buildReport(input({ more }));
    const named = cards.map((card) => (card.kind === 'ranking' ? card.of : card.kind));
    assert.deepEqual(named, [
      'opening', 'first', 'tracks', 'obsession', 'artists', 'newFaces', 'album', 'genres', 'clock', 'months', 'numbers', 'listener', 'closing',
    ]);
  });

  it('are left out where turned off, or where they have nothing to say', () => {
    const cards = buildReport(input({ more: { ...more, album: null }, cardsOn: { obsession: false, listener: false } }));
    const kinds = cards.map((card) => card.kind);
    assert.ok(!kinds.includes('obsession'));
    assert.ok(!kinds.includes('listener'));
    assert.ok(!kinds.includes('album'));
    assert.ok(kinds.includes('first'));
  });

  it('name the period in their headings, and take a heading written over them', () => {
    const year = buildReport(input({ more }));
    const first = year.find((card) => card.kind === 'first');
    assert.ok(first && first.kind === 'first');
    assert.equal(first.heading, 'Your year began with');
    const week = buildReport(input({ more, period: 'week', headings: { album: 'Mine' } }));
    const album = week.find((card) => card.kind === 'album');
    assert.ok(album && album.kind === 'album');
    assert.equal(album.heading, 'Mine');
    const tr = buildReport(input({ more, period: 'week' }), stringsFor('tr')).find((card) => card.kind === 'first');
    assert.ok(tr && tr.kind === 'first');
    assert.equal(tr.heading, 'Haftan bununla başladı');
  });
});

describe('the recap as a story', () => {
  it('is a story\'s shape, and its picture a story\'s size', () => {
    assert.equal(STORY_SHAPE, STORY_PIXELS.height / STORY_PIXELS.width);
  });

  it('has as many rows of covers as leave them nearest square', () => {
    assert.equal(wallRows(STORY_SHAPE), 5);
    assert.equal(wallRows(2340 / 1080), 7);
  });
});

describe('the wall of covers', () => {
  const albums: Record<string, string | null> = { a: 'one', b: 'one', c: 'two', d: null, e: null, f: 'three' };

  it('takes one track to an album, in the order given', () => {
    assert.deepEqual(wallOf(['a', 'b', 'c', 'd', 'e', 'f'], (id) => albums[id] ?? null, 10), ['a', 'c', 'd', 'e', 'f']);
  });

  it('stops at as many as it was asked for', () => {
    assert.deepEqual(wallOf(['a', 'b', 'c', 'd', 'e', 'f'], (id) => albums[id] ?? null, 2), ['a', 'c']);
  });
});

describe('a chart of tracks under the names they go by now', () => {
  const entry = (key: string, label: string, detail: string | null): TopEntry => ({ key, label, detail, playCount: 1, totalSeconds: 60 });
  const library: Record<string, { title: string; artist: string | null }> = {
    '237079': { title: 'BLOODY STREAM', artist: 'Coda, Saori Kodama' },
  };
  const now = (id: string) => library[id] ?? null;

  it('takes the library\'s name for a track still in it', () => {
    const [named] = namedNow([entry('237079', 'Coda - Bloody Stream', 'Coda')], now);
    assert.equal(named!.label, 'BLOODY STREAM');
    assert.equal(named!.detail, 'Coda, Saori Kodama');
  });

  it('keeps the name it was played under for one that is gone, less the artist in front', () => {
    const [named] = namedNow([entry('absent:1cdd317a', 'Coda - Bloody Stream', 'Coda')], now);
    assert.equal(named!.label, 'Bloody Stream');
    assert.equal(named!.detail, 'Coda');
  });

  it('leaves a dash that is part of the title', () => {
    const [named] = namedNow([entry('absent:2', 'Bloody Stream - Live', 'Coda')], now);
    assert.equal(named!.label, 'Bloody Stream - Live');
  });
});
