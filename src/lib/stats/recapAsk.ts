import { useSyncExternalStore } from 'react';

import { createStore } from '../ui/store';
import type { Which } from './period';

/**
 * The year's recap asked for from outside Stats (the notice of it, 2 Dec,
 * Kayra): Stats, wherever it is, turns to that year and opens the recap once
 * the year is read. Taken by Stats as it is seen.
 */
const asked = createStore<{ which: Which } | null>(null);

export function askYearRecap(which: Which): void {
  asked.set({ which });
}

export function useRecapAsk(): { which: Which } | null {
  return useSyncExternalStore(asked.subscribe, asked.get);
}

export function recapAskTaken(): void {
  asked.set(null);
}
