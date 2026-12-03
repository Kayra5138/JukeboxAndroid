import { splitCredit } from '../metadata/credit.ts';
import { foldForMatch } from '../metadata/text.ts';

/** Something found to keep off a recap: a song, by id, or an artist, by name. */
export type HideMatch =
  | { kind: 'song'; id: string; title: string; artist: string | null }
  | { kind: 'artist'; name: string };

/** How many letters are typed before anything is looked for: one finds half the library. */
const LEAST = 2;

/**
 * The songs and artists of the library a few letters find, for the recap's
 * hidden list (2 Dec, Kayra: looked for and added, not picked from what the
 * charts already show). Artists first, by the first name of every credit,
 * then songs by their title or their artist; what is hidden already is left
 * out, and a name that begins with the letters comes before one that only
 * has them in it.
 */
export function hideMatches(
  query: string,
  tracks: readonly { id: string; title: string; artist: string | null }[],
  hidden: { songs: readonly string[]; artists: readonly string[] },
  most = { artists: 3, songs: 6 }
): HideMatch[] {
  const wanted = foldForMatch(query).trim();
  if (wanted.length < LEAST) return [];
  const goneSongs = new Set(hidden.songs);
  const goneArtists = new Set(hidden.artists.map(foldForMatch));
  const rank = (text: string) => (text.startsWith(wanted) ? 0 : 1);

  const artists = new Map<string, string>();
  for (const track of tracks) {
    for (const name of splitCredit(track.artist)) {
      const key = foldForMatch(name);
      if (key.includes(wanted) && !goneArtists.has(key) && !artists.has(key)) artists.set(key, name);
    }
  }
  const foundArtists = [...artists.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .slice(0, most.artists)
    .map(([, name]): HideMatch => ({ kind: 'artist', name }));

  const foundSongs = tracks
    .filter((track) => !goneSongs.has(track.id))
    .map((track) => ({ track, title: foldForMatch(track.title), by: foldForMatch(track.artist ?? '') }))
    .filter(({ title, by }) => title.includes(wanted) || by.includes(wanted))
    .sort((a, b) => rank(a.title) - rank(b.title) || a.title.localeCompare(b.title))
    .slice(0, most.songs)
    .map(({ track }): HideMatch => ({ kind: 'song', id: track.id, title: track.title, artist: track.artist }));

  return [...foundArtists, ...foundSongs];
}
