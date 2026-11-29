import { useLandscape } from './layout';
import { allFloat, floatsFrom, type Floats } from './floats.ts';
import { miniFloating } from './miniPlayer';
import { bottomMerged, tabFloating } from './tabFloating';
import { topFloating, topMerged } from './topFloating';

/*
  Which bars float: the top bar, the tabs and the bar of what is playing,
  each a pane of glass clear of the edges or a strip across the screen, each
  on a switch of its own (26 Nov, Kayra), and all three floating and each a
  pane apart unless set otherwise (29 Nov, Kayra).

  One switch turns all three at once, and shows on where all three float;
  each bar's own, and how they are joined, are folded under it for whoever
  wants them otherwise (Settings → Screen layout). Sideways they float all
  together or not at all: a rail of glass beside a strip across the top, or a
  card for what is playing beside a frame, looked like two apps (29 Nov,
  Kayra); there one floating is all of them floating.

  Everything that draws a bar asks here (`useFloats`), and nothing reads the
  switches underneath but the page that sets them.
*/

export type { Floats };

/** Which bars float, now: see above. */
export function useFloats(): Floats {
  const set = {
    top: topFloating.useOn(),
    tabs: tabFloating.useOn(),
    mini: miniFloating.useOn(),
    topMerged: topMerged.useOn(),
    bottomMerged: bottomMerged.useOn(),
  };
  return floatsFrom(set, useLandscape());
}

/** Whether the top bar floats. */
export function useTopFloats(): boolean {
  return useFloats().top;
}

/** Whether the bar of what is playing floats. */
export function useMiniFloats(): boolean {
  return useFloats().mini;
}

/** Whether all three float, as set: the one switch for them. */
export function useAllFloat(): boolean {
  const tabs = tabFloating.useOn();
  // The bar of what is playing floats with the tabs, whatever its own switch says.
  return allFloat({ top: topFloating.useOn(), tabs, mini: miniFloating.useOn() || tabs });
}

/** All three bars floating, or none. */
export function setAllFloat(on: boolean): void {
  topFloating.set(on);
  tabFloating.set(on);
  miniFloating.set(on);
}
