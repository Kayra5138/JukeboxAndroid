import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import { loadLanguage } from '../i18n/index';
import { syncNative } from './native';
import { syncNow } from './session';

const TASK = 'jukebox-sync';

TaskManager.defineTask(TASK, async () => {
  const native = syncNative;
  if (!native) return BackgroundTask.BackgroundTaskResult.Success;
  // Run with no screen, so nothing has read the language yet: Favorites, where a heart from the computer is the first, is named in it.
  loadLanguage();
  let failed = false;
  for (const device of native.syncPaired()) {
    // A computer that is not there, away from home or asleep, is no failure: the next run tries again.
    await syncNow(device.id).catch((error: unknown) => {
      console.log(`sync: in the background with ${device.name} not now: ${String(error)}`);
      failed = true;
    });
  }
  return failed ? BackgroundTask.BackgroundTaskResult.Failed : BackgroundTask.BackgroundTaskResult.Success;
});

/** The least time between two syncs with the app closed that the phone is asked for: Android's own least, a quarter of an hour. */
const EVERY_MINUTES = 15;

/**
 * Has the phone sync with its computers now and then with the app closed as
 * well as open (docs/sync-protocol.md §5, "When"), while it is paired with
 * any. Paired with none, nothing is asked of the phone, and the task is taken
 * away. Asked as the app starts, and as a computer is paired or unpaired.
 */
export async function scheduleSyncs(): Promise<void> {
  try {
    const paired = (syncNative?.syncPaired() ?? []).length > 0;
    if (!paired) {
      if (await TaskManager.isTaskRegisteredAsync(TASK)) await BackgroundTask.unregisterTaskAsync(TASK);
    } else {
      await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: EVERY_MINUTES });
    }
  } catch (error) {
    console.warn('Could not schedule syncs', error);
  }
}
