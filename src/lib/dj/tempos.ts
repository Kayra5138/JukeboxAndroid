import { useSyncExternalStore } from 'react';
import { createStore } from '../ui/store';
import { djNative } from './native';

/** How often the tempos found are read again while the library is being listened to. */
const READ_MS = 3000;

const found = createStore<Readonly<Record<string, number>>>({});
const keys = createStore<Readonly<Record<string, number>>>({});
const scanned = createStore<{ done: number; total: number }>({ done: 0, total: 0 });

/**
 * The library's tempos and keys, found in the background while the DJ screen is open
 * (`dj/BpmScan.kt`): started with the songs of the library, read again every
 * few seconds while it goes, stopped by what this answers.
 */
export function scanTempos(trackIds: string[]): () => void {
  djNative?.djScan(trackIds);
  const read = () => {
    void djNative?.djFoundBpmsAsync().then((all) => found.set(all)).catch(() => {});
    void djNative?.djFoundKeysAsync?.().then((all) => keys.set(all)).catch(() => {});
    const now = djNative?.djScanned();
    if (now) scanned.set(now);
  };
  read();
  const timer = setInterval(read, READ_MS);
  return () => {
    clearInterval(timer);
    djNative?.djScanStop();
  };
}

/** Every tempo found, by track id; 0 where none was. */
export function useFoundTempos(): Readonly<Record<string, number>> {
  return useSyncExternalStore(found.subscribe, found.get);
}

/** Every key heard, by track id; -1 where none was (`lib/dj/keys.ts`). */
export function useFoundKeys(): Readonly<Record<string, number>> {
  return useSyncExternalStore(keys.subscribe, keys.get);
}

/** How far the library has been listened to. */
export function useScanned(): { done: number; total: number } {
  return useSyncExternalStore(scanned.subscribe, scanned.get);
}

/** A song's tempo: as it was put right by hand ([said], `useSavedBpms`), or as it was found; null while neither is known. */
export function tempoOf(trackId: string, found: Readonly<Record<string, number>>, said: Readonly<Record<string, number>>): number | null {
  const right = said[trackId];
  if (right != null && right > 0) return right;
  const heard = found[trackId];
  return heard != null && heard > 0 ? heard : null;
}
