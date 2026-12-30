import type { Tag } from './tags.ts';

/**
 * Every track's tags as one string.
 *
 * A library has several tags to a song, and each row of a query is brought
 * over to JavaScript by itself, its values one by one: thousands of them, read
 * before the first page can be drawn. Written out by the database and read
 * back whole, they are one row.
 */
export const ALL_TAGS = `
  SELECT json_group_array(json_array(track_id, tag, position, source) ORDER BY track_id, position) AS packed
  FROM track_tags`;

/** What {@link ALL_TAGS} answered, as each track's tags in their order. */
export function tagsByTrack(packed: string): Map<string, Tag[]> {
  const byTrack = new Map<string, Tag[]>();
  for (const [trackId, tag, position, source] of JSON.parse(packed) as [string, string, number, Tag['source']][]) {
    const entry = { tag, position, source };
    const list = byTrack.get(trackId);
    if (list) list.push(entry);
    else byTrack.set(trackId, [entry]);
  }
  return byTrack;
}
