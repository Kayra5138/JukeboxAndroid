import { StyleSheet, Text, View } from 'react-native';

import { CardScroll, Dialog } from '../Dialog';
import { Image } from '../Picture';
import { useT } from '../../lib/i18n/index';
import { makeStyles } from '../../lib/theme/index';
import { LEADING, SPACE, TYPE } from '../../lib/theme/measures';
import { openLink } from '../../lib/ui/openLink';
import { durationLabel, type YouTubeResult } from '../../lib/youtube/types';

/**
 * Everything known of a video or a list found, on the card a hold on its row
 * opens (21 Dec, Kayra: a found song's whole name could not be seen
 * anywhere): its picture, its whole name, its channel, how long it is, how
 * often it was watched and when it came out, what it says of itself and its
 * link. Each only where the search said it; the name and the link always.
 * The words can be selected, to be copied.
 */
export function VideoAbout({ video, visible, onClose }: { video: YouTubeResult; visible: boolean; onClose: () => void }) {
  const t = useT();
  const styles = useStyles();
  const said = t.search.about;
  const playlist = video.kind === 'playlist';
  const facts: [string, string][] = [];
  if (!playlist && video.duration) facts.push([said.length, durationLabel(video.duration)]);
  if (video.views != null) facts.push([said.views, t.format.number(video.views)]);
  if (video.published) facts.push([said.published, t.format.date(new Date(video.published))]);
  return (
    <Dialog visible={visible} onClose={onClose} title={playlist ? t.search.playlist : said.video} edge crossed>
      <CardScroll contentStyle={styles.body}>
        {/* No colour of the theme's on the picture itself; see `Artwork`. */}
        {video.thumbnail ? <Image source={{ uri: video.thumbnail }} style={styles.picture} contentFit="cover" /> : null}
        <Text selectable style={styles.title}>{video.title}</Text>
        {video.channel ? (
          video.channelUrl ? (
            <Text accessibilityRole="link" style={[styles.channel, styles.link]} onPress={() => openLink(video.channelUrl!)}>
              {video.channel}
            </Text>
          ) : (
            <Text selectable style={styles.channel}>{video.channel}</Text>
          )
        ) : null}
        {facts.length ? (
          <View style={styles.facts}>
            {facts.map(([name, value]) => (
              <View key={name} style={styles.fact}>
                <Text style={styles.name}>{name}</Text>
                <Text selectable style={styles.value}>{value}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {video.description ? <Text selectable style={styles.description}>{video.description}</Text> : null}
        <Text accessibilityRole="link" accessibilityLabel={said.open} style={[styles.value, styles.link]} onPress={() => openLink(video.url)}>
          {video.url}
        </Text>
      </CardScroll>
    </Dialog>
  );
}

/** The picture as YouTube draws it, wider than it is tall. */
const PICTURE_SHAPE = 16 / 9;

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    body: { paddingHorizontal: SPACE.l, gap: SPACE.m },
    picture: { width: '100%', aspectRatio: PICTURE_SHAPE, borderRadius: c.radius.cover, backgroundColor: c.surfaceRaised },
    title: { color: c.text, fontSize: TYPE.body, lineHeight: LEADING.body, fontWeight: '600' },
    channel: { color: c.textSecondary, fontSize: TYPE.small, lineHeight: LEADING.small },
    link: { color: c.accent },
    facts: { gap: SPACE.xs },
    fact: { flexDirection: 'row', gap: SPACE.m },
    name: { color: c.textMuted, fontSize: TYPE.small, lineHeight: LEADING.small, minWidth: '35%' },
    value: { flex: 1, color: c.text, fontSize: TYPE.small, lineHeight: LEADING.small },
    description: { color: c.textSecondary, fontSize: TYPE.small, lineHeight: LEADING.small },
  })
);
