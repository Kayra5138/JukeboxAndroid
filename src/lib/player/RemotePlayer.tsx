import { useEffect } from 'react';

import JukeboxAudio from '../../../modules/jukebox-audio/index.ts';
import { usePlayerActions } from './PlayerProvider';
import { lendRemote } from './remote.ts';

/** Lends the player's actions to what starts it from outside any screen (`remote.ts`): mounted inside the player's provider. */
export function RemotePlayer() {
  const { playQueue, playNext, addToQueue, removeFromQueue, moveInQueue, shuffleQueue, setSpeed, setPitch } = usePlayerActions();
  useEffect(() => {
    lendRemote({
      play: (tracks, index, positionSec) => playQueue(tracks, index, { at: positionSec }),
      load: (tracks, index, positionSec) => playQueue(tracks, index, { at: positionSec, paused: true }),
      pause: async () => {
        await JukeboxAudio.pauseAsync();
      },
      add: async (tracks, where) => {
        // Each to follow what plays, the last first, so that they follow it in their order.
        if (where === 'next') for (const track of [...tracks].reverse()) await playNext(track);
        else for (const track of tracks) await addToQueue(track);
      },
      remove: removeFromQueue,
      move: moveInQueue,
      shuffle: shuffleQueue,
      speed: async (speed, pitch) => {
        await setSpeed(speed);
        if (pitch != null) await setPitch(pitch);
      },
    });
    return () => lendRemote(null);
  }, [playQueue, playNext, addToQueue, removeFromQueue, moveInQueue, shuffleQueue, setSpeed, setPitch]);
  return null;
}
