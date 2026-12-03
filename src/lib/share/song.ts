import { looseSongKey } from '../discover/variants.ts';
import { foldForMatch } from '../metadata/text.ts';

/**
 * A song sent as a link and not as a file (2 Dec, Kayra): what it is, small
 * enough to ride in the link, and found again in the library of whoever taps
 * it, or fetched there.
 *
 * The link is an address of the app's own on GitHub's pages,
 * `https://jukeboxandroid.github.io/s#…`, which the phone hands straight to
 * Jukebox wherever it is installed (Android's app links: the site says which
 * app is its own) and which, where it is not, is a page that goes on to the
 * app's releases. What the song is rides after the `#`, which a browser
 * never sends anywhere: nobody, GitHub included, sees what was shared.
 */

/** What a song is, as far as a link says: enough to find it by, and to show it before it is found. */
export type SharedSong = {
  title: string;
  artist: string | null;
  album: string | null;
  /** How long it is, in whole seconds, or null where not known. */
  durationSec: number | null;
  /** The YouTube video it came from, where it came from one: found by that before anything else. */
  video: string | null;
};

/** Where the links live: the site's address, and the path the app takes for its own. */
export const SHARE_HOST = 'jukeboxandroid.github.io';
export const SHARE_PATH = '/s';

/** How long a name may be in a link, so that a link is never longer than a message wants. */
const LONGEST = 200;

/**
 * What rides after the `#`, by the version before its dot. The second is as
 * short as a link can be with no server (2 Dec, Kayra: the first ran to some
 * 120 letters): the title, the artist, the length and the video one after
 * another, apart by a character no name has, and no album, which nothing
 * is found by. The first, a little table, is still read.
 */
const VERSION = '2';
const FIRST = 'v1';

/** Between the parts of the second: the unit separator, kept for this and in no name. */
const APART = '\u001f';

type Wire = { t: string; a?: string; l?: string; d?: number; y?: string };

/** [text] as base64 that can stand in an address, from its UTF-8. */
function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(code: string): string | null {
  try {
    const binary = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

const clip = (value: string | null | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, LONGEST) : null;
};

/** The link for [song]. Its album does not go: see [VERSION]. */
export function linkFor(song: SharedSong): string {
  const length = song.durationSec != null && song.durationSec > 0 ? String(Math.round(song.durationSec)) : '';
  const video = song.video && /^[\w-]{6,20}$/.test(song.video) ? song.video : '';
  const parts = [clip(song.title) ?? '', clip(song.artist) ?? '', length, video].map((part) => part.replaceAll(APART, ' '));
  // What is not known at the end is left off, separators and all.
  while (parts.length > 1 && parts[parts.length - 1] === '') parts.pop();
  return `https://${SHARE_HOST}${SHARE_PATH}#${VERSION}.${toBase64Url(parts.join(APART))}`;
}

/**
 * The song a link is of, or null for one that is not a song's link of this
 * app, or that says nothing that can be read. Whatever is in it is checked
 * as it is read: a link is from anyone.
 */
export function songOfLink(link: string | null | undefined): SharedSong | null {
  if (!link) return null;
  const found = /^https?:\/\/([^/?#]+)(\/[^?#]*)?[^#]*#(.*)$/i.exec(link.trim());
  if (!found || found[1]!.toLowerCase() !== SHARE_HOST) return null;
  const path = (found[2] ?? '').replace(/\/+$/, '');
  if (path.toLowerCase() !== SHARE_PATH) return null;
  return songOfCode(found[3]!);
}

/** The song the part after a link's `#` is of: see [songOfLink]. */
export function songOfCode(code: string): SharedSong | null {
  const [version, body] = code.split('.', 2);
  if (!body || (version !== VERSION && version !== FIRST)) return null;
  const text = fromBase64Url(body);
  if (text == null) return null;
  let wire: unknown;
  if (version === VERSION) {
    const [t, a, d, y] = text.split(APART);
    wire = { t, a, d: d ? Number(d) : undefined, y };
  } else {
    try {
      wire = JSON.parse(text);
    } catch {
      return null;
    }
  }
  if (typeof wire !== 'object' || wire == null) return null;
  const { t, a, l, d, y } = wire as Record<string, unknown>;
  const title = typeof t === 'string' ? clip(t) : null;
  if (!title) return null;
  return {
    title,
    artist: typeof a === 'string' ? clip(a) : null,
    album: typeof l === 'string' ? clip(l) : null,
    durationSec: typeof d === 'number' && Number.isFinite(d) && d > 0 && d < 24 * 3600 ? Math.round(d) : null,
    video: typeof y === 'string' && /^[\w-]{6,20}$/.test(y) ? y : null,
  };
}

/** The line a link goes out under in a message: what it is, to be read before it is tapped. */
export function lineFor(song: SharedSong): string {
  return song.artist ? `${song.title} — ${song.artist}` : song.title;
}

/** How near a song of the library is to the one shared. */
export type Likeness = 'same' | 'version';

/** A track of the library as far as matching wants. */
type Candidate = { id: string; title: string; artist: string | null; durationSec: number };

/** How far apart two lengths may be for one song: a second or two either way for the silence at the ends. */
const SAME_LENGTH_SEC = 3;

/**
 * The songs of [library] that are the one shared, the likeliest first: the
 * same song by the same artist, of the same length where both say
 * (`same`), or of another length, a longer cut (`version`). A live
 * recording or a remix is a song of its own, as the library's likeness of
 * songs has it (`looseSongKey`).
 * Nothing for a song with no artist: a title alone is a likeness of too
 * many songs. Pure.
 */
export function matchesOf<T extends Candidate>(song: SharedSong, library: readonly T[]): { track: T; likeness: Likeness }[] {
  if (!song.artist) return [];
  const key = looseSongKey({ title: song.title, artist: song.artist });
  const exactTitle = foldForMatch(song.title);
  const found: { track: T; likeness: Likeness; rank: number }[] = [];
  for (const track of library) {
    if (!track.artist || looseSongKey({ title: track.title, artist: track.artist }) !== key) continue;
    const near = song.durationSec == null || Math.abs(track.durationSec - song.durationSec) <= SAME_LENGTH_SEC;
    const likeness: Likeness = near ? 'same' : 'version';
    // The same title as written before one that is only the same once its notes are taken off.
    const rank = (near ? 0 : 2) + (foldForMatch(track.title) === exactTitle ? 0 : 1);
    found.push({ track, likeness, rank });
  }
  return found.sort((a, b) => a.rank - b.rank).map(({ track, likeness }) => ({ track, likeness }));
}
