import { useFonts } from 'expo-font';

/**
 * The recap's poster type (2 Dec, Kayra): Fira Sans Condensed at its
 * heaviest, for the numbers a card is about, set as large as the card is
 * wide. Bundled, cut down to the scripts the app writes in (Latin, Greek,
 * Cyrillic); Japanese and Chinese fall back to the phone's own. Its licence
 * is the SIL Open Font License (`assets/fonts/FiraSans-OFL.txt`,
 * `lib/about/credits.ts`).
 */
export const POSTER_FONT = 'FiraSansCondensed-Heavy';

/** Whether the poster type is ready to draw with: loaded, or failed and left to the phone's own. */
export function usePosterFont(): boolean {
  const [loaded, error] = useFonts({ [POSTER_FONT]: require('../../../assets/fonts/FiraSansCondensed-Heavy.ttf') });
  return loaded || error != null;
}
