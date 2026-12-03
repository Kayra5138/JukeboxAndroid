import { searchTracks } from '../discover/deezer';
import { leadArtist } from '../discover/variants';
import { foldForMatch, plainTitle } from '../metadata/text';

/*
  The cover of a song known only by its name and its artist, as a history
  brought in from another app has it, found by asking Deezer the way
  Discover does (3 Dec, Kayra: the recap's first song of the year, heard on
  YouTube Music and never downloaded, had only a paper sleeve). Taken only
  where the name and the artist both answer to the song's, said plainly,
  since a cover of the wrong song is worse than a sleeve with the right name.
  Asked once a run for each song; nothing at all where Deezer will not
  answer, which it is free not to (see `deezer.ts`).
*/
const asked = new Map<string, Promise<string | null>>();

/** A cover of the song [title] by [artist] from Deezer, as large as it has one, or nothing. */
export function coverByName(title: string, artist: string | null): Promise<string | null> {
  const name = plainTitle(title, artist);
  const lead = leadArtist(artist);
  if (!name.trim() || !lead) return Promise.resolve(null);
  const key = `${foldForMatch(lead)}|${foldForMatch(name)}`;
  let answer = asked.get(key);
  if (!answer) {
    answer = find(name, lead).catch(() => null);
    asked.set(key, answer);
  }
  return answer;
}

async function find(name: string, lead: string): Promise<string | null> {
  const wanted = foldForMatch(name);
  const by = foldForMatch(lead);
  const found = (await searchTracks(`${lead} ${name}`)).find(
    (track) =>
      foldForMatch(leadArtist(track.artistName)) === by &&
      (foldForMatch(plainTitle(track.title, track.artistName)) === wanted || foldForMatch(track.short) === wanted)
  );
  // The search answers with its middling size; the same picture is to be had at a thousand across, for a cover drawn as large as a card's.
  return found?.cover?.replace(/\/\d+x\d+-/, '/1000x1000-') ?? null;
}
