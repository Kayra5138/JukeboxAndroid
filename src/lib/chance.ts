/*
  Chance that can be had again: numbers that look drawn at random and are
  the same every time for the same thing. Discover's lists are made with
  them, so that making a list again gives the same list, and Cover glass's
  sky its shapes, so that an album is always the same sky. Nothing here
  knows about React, so it can be tested.
*/

function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let at = 0; at < text.length; at++) {
    value ^= text.charCodeAt(at);
    value = Math.imul(value, 0x01000193);
  }
  // One more stir: the ends of two ids that differ in a character are close.
  value ^= value >>> 15;
  value = Math.imul(value, 0x2c1b3c6d);
  value ^= value >>> 12;
  return value >>> 0;
}

/**
 * A number from nought to one that is the same every time for the same two
 * things, and has nothing to do with the number for any other two.
 *
 * In Discover, this is the whole of its randomness. A list ought to differ
 * from the last one, or there is no reason to refresh it; and making the same
 * list again ought to give the same list, or a song disappears from under a
 * thumb because something was recounted. So nothing is drawn: each song has a
 * number that belongs to it in this edition of the list, and the edition is
 * what changes.
 */
export function chance(edition: string | number, key: string): number {
  return hash(`${edition}\u0000${key}`) / 0x1_0000_0000;
}

/** The same, as a run of numbers, for where one after another is wanted. */
export function seededRandom(edition: string | number): () => number {
  let state = hash(String(edition)) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 0x1_0000_0000;
  };
}

