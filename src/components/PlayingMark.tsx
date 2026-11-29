import { PlayingIcon } from './Icons';
import { useSomethingPlaying } from '../lib/player/current';

/**
 * The mark of the one playing, wherever it is shown: beside a song's name, on
 * a record's cover, under the rack. Its bars move while the player plays and
 * stand still while it is paused (`PlayingIcon`).
 */
export function PlayingMark({ size, color }: { size?: number; color?: string }) {
  return <PlayingIcon size={size} color={color} moving={useSomethingPlaying()} />;
}
