import { useLocalSearchParams } from 'expo-router';

import { SharedSongPage } from '../../../components/share/SharedSongPage';

/** A song sent as a link, or a link of YouTube Music's or Spotify's, opened from it: see `SharedSongPage`. */
export default function SharedScreen() {
  const { song, from } = useLocalSearchParams<{ song?: string; from?: string }>();
  return <SharedSongPage code={song} from={from} />;
}
