/**
 * How songs can be shared, one button asking which (2 Dec, Kayra): as a
 * link, which opens the song in Jukebox wherever it is installed and sends
 * no file (`song.ts`); as a sound, which a chat plays where it is; or as a
 * document, the file itself kept as it came (`TrackShare.kt`).
 */
export type ShareWay = 'link' | 'sound' | 'document';

/**
 * The ways [songs] can go, in the order they are offered: a link for a
 * single song and not a tape, a recording of somebody's own that is in
 * nobody else's library; a sound or a document where any of them is a file
 * of the phone's library that can be handed on ([file]). One way is done
 * without asking, and none is no button. Pure.
 */
export function shareWays<T>(
  songs: readonly T[],
  { file, tape }: { file: (song: T) => boolean; tape: (song: T) => boolean }
): ShareWay[] {
  const ways: ShareWay[] = [];
  if (songs.length === 1 && !tape(songs[0]!)) ways.push('link');
  if (songs.some(file)) ways.push('sound', 'document');
  return ways;
}
