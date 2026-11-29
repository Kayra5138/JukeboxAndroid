import { useLocalSearchParams } from 'expo-router';

import { AddTapesPage } from '../../../components/tapes/AddTapesPage';

/** Tapes, fetched, opened with words to look for from a search: see `AddTapesPage`, which the tapes view opens as a card. */
export default function AddTapesScreen() {
  const asked = useLocalSearchParams<{ q?: string; run?: string }>();
  return <AddTapesPage asked={asked} />;
}
