/**
 * Keys as the DJ screen shows them (9 Dec, Kayra: harmonic mixing): the
 * number Kotlin hears (`dj/Keys.kt`: 0 to 11 the major keys from C, 12 to 23
 * the minor ones, -1 none) as a place on the Camelot wheel, which is how DJs
 * read keys: a number from 1 to 12 round the circle of fifths, B for major
 * and A for minor, the relative minor and major sharing a number. Two songs
 * go together where they share a place, are next to each other on the same
 * ring, or share a number across the rings.
 */
export type Camelot = { number: number; letter: 'A' | 'B' };

/** The note names, from C, for a key written as a DJ does beside its place on the wheel. */
const NOTES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'] as const;

/** The key [key] as a place on the wheel, or null where none was heard. */
export function camelot(key: number): Camelot | null {
  if (!Number.isInteger(key) || key < 0 || key > 23) return null;
  const minor = key >= 12;
  // A minor key is read on the wheel at its relative major's number, three semitones up.
  const major = minor ? (key - 12 + 3) % 12 : key;
  // Round the circle of fifths, C at 8.
  const number = ((major * 7) % 12 + 7) % 12 + 1;
  return { number, letter: minor ? 'A' : 'B' };
}

/** The key as it is written on the screen: its place on the wheel, "8A", or an empty word where none was heard. */
export function camelotLabel(key: number): string {
  const place = camelot(key);
  return place ? `${place.number}${place.letter}` : '';
}

/** The key's own name, "Am" or "C", beside its place on the wheel. */
export function keyName(key: number): string {
  if (!Number.isInteger(key) || key < 0 || key > 23) return '';
  return key >= 12 ? `${NOTES[key - 12]}m` : NOTES[key]!;
}

/**
 * How far apart two keys are on the wheel: 0 the same place, 1 next to
 * each other on a ring or across the rings at one number, more further;
 * null where either is not known.
 */
export function keyDistance(a: number, b: number): number | null {
  const one = camelot(a);
  const two = camelot(b);
  if (!one || !two) return null;
  const round = Math.abs(one.number - two.number);
  const along = Math.min(round, 12 - round);
  return along + (one.letter === two.letter ? 0 : 1);
}

/** Whether two keys go together: the same place, next to each other on a ring, or the same number across them. */
export function inKey(a: number, b: number): boolean {
  const distance = keyDistance(a, b);
  return distance != null && distance <= 1;
}
