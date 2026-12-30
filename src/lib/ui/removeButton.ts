import { useSyncExternalStore } from 'react';

import { readSetting, SETTINGS, whenChangedElsewhere, writeSetting } from '../db/index';
import { createStore } from './store';

/** Where a row with a cross is: the player's queue, or a list's page. */
export type CrossPlace = 'queue' | 'lists';

/**
 * Whether the cross at the end of each row is drawn, in the queue and in
 * lists each on its own (24 Nov, Kayra): wanted in one and not the other. On
 * unless turned off, as it always was. Without it a song is taken out by
 * swiping its row to the left, or from its menu, and both work with it as
 * well. Held where every row is watching, like the three dots
 * (`moreButton.ts`), so that a switch in Settings is every row at once.
 */
function crossSetting(key: string) {
  let loaded = false;
  const shown = createStore(true);
  const current = (): boolean => {
    if (!loaded) {
      loaded = true;
      try {
        shown.set(readSetting(key) !== 'false');
      } catch {
        // Shown, as on a new install.
      }
    }
    return shown.get();
  };
  // Turned on the computer (a sync): read again.
  whenChangedElsewhere([key], () => {
    loaded = false;
    current();
  });
  return {
    subscribe: shown.subscribe,
    current,
    set(on: boolean) {
      loaded = true;
      shown.set(on);
      writeSetting(key, on ? 'true' : 'false');
    },
  };
}

const CROSSES: Record<CrossPlace, ReturnType<typeof crossSetting>> = {
  queue: crossSetting(SETTINGS.removeButtonQueue),
  lists: crossSetting(SETTINGS.removeButtonLists),
};

export function useRemoveButtonShown(place: CrossPlace): boolean {
  const cross = CROSSES[place];
  return useSyncExternalStore(cross.subscribe, cross.current);
}

export function setRemoveButtonShown(place: CrossPlace, on: boolean): void {
  CROSSES[place].set(on);
}
