import { PlayingIcon } from './Icons';
import { useSomethingPlaying } from '../lib/player/current';
import { useInView } from '../lib/player/playerUp';

/**
 * The mark of the one playing, wherever it is shown: beside a song's name, on
 * a record's cover, under the rack. Its bars move while the player plays and
 * stand still while it is paused (`PlayingIcon`), and where it is not to be
 * seen: on a page under the open player or in a tab behind the open one, they
 * went on for as long as music played, and one thing moving has the phone go
 * over the whole of the app at every frame.
 */
export function PlayingMark({ size, color }: { size?: number; color?: string }) {
  const inView = useInView();
  const playing = useSomethingPlaying();
  return <PlayingIcon size={size} color={color} moving={playing && inView} />;
}
