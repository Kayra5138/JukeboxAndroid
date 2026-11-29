/**
 * Whether [tracks], a record or a list, are what is playing shuffled: the
 * queue begins with every one of them and nothing else, in an order that is
 * not their own. However it was shuffled, by its own button or the page's;
 * played in its own order, or from somewhere else that holds more than it
 * (the library's tracks), it is not. Songs found to follow it may come after.
 *
 * Nothing here knows about React, so it can be tested.
 */
export function isDealt(queue: readonly { id: string }[], tracks: readonly { id: string }[]): boolean {
  const count = tracks.length;
  if (count < 2 || queue.length < count) return false;
  const wanted = new Set(tracks.map((track) => track.id));
  const seen = new Set<string>();
  let inOrder = true;
  for (let at = 0; at < count; at += 1) {
    const id = queue[at].id;
    if (!wanted.has(id) || seen.has(id)) return false;
    seen.add(id);
    if (id !== tracks[at].id) inOrder = false;
  }
  return !inOrder;
}

/**
 * Whether the queue was started from [ids]: it begins with every one of them
 * and nothing else, in whatever order, as a record, a list or a shelf played
 * or shuffled from its own buttons begins. Songs found to follow may come
 * after. Played from somewhere holding them and more (the library's tracks),
 * it was not; nor is it once anything else has been played.
 */
export function startsWith(queue: readonly { id: string }[], ids: ReadonlySet<string>): boolean {
  const count = ids.size;
  if (count === 0 || queue.length < count) return false;
  const seen = new Set<string>();
  for (let at = 0; at < count; at += 1) {
    const id = queue[at].id;
    if (!ids.has(id) || seen.has(id)) return false;
    seen.add(id);
  }
  return true;
}
