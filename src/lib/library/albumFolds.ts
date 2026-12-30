import { useSyncExternalStore } from 'react';

import { readSetting, SETTINGS, writeSetting } from '../db/index';
import { foldsOf, keptFolds, type Folds } from '../media/albumLines.ts';
import { createStore } from '../ui/store.ts';

/** Which records of the albums list are folded, read once and kept (`library:albums:folded`). */
const folds = createStore<Folds | null>(null);

export function albumFolds(): Folds {
  let now = folds.get();
  if (now == null) {
    now = foldsOf(readSetting(SETTINGS.libraryAlbumsFolded));
    folds.set(now);
  }
  return now;
}

/** The records folded as [next] says, kept for the next time the library is opened. */
export function setAlbumFolds(next: Folds): void {
  folds.set(next);
  writeSetting(SETTINGS.libraryAlbumsFolded, keptFolds(next));
}

export function useAlbumFolds(): Folds {
  return useSyncExternalStore(folds.subscribe, albumFolds);
}
