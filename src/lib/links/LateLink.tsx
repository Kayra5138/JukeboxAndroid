import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState, Linking } from 'react-native';

import { missedPage } from './late.ts';

/**
 * A link the app was opened with, taken where it says where the router let
 * it go, rather than leaving the app at the library.
 *
 * The router asks for the link it was opened with the moment it is drawn,
 * and waits for the answer only 150 ms (expo-router's
 * `getInitialURLWithTimeout`). From cold the script is busy with everything
 * else then, and the answer comes later: a YouTube link tapped while the
 * app was not running opened the library, and only a second tap the song
 * (21 Dec, Kayra). Woken behind the screen first — for its podcasts, a
 * backup, a download — the window is not yet the one the link can be read
 * from, and the answer is that there is none.
 *
 * So the link is asked for again here, as the app is first in front, and
 * waited for as long as it takes; where it names a page the router is not
 * on, that page is opened over where the router started. Where the router
 * had it in time, nothing here does anything. Draws nothing.
 */
export function LateLink() {
  const router = useRouter();
  const path = usePathname();
  const here = useRef(path);

  useEffect(() => {
    here.current = path;
  }, [path]);

  useEffect(() => {
    let gone = false;
    const look = () =>
      void Linking.getInitialURL()
        .catch(() => null)
        .then((url) => {
          const page = gone ? null : missedPage(url, here.current);
          if (page) router.push(page as never);
        });
    if (AppState.currentState === 'active') {
      look();
      return () => {
        gone = true;
      };
    }
    const watch = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      watch.remove();
      look();
    });
    return () => {
      gone = true;
      watch.remove();
    };
  }, [router]);

  return null;
}
