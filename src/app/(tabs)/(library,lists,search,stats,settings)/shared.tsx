import { useLocalSearchParams } from 'expo-router';

import { SharedSongPage } from '../../../components/share/SharedSongPage';

/** A song sent as a link, opened from it: see `SharedSongPage`. */
export default function SharedScreen() {
  const { song } = useLocalSearchParams<{ song?: string }>();
  return <SharedSongPage code={song} />;
}
