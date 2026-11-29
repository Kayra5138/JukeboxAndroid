let revision = 0;
const listeners = new Set<() => void>();
export const artworkRevision = () => revision;
export function subscribeArtwork(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function artworkChanged() {
  revision += 1;
  for (const listener of listeners) listener();
}

/*
  Covers found for what draws many at once without a hook for each (a close
  wall's rows, `CoverRow`): told once a frame however many were found in it,
  and not through `artworkChanged`, which has every cover on screen asked
  again.
*/
let found = 0;
let foundSoon: ReturnType<typeof setTimeout> | null = null;
const finders = new Set<() => void>();
export const coversFound = () => found;
export function subscribeFound(listener: () => void) {
  finders.add(listener);
  return () => { finders.delete(listener); };
}
export function coverFound() {
  if (foundSoon != null) return;
  foundSoon = setTimeout(() => {
    foundSoon = null;
    found += 1;
    for (const listener of finders) listener();
  }, 16);
}
