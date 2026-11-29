import { StyleSheet, Text, View } from 'react-native';
import { LEADING, SPACE, TYPE } from '../../lib/theme/measures';

import { CardScroll, Dialog } from '../Dialog';
import { MinusIcon, PlusIcon } from '../Icons';
import { useT } from '../../lib/i18n/index';
import { makeStyles } from '../../lib/theme/index';

/**
 * What Discover is, where its songs come from and what the two buttons on a
 * row do: behind the "i" over the list.
 *
 * It used to stand over the list as three sentences, every day, between the
 * heading and the first song. It is read once, by somebody who has just
 * found the screen, and is then a paragraph in the way of the songs. A card
 * over the list, as the app's small questions are, and not a page of its
 * own: what it says is short, and the list is still there behind it (24 Nov,
 * Kayra).
 */
export function DiscoverAbout({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useT();
  const styles = useStyles();
  const said = t.discover.about;
  return (
    <Dialog
      visible={visible}
      onClose={onClose}
      title={said.heading}
      edge
      crossed>
      <CardScroll contentStyle={styles.body}>
        <Text style={styles.text}>{said.what}</Text>
        {/* Why a new install, with nothing played, has a list at all. */}
        <Text style={styles.text}>{t.welcome.discoverEarly}</Text>
        <Text style={styles.text}>{said.source}</Text>
        {/* Each button beside what it does, drawn as it is on a row. */}
        <View style={styles.pair}>
          <View style={styles.sign}>
            <PlusIcon size={18} />
          </View>
          <Text style={styles.signText}>{said.keep}</Text>
        </View>
        <View style={styles.pair}>
          <View style={styles.sign}>
            <MinusIcon size={18} />
          </View>
          <Text style={styles.signText}>{said.exclude}</Text>
        </View>
        <Text style={styles.text}>{said.room}</Text>
      </CardScroll>
    </Dialog>
  );
}

const useStyles = makeStyles((c) => StyleSheet.create({
  body: { paddingHorizontal: SPACE.l, gap: SPACE.m },
  text: { color: c.textSecondary, fontSize: TYPE.small, lineHeight: LEADING.small },
  pair: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.m },
  sign: { width: 24, height: 20, alignItems: 'center', justifyContent: 'center' },
  signText: { flex: 1, color: c.textSecondary, fontSize: TYPE.small, lineHeight: LEADING.small },
}));
