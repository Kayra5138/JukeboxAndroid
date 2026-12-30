import type { Track } from '../types.ts';

/**
 * The player, for what starts or stops it from outside any screen: the
 * computer taking over what plays here, handing what it plays to this
 * phone, or changing what plays here while both play it (`lib/sync/live.ts`). The player's own actions live in its
 * provider, and are lent here by `RemotePlayer`, mounted inside it; null
 * until it is.
 */
export type Remote = {
  /** [tracks] played from [index], [positionSec] into it. */
  play(tracks: Track[], index: number, positionSec: number): Promise<void>;
  /** The same, loaded and held paused, to be played at a moment chosen elsewhere. */
  load(tracks: Track[], index: number, positionSec: number): Promise<void>;
  pause(): Promise<void>;
  /** [tracks] added to the queue, in their order, to follow what plays or at its end. */
  add(tracks: Track[], where: 'next' | 'end'): Promise<void>;
  /** The queue's row [index] taken out, or moved from [from] to [to]: places in the whole queue. */
  remove(index: number): Promise<void>;
  move(from: number, to: number): Promise<void>;
  /** The queue rearranged, what plays kept where it is. */
  shuffle(): Promise<void>;
  /** The music's speed, and its pitch where it is given apart. */
  speed(speed: number, pitch?: number): Promise<void>;
};

let lent: Remote | null = null;

export function lendRemote(remote: Remote | null): void {
  lent = remote;
}

export function remotePlayer(): Remote | null {
  return lent;
}
