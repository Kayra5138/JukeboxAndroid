import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ArtistPhoto } from '../../db/artistPhotos.ts';
import { stringsFor } from '../../i18n/languages.ts';
import { creditsOn, photoFor, pictureFor, type Photos } from '../photos.ts';
import type { RankedEntry, ReportCard } from '../report.ts';

const photo = (changes: Partial<ArtistPhoto> = {}): ArtistPhoto => ({
  uri: 'file:///photos/artist.jpg',
  credit: 'Jane Doe',
  licence: 'CC BY-SA 3.0',
  ...changes,
});

const entry = (changes: Partial<RankedEntry> & { key: string }): RankedEntry => ({
  label: changes.key,
  detail: null,
  plays: 12,
  seconds: 2400,
  share: 1,
  sample: 'track-1',
  ...changes,
});

const ranking = (
  of: 'tracks' | 'artists' | 'genres',
  entries: RankedEntry[]
): ReportCard => ({ kind: 'ranking', of, heading: 'Your top', lead: '', entries, total: 0 });

const closing = (changes: Partial<Extract<ReportCard, { kind: 'closing' }>> = {}): ReportCard => ({
  kind: 'closing',
  title: '2026',
  seconds: 9000,
  track: 'A song',
  artist: 'Şebnem Ferah',
  trackSeconds: 1200,
  artistSeconds: 3000,
  sample: 'track-1',
  artistSample: null,
  ...changes,
});

describe('which picture a row is drawn with', () => {
  const photos: Photos = new Map([['Şebnem Ferah', photo()]]);
  const covers = new Map([['track-1', 'file:///covers/album.jpg']]);

  it('prefers the artist over one of their records', () => {
    const row = entry({ key: 'Şebnem Ferah' });
    assert.equal(
      pictureFor(row.sample, covers, photoFor('artists', row.key, photos)),
      'file:///photos/artist.jpg'
    );
  });

  it('falls back to the cover the row borrowed before, so nothing is blank', () => {
    // Most artists in a personal library are on no encyclopaedia at all, and a
    // chart with pictures on two rows of five reads as half-loaded.
    const row = entry({ key: 'Someone Local' });
    assert.equal(
      pictureFor(row.sample, covers, photoFor('artists', row.key, photos)),
      'file:///covers/album.jpg'
    );
  });

  it('leaves a row with neither exactly as it was', () => {
    const row = entry({ key: 'Someone Local', sample: null });
    assert.equal(pictureFor(row.sample, covers, photoFor('artists', row.key, photos)), undefined);
    assert.equal(pictureFor('unknown-track', covers, undefined), undefined);
  });

  it('never looks for a photograph of a track or a genre', () => {
    // A song can share its name with a performer, and `photos` is keyed by
    // name, so asking would sooner or later put a stranger's face on a track.
    const song = entry({ key: 'Şebnem Ferah' });
    assert.equal(photoFor('tracks', song.key, photos), undefined);
    assert.equal(photoFor('genres', song.key, photos), undefined);
    assert.equal(
      pictureFor(song.sample, covers, photoFor('tracks', song.key, photos)),
      'file:///covers/album.jpg'
    );
  });
});

describe('the credit a card carries', () => {
  it('names the photographer and the licence, once', () => {
    assert.equal(creditsOn(closing(), new Map([['Şebnem Ferah', photo()]])), 'Photo: Jane Doe · CC\u00a0BY-SA\u00a03.0');
  });

  it('states the licence even where nobody is named', () => {
    assert.equal(creditsOn(closing(), new Map([['Şebnem Ferah', photo({ credit: null })]])), 'Photo: CC\u00a0BY-SA\u00a03.0');
  });

  it('translates the word in front and nothing that belongs to the photographer', () => {
    const tr = stringsFor('tr');
    assert.equal(creditsOn(closing(), new Map([['Şebnem Ferah', photo()]]), tr), 'Fotoğraf: Jane Doe · CC\u00a0BY-SA\u00a03.0');
  });

  it('credits every photograph the chart shows in one line, each name and licence once', () => {
    const photos: Photos = new Map([
      ['One', photo({ credit: 'User:Jane Doe' })],
      ['Two', photo({ credit: 'Jane Doe' })],
      ['Three', photo({ credit: 'Ali Veli', licence: 'CC BY 4.0' })],
      ['Four', photo({ credit: 'Somebody', licence: 'Public domain' })],
    ]);
    const card = ranking('artists', [
      entry({ key: 'One' }),
      entry({ key: 'Two' }),
      entry({ key: 'Three' }),
      entry({ key: 'Four' }),
      entry({ key: 'Unphotographed' }),
    ]);

    assert.equal(creditsOn(card, photos), 'Photos: Jane Doe, Ali Veli · CC\u00a0BY-SA\u00a03.0, CC\u00a0BY\u00a04.0');
  });

  it('credits the new artist drawn by their photograph on the new faces', () => {
    const card: ReportCard = { kind: 'newFaces', heading: 'New faces', count: 4, stuck: { name: 'Şebnem Ferah', seconds: 600, sample: 'track-1' } };
    assert.equal(creditsOn(card, new Map([['Şebnem Ferah', photo()]])), 'Photo: Jane Doe · CC\u00a0BY-SA\u00a03.0');
    assert.equal(creditsOn({ ...card, stuck: null }, new Map([['Şebnem Ferah', photo()]])), null);
  });

  it('owes nothing for a photograph given to everyone', () => {
    assert.equal(creditsOn(closing(), new Map([['Şebnem Ferah', photo({ licence: 'Public domain' })]])), null);
  });

  it('says nothing on a card showing only album covers', () => {
    // The line is owed to the photographs and to nothing else; printed over a
    // card of covers it credits somebody for a picture that is not theirs.
    const photos: Photos = new Map([['Şebnem Ferah', photo()]]);
    assert.deepEqual(creditsOn(ranking('tracks', [entry({ key: 'Şebnem Ferah' })]), photos), null);
    assert.deepEqual(creditsOn(ranking('genres', [entry({ key: 'Şebnem Ferah' })]), photos), null);
    assert.deepEqual(creditsOn(ranking('artists', [entry({ key: 'Someone Local' })]), photos), null);
    assert.deepEqual(creditsOn(closing({ artist: 'Someone Local' }), photos), null);
    assert.deepEqual(creditsOn(closing({ artist: null }), photos), null);
  });

  it('says nothing on the cards that have no artist on them', () => {
    const photos: Photos = new Map([['Şebnem Ferah', photo()]]);
    const cards: ReportCard[] = [
      { kind: 'opening', title: '2026', seconds: 90, change: null, comparison: 'last year', wall: [] },
      { kind: 'clock', heading: 'Your hours', lead: '', hours: new Array<number>(24).fill(0), peak: 9, daily: null, total: 0 },
      { kind: 'numbers', heading: 'By the numbers', items: [], wall: [] },
    ];
    for (const card of cards) assert.deepEqual(creditsOn(card, photos), null);
  });
});
