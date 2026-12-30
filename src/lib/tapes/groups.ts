import { folderKey } from '../media/folders.ts';
import { inSeriesOrder } from './order.ts';
import { TAPE_FOLDERS } from './rule.ts';

/** A tape as a part of one: what the grouping reads of a track. */
export type TapePart = { id: string; title: string; artist: string | null; folder: string | null; filename: string | null };

/** A followed podcast, as far as a tape's name and picture go. */
export type TapeShow = { feedUrl: string; title: string; author: string | null; image: string | null };

/**
 * One tape as the library lists it: a followed show and its episodes, a book
 * of numbered parts, a folder of several (one channel's videos), or a file on
 * its own. [name] and [by] are what it is shown as, [image] a picture of its
 * own where it has one (a show's), its parts in their order.
 */
export type TapeGroup<T extends TapePart> = {
  key: string;
  kind: 'show' | 'book' | 'folder' | 'single';
  name: string;
  by: string | null;
  image: string | null;
  parts: T[];
  /** A show's feed, which it is known by; null for the rest. */
  feed: string | null;
  /** The folder of a book's or a folder's parts as it is written, which its page is opened by; null for the rest. */
  folder: string | null;
};

/**
 * The tapes, grouped as the library's Tapes view shows them, and by which it
 * shows them (2 Dec, for the recap's cards of them; the library's since 4 Dec): a track of a followed show under that show, a
 * folder of two or more under its folder's name, a folder whose files are
 * numbered parts a book, and anything else a tape of its own. Not the Tapes
 * folder itself: what is put loose in it is nothing's parts. [showOf] says
 * which followed show a track is an episode of, if any.
 */
export function tapeGroupsOf<T extends TapePart>(tapes: readonly T[], showOf: (track: T) => TapeShow | null): TapeGroup<T>[] {
  const shows = new Map<string, { show: TapeShow; parts: T[] }>();
  const loose: T[] = [];
  for (const track of tapes) {
    const show = showOf(track);
    if (!show) loose.push(track);
    else shows.set(show.feedUrl, { show, parts: [...(shows.get(show.feedUrl)?.parts ?? []), track] });
  }

  const folders = new Map<string, T[]>();
  for (const track of loose) {
    const key = folderKey(track.folder ?? '').toLowerCase();
    folders.set(key, [...(folders.get(key) ?? []), track]);
  }

  const groups: TapeGroup<T>[] = [...shows.values()].map(({ show, parts }) => ({
    key: `series:${show.feedUrl}`,
    kind: 'show',
    name: show.title,
    by: show.author,
    image: show.image,
    parts: inSeriesOrder(parts),
    feed: show.feedUrl,
    folder: null,
  }));
  const placed = new Set<string>();
  for (const track of loose) {
    const folder = folderKey(track.folder ?? '');
    const key = folder.toLowerCase();
    const together = folders.get(key) ?? [];
    const name = folder.split('/').pop() ?? '';
    if (together.length < 2 || !name || (TAPE_FOLDERS as readonly string[]).includes(name.toLowerCase())) {
      groups.push({ key: track.id, kind: 'single', name: track.title, by: track.artist, image: null, parts: [track], feed: null, folder: null });
      continue;
    }
    if (placed.has(key)) continue;
    placed.add(key);
    const parts = inSeriesOrder(together);
    const numbered = parts.some((part) => /^\d{1,4} - /.test(part.filename ?? ''));
    groups.push({ key: `book:${key}`, kind: numbered ? 'book' : 'folder', name, by: parts[0]?.artist ?? null, image: null, parts, feed: null, folder });
  }
  return groups;
}
