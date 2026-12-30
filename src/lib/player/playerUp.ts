import { use, useSyncExternalStore } from 'react';

import { useTabOpen } from '../ui/tabOpen';
import { createStore } from '../ui/store';
import { OverPlayer } from './overPlayer';

/**
 * Whether the player is up and in sight, for what is drawn under it to stop
 * moving meanwhile. Told by its host (`NowPlayingSheet`), and apart from it so
 * that a row's own mark can ask without bringing the whole player in.
 */
export const playerUp = createStore(false);

export function usePlayerUp(): boolean {
  return useSyncExternalStore(playerUp.subscribe, playerUp.get);
}

/**
 * Whether what is drawn here can be seen, as far as the player and the tabs
 * go: in the player, while it is up and not put away under a page it opened;
 * anywhere else, while its tab is the open one and the player is not over it.
 * A row scrolled out of its list, or a page under another, is not told apart.
 */
export function useInView(): boolean {
  const inPlayer = use(OverPlayer) != null;
  const up = usePlayerUp();
  const tabOpen = useTabOpen();
  return inPlayer ? up : tabOpen && !up;
}
