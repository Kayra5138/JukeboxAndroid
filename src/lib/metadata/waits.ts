import { NativeModule, requireOptionalNativeModule } from 'expo';

import { scheduleWith, type Scheduler } from './http';

/**
 * The waits of `http.ts` kept natively as well as by a timer, from the start
 * of every run. React Native's timers are driven by the screen's frames and
 * stand still with the app behind the screen, or run with no screen at all: a
 * task the phone woke the app for stopped at its first wait and stayed there.
 * Handed over from `index.ts` for that, and not by the screens' layout, which
 * such a run never reaches (28 Dec).
 */

declare class WorkModule extends NativeModule<{ onStop: () => void }> {
  afterAsync(ms: number): Promise<void>;
  hold(channel: string, title: string, text: string, stop: string, done: number, total: number): boolean;
  release(): void;
}

export const work = requireOptionalNativeModule<WorkModule>('JukeboxWork');

/**
 * A timer and a native wait for the same moment, whichever answers first.
 *
 * The timer, because it is what keeps time in front of the screen and costs
 * nothing; the native wait, because it is answered behind it. A wait called
 * off is let go of on this side, and the native one, when it comes, finds
 * nothing to do.
 */
function bothWays(native: WorkModule): Scheduler {
  return (ms, then) => {
    let live = true;
    const fire = () => {
      if (!live) return;
      live = false;
      clearTimeout(timer);
      then();
    };
    const timer = setTimeout(fire, ms);
    native.afterAsync(ms).then(fire, () => {});
    return () => {
      live = false;
      clearTimeout(timer);
    };
  };
}

if (work) scheduleWith(bothWays(work));
