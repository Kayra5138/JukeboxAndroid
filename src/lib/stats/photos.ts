import type { ArtistPhoto } from '../db/artistPhotos.ts';
import { strings, type Strings } from '../i18n/languages.ts';
import type { ReportCard } from './report.ts';

/**
 * Which picture a card draws, and what it then owes the photographer.
 *
 * Kept out of the drawing because it is a decision rather than a layout: a row
 * about an artist would rather show the artist than one of their records, a row
 * that has no photograph must be indistinguishable from one drawn before any of
 * this existed, and a card carrying a Commons photograph has to say so while a
 * card of album covers must not. Those are three rules that can be stated and
 * checked, so they are.
 */

/** Photographs by artist name, exactly as the cards spell it. */
export type Photos = ReadonlyMap<string, ArtistPhoto>;

/** Covers by track id, which is what a row falls back to. */
export type Covers = ReadonlyMap<string, string>;

/**
 * The photograph for an artist, where there is one to use.
 *
 * Only ever consulted for rows that are about people. A track and a genre have
 * no photograph by definition, and asking for one by the row's key would find
 * whatever artist happened to share a name with a song.
 */
export function photoFor(
  of: 'tracks' | 'artists' | 'genres',
  key: string,
  photos: Photos
): ArtistPhoto | undefined {
  return of === 'artists' ? photos.get(key) : undefined;
}

/**
 * The picture a row is drawn with: the photograph, else the cover it borrowed
 * before photographs existed, else nothing.
 *
 * The fallback is the whole reason this is a function. Most artists in a
 * personal library are not on Commons, and a chart where two of five rows have
 * a picture reads as broken — so a missing photograph is not a gap but simply
 * the old behaviour, and the card cannot tell which it is drawing.
 */
export function pictureFor(
  sample: string | null,
  covers: Covers,
  photo?: ArtistPhoto
): string | undefined {
  return photo?.uri ?? (sample ? covers.get(sample) : undefined);
}

/**
 * Licences that owe no credit: a photograph given to everyone is not named.
 * Every other licence on Commons asks for the photographer and the licence.
 */
const OWES_NOTHING = /^(public domain|pd\b|cc0)/i;

/** A Commons account's name as it is credited, without the `User:` it is filed under. */
const nameOf = (credit: string) => credit.replace(/^user:\s*/i, '').trim();

/**
 * The credit a card owes for its photographs, as one short line, or nothing.
 *
 * Who took them and under which licences, which is what the licences ask for,
 * said once: "Photos: Jane Doe, Ali Veli · CC BY-SA 3.0, CC BY 4.0" rather than
 * a line a photograph, which ran to two lines of small writing on a chart of
 * five artists (1 Dec, Kayra). A photograph given to everyone is left out, and
 * a photographer Commons does not name leaves only the licence.
 *
 * Driven off the card rather than off the set of photographs found, because the
 * duty follows what is actually on the picture that gets saved and shared: a
 * card of album covers owes nothing and must stay clean. The names and the
 * licences are written as they came in whatever [t] the line is said in: they
 * are the photographers', and the licence's own identifier is what makes it
 * one. Only the word in front is translated.
 */
export function creditsOn(card: ReportCard, photos: Photos, t: Strings = strings()): string | null {
  const shown: ArtistPhoto[] = [];

  if (card.kind === 'ranking' && card.of === 'artists') {
    for (const entry of card.entries) {
      const photo = photos.get(entry.key);
      if (photo) shown.push(photo);
    }
  }
  if (card.kind === 'closing' && card.artist) {
    const photo = photos.get(card.artist);
    if (photo) shown.push(photo);
  }

  // The new artist listened to longest is drawn by their photograph, where there is one.
  if (card.kind === 'newFaces' && card.stuck) {
    const photo = photos.get(card.stuck.name);
    if (photo) shown.push(photo);
  }

  // The artists in the picture of the kind of listener, where they are drawn by their photographs.
  if (card.kind === 'listener') {
    for (const picture of card.pictures) {
      const photo = picture.name ? photos.get(picture.name) : undefined;
      if (photo) shown.push(photo);
    }
  }

  const owed = shown.filter((photo) => !OWES_NOTHING.test(photo.licence.trim()));
  if (owed.length === 0) return null;
  const names = [...new Set(owed.map((photo) => (photo.credit ? nameOf(photo.credit) : '')).filter(Boolean))];
  // Each licence kept whole on a line: broken after `CC` it reads as two things.
  const licences = [...new Set(owed.map((photo) => photo.licence.trim().replace(/\s+/g, '\u00a0')))];
  return t.stats.cards.photos(owed.length, names.join(', ') || null, licences.join(', '));
}
