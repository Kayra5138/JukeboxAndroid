import { AppState } from 'react-native';

import { syncNative } from './native';
import { keepsOpen, linked, syncNow, syncing } from './session';

/** How long after the app opens it first syncs: what it opens to is drawn first. */
const AFTER_OPENING_MS = 2_000;

/** How often it syncs while it is in front and linked: the open link carries the rest as it changes. */
const EVERY_MS = 5 * 60_000;

/**
 * How often it tries while it is in front or music plays and there is no
 * link (11 Dec, Kayra: tried too seldom). A computer that is not there
 * answers at once, or within a couple of seconds asleep (`SyncLink`), and the
 * link once made stays open, so it costs next to nothing.
 */
const UNLINKED_EVERY_MS = 15_000;

/** The least time between two tries it starts by itself, so that a hello and a tick together are one. */
const AT_LEAST_MS = 5_000;

let last = 0;

/**
 * With every computer this phone is paired with, quietly: what was changed
 * here and there kept in step without a button (docs/sync-protocol.md §5,
 * "When"). A computer that is not there, away from home or switched off, is
 * not mentioned; Sync now says why where it is pressed.
 */
async function syncAll(): Promise<void> {
  const native = syncNative;
  if (!native || syncing() || Date.now() - last < AT_LEAST_MS) return;
  last = Date.now();
  for (const device of native.syncPaired()) {
    await syncNow(device.id).catch((error: unknown) => console.log(`sync: with ${device.name} not now: ${String(error)}`));
  }
}

/**
 * The syncs the phone starts by itself: as the app opens and every time it
 * comes to the front; every quarter of a minute while it is in front or music
 * plays and there is no link; every few minutes while there is; and at once
 * when a computer says it is there (§2 `hello`), which is listened for while
 * the app is in front: the computer cannot reach the phone, and says so as
 * Jukebox opens on it. Begun once from the root layout; answers the way to
 * stop. Paired with nothing, each one reads the list of computers and stops.
 */
export function keepSyncing(): () => void {
  const opening = setTimeout(() => void syncAll(), AFTER_OPENING_MS);
  const every = setInterval(() => {
    if (AppState.currentState === 'active') void syncAll();
  }, EVERY_MS);
  const unlinked = setInterval(() => {
    if (keepsOpen() && !linked()) void syncAll();
  }, UNLINKED_EVERY_MS);
  const hear = (on: boolean) => syncNative?.syncHear?.(on);
  hear(AppState.currentState === 'active');
  const returning = AppState.addEventListener('change', (state) => {
    hear(state === 'active');
    // Into the front: tried at once, a try a moment ago or not.
    if (state === 'active') {
      last = 0;
      void syncAll();
    }
  });
  const hello = syncNative?.addListener('onSyncHello', ({ id, address }) => {
    const native = syncNative;
    if (!native || linked() || syncing() || !native.syncPaired().some((device) => device.id === id)) return;
    // Where it says it is now, tried first: it may have moved since it was last reached.
    try {
      native.syncAddress(id, address);
    } catch {
      return;
    }
    console.log(`sync: ${id} said hello from ${address}`);
    last = Date.now();
    void syncNow(id).catch((error: unknown) => console.log(`sync: after hello, not now: ${String(error)}`));
  });
  return () => {
    clearTimeout(opening);
    clearInterval(every);
    clearInterval(unlinked);
    returning.remove();
    hello?.remove();
    hear(false);
  };
}
