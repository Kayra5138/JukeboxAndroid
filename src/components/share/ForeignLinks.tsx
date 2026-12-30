import { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import JukeboxAudio from '../../../modules/jukebox-audio';
import { TextButton } from '../Button';
import { LinkRow } from '../settings/rows';
import { readSetting, SETTINGS, writeSetting } from '../../lib/db/index';
import { useT } from '../../lib/i18n/index';
import { makeStyles } from '../../lib/theme/index';
import { LEADING, SPACE, TYPE } from '../../lib/theme/measures';

/**
 * Whether YouTube Music's and Spotify's song links, tapped, open in the app
 * (4 Dec, Kayra): they are not the app's own addresses, and from Android 12
 * the phone sends them here only once somebody adds them under the app's
 * "Open by default" (`ForeignLinks.kt`). Read again whenever the app comes
 * back to the front, which is how it comes back from that screen. Null
 * before Android 12, where the phone asks which app at the tap.
 */
type LinksOpen = { youtube: boolean; spotify: boolean } | null;

function readOpen(): LinksOpen {
  try {
    const said = JukeboxAudio.foreignLinksOpen?.();
    return said ? { youtube: said['music.youtube.com'] === true, spotify: said['open.spotify.com'] === true } : null;
  } catch {
    return null;
  }
}

function useLinksOpen(): LinksOpen {
  const [open, setOpen] = useState(readOpen);
  useEffect(() => {
    const back = AppState.addEventListener('change', (state) => {
      if (state === 'active') setOpen(readOpen());
    });
    return () => back.remove();
  }, []);
  return open;
}

function openLinkSettings(): void {
  try {
    JukeboxAudio.openLinkSettings?.();
  } catch {
    // Nowhere to go on this phone: the row says what to look for all the same.
  }
}

/** The row in Settings: whether they open here, and the way to the screen where that is set. */
export function ForeignLinksRow() {
  const t = useT();
  const said = t.share.links;
  const open = useLinksOpen();
  const value =
    open == null
      ? null
      : open.youtube && open.spotify
        ? said.on
        : open.youtube
          ? said.only('YouTube Music')
          : open.spotify
            ? said.only('Spotify')
            : said.off;
  return <LinkRow title={said.title} value={value} hint={said.hint} onPress={openLinkSettings} />;
}

/**
 * Said once on a shared song's page, where it has come from YouTube Music
 * or Spotify by their share button and their links do not yet open here:
 * that a tap on one could, and the way to it. Gone for good once put away,
 * and of itself once they open here.
 */
export function ForeignLinksNote() {
  const t = useT();
  const said = t.share.links;
  const styles = useStyles();
  const open = useLinksOpen();
  const [told, setTold] = useState(() => readSetting(SETTINGS.foreignLinksTold) === 'true');
  if (told || open == null || (open.youtube && open.spotify)) return null;
  const putAway = () => {
    writeSetting(SETTINGS.foreignLinksTold, 'true');
    setTold(true);
  };
  return (
    <View style={styles.note}>
      <Text style={styles.text}>{said.note}</Text>
      <View style={styles.answers}>
        <TextButton label={said.setUp} onPress={openLinkSettings} />
        <TextButton label={said.notNow} tone="plain" onPress={putAway} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    note: { gap: SPACE.xs, paddingTop: SPACE.l },
    text: { color: c.textMuted, fontSize: TYPE.small, lineHeight: LEADING.small },
    answers: { flexDirection: 'row', gap: SPACE.l },
  })
);
