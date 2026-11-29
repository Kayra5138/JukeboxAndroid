import { Redirect } from 'expo-router';

/**
 * Where the themes were a screen of their own. They are shelves at the top
 * of Look & feel now (28 Nov, Kayra); anything that still opens this, a
 * search result or a link from before, is taken there.
 */
export default function ThemesScreen() {
  return <Redirect href="/settings-look" />;
}
