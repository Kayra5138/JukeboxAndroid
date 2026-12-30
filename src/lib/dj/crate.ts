import { useSyncExternalStore } from 'react';
import { readSetting, SETTINGS, writeSetting } from '../db/index';
import { createStore } from '../ui/store';

/** The crate as it is kept: track ids, in the order gathered. */
function read(): string[] {
  try {
    const kept: unknown = JSON.parse(readSetting(SETTINGS.djCrate) ?? '[]');
    return Array.isArray(kept) ? kept.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

let crate: ReturnType<typeof createStore<readonly string[]>> | null = null;
const store = () => (crate ??= createStore<readonly string[]>(read()));

/**
 * The crate (8 Dec, Kayra): the songs gathered before a set to be put on the
 * decks one after another, as a DJ's crate of records. A song is put in or
 * taken out by holding it among the songs; kept from one opening of the
 * screen to the next.
 */
export function useCrate(): readonly string[] {
  return useSyncExternalStore(store().subscribe, store().get);
}

/** [trackId] put in the crate, at its end, or taken out of it; whether it is in it now. */
export function toggleInCrate(trackId: string): boolean {
  const now = store().get();
  const next = now.includes(trackId) ? now.filter((id) => id !== trackId) : [...now, trackId];
  store().set(next);
  writeSetting(SETTINGS.djCrate, JSON.stringify(next));
  return next.includes(trackId);
}

const played = createStore<ReadonlySet<string>>(new Set());

/** The songs put on a deck since the screen was opened: "played this set", shown faint and ticked among the songs. */
export function usePlayedThisSet(): ReadonlySet<string> {
  return useSyncExternalStore(played.subscribe, played.get);
}

export function markPlayed(trackId: string): void {
  if (played.get().has(trackId)) return;
  played.set(new Set([...played.get(), trackId]));
}

/** A new set: the screen opened again. */
export function newSet(): void {
  played.set(new Set());
}
