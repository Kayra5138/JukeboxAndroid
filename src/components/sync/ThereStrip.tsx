import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useT } from '../../lib/i18n/index';
import { libraryState } from '../../lib/library/index';
import { useTrackArtwork } from '../../lib/media/artwork';
import { syncHere } from '../../lib/sync/here';
import { bothNow, clockOffset, continueHere, doThere, joinOnBoth, letGo, pausedFromHere, seekThere, thereNow, type ThereNow } from '../../lib/sync/live';
import { trimWithin } from '../../lib/media/trim';
import { makeStyles } from '../../lib/theme/index';
import { ROUND, SPACE, TYPE, lineFor } from '../../lib/theme/measures';
import { tell } from '../../lib/ui/undo';
import { BarPane, useBarPaneHalo } from '../BarPane';
import { TextButton } from '../Button';
import { CardCross } from '../Dialog';
import { BothDevicesIcon, ComputerIcon, NextIcon, PauseIcon, PlayIcon, PreviousIcon } from '../Icons';
import { MenuCard, MenuEntry, MenuHeader, MenuQuick } from '../MenuSheet';
import { Pressable } from '../Pressable';
import { Scrubber } from '../Scrubber';
import { Image } from '../Picture';

/**
 * What the computer plays, over the bar of what is playing here, with
 * Continue here (11 Dec, Kayra: a strip over the mini player, shown while the
 * computer plays whatever plays here; drawn as the bars along the foot are,
 * one kind: `BarPane`). The computer where the cover is, the song and its
 * artist as the bar has them, the computer's name for a screen reader. Put
 * away with its cross until the computer plays another song.
 */
export function ThereStrip() {
  const t = useT();
  const styles = useStyles();
  const halo = useBarPaneHalo();
  const there = useSyncExternalStore(thereNow.subscribe, thereNow.get);
  const [away, setAway] = useState<string | null>(null);
  const [going, setGoing] = useState(false);
  const [open, setOpen] = useState(false);
  const paused = useSyncExternalStore(pausedFromHere.subscribe, pausedFromHere.get);
  const both = useSyncExternalStore(bothNow.subscribe, bothNow.get);
  // The song's cover where this phone has the song, under the computer's mark; the bar's own shape for it.
  const sidNow = there?.sid ?? null;
  const track = useMemo(() => {
    const local = sidNow ? syncHere()?.fileOf(sidNow) : null;
    const state = libraryState();
    return local && state.kind === 'library' ? (state.tracks.find((one) => one.id === local) ?? null) : null;
  }, [sidNow]);
  // Its own picture where this phone has the song; otherwise the computer's, by its hash.
  const artwork = useTrackArtwork(track) ?? there?.cover ?? null;
  // On both devices: the two named, and the way to let go (§7.4), over the bar of what plays on both.
  if (both)
    return (
      <BarPane alone>
        <View style={styles.mark}>
          <BothDevicesIcon size={26} />
        </View>
        <View style={styles.text}>
          <Text style={[styles.title, halo]} numberOfLines={1}>
            {t.sync.bothDevices}
          </Text>
          {both.device ? (
            <Text style={[styles.artist, halo]} numberOfLines={1}>
              {both.device}
            </Text>
          ) : null}
        </View>
        <TextButton label={t.sync.letGo} size="body" strong style={styles.go} onPress={() => void letGo()} />
      </BarPane>
    );
  // Shown while the computer plays, and while what this phone paused there waits to be played again from here.
  if (!there || !there.sid || away === there.sid || !(there.playing || paused === there.sid)) return null;
  const sid = there.sid;
  const take = () => {
    if (going) return;
    setGoing(true);
    setOpen(false);
    void continueHere()
      .then((done) => {
        if (!done) tell(t.sync.notContinued, { bad: true });
      })
      .finally(() => setGoing(false));
  };
  const work = (what: 'play' | 'pause' | 'next' | 'previous') =>
    void doThere(what).then((done) => {
      if (!done) tell(t.sync.notContinued, { bad: true });
    });
  return (
    <BarPane alone>
      {/* The song and the mark open the computer's player from here (remote control); Continue here is beside them. */}
      <Pressable style={styles.open} accessibilityRole="button" accessibilityLabel={t.sync.playingThere(there.device)} onPress={() => setOpen(true)}>
      <View style={styles.mark}>
        {artwork ? <Image source={{ uri: artwork }} style={styles.cover} contentFit="cover" /> : null}
        <ComputerIcon size={artwork ? 22 : 26} shadowed={artwork != null} />
      </View>
      <View style={styles.text}>
        <Text style={[styles.title, halo]} numberOfLines={1}>
          {there.title}
        </Text>
        {there.artist ? (
          <Text style={[styles.artist, halo]} numberOfLines={1}>
            {there.artist}
          </Text>
        ) : null}
      </View>
      </Pressable>
      <TextButton
        label={t.sync.continueHere}
        size="body"
        strong
        style={styles.go}
        onPress={take}
      />
      <CardCross onPress={() => setAway(sid)} />
      <MenuCard visible={open} onClose={() => setOpen(false)}>
        <MenuHeader title={there.title} detail={there.artist ?? there.device} picture={artwork ?? false} />
        <MenuQuick
          entries={[
            { key: 'previous', icon: PreviousIcon, short: t.common.previousTrack, label: t.common.previousTrack, onPress: () => work('previous') },
            there.playing
              ? { key: 'pause', icon: PauseIcon, short: t.common.pause, label: t.common.pause, onPress: () => work('pause') }
              : { key: 'play', icon: PlayIcon, short: t.common.play, label: t.common.play, onPress: () => work('play') },
            { key: 'next', icon: NextIcon, short: t.common.nextTrack, label: t.common.nextTrack, onPress: () => work('next') },
          ]}
        />
        {/* Where its song is, to be moved from here (11 Dec, Kayra): the player's own bar. */}
        <ThereTime there={there} lengthHere={track?.durationSec ?? null} onSeek={(seconds) => void seekThere(seconds * 1000).then((done) => !done && tell(t.sync.notContinued, { bad: true }))} />
        <MenuEntry icon={ComputerIcon} label={t.sync.continueHere} onPress={take} />
        {/* On both devices from here: what the computer plays goes on, and this phone joins it (§7.4). */}
        <MenuEntry
          icon={BothDevicesIcon}
          label={t.sync.playOnBoth}
          hint={t.sync.playOnBothHint}
          onPress={() => {
            setOpen(false);
            void joinOnBoth().then((done) => {
              if (!done) tell(t.sync.notContinued, { bad: true });
            });
          }}
        />
      </MenuCard>
    </BarPane>
  );
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    // The song and the mark, pressed as one.
    open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACE.s },
    // Where the bar of what is playing has its cover, and as big: the mark alone, with nothing behind it (11 Dec, Kayra).
    mark: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    // The cover filling it, round whatever the bar's own cover is (11 Dec, Kayra), the mark over its middle.
    cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: ROUND },
    // In the middle of the bar's height, as the bar's own buttons are, and not at its top as a text button stands by itself.
    go: { alignSelf: 'center' },
    // The computer's bar inside the card, as wide as its entries' words.
    time: { paddingHorizontal: SPACE.m, paddingBottom: SPACE.xs },
    // The song and its artist as the bar of what is playing writes them.
    text: { flex: 1, gap: SPACE.xxs },
    title: { color: c.text, fontSize: TYPE.body, lineHeight: lineFor(TYPE.body) },
    artist: { color: c.textMuted, fontSize: TYPE.hint, lineHeight: lineFor(TYPE.hint) },
  })
);

/** How often the computer's place is moved on in its bar while it plays. */
const TICK_MS = 500;

/**
 * The bar of where the computer's song is, worked out from its last word and
 * the time since on its clock (§7.1), moved on as it plays; its length as it
 * says, or this phone's own copy's. Nothing where the length is not known.
 */
function ThereTime({ there, lengthHere, onSeek }: { there: ThereNow; lengthHere: number | null; onSeek: (seconds: number) => void }) {
  const styles = useStyles();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!there.playing) return;
    const ticking = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(ticking);
  }, [there.playing]);
  const fileSec = there.duration != null ? there.duration / 1000 : lengthHere;
  if (!fileSec || fileSec <= 0) return null;
  // Shown as it is played there, a trimmed song from its own beginning; what is said between the two is in the file's time (§5.4).
  const trim = trimWithin(there.trim, fileSec * 1000);
  const fromSec = (trim?.from ?? 0) / 1000;
  const durationSec = (trim?.to != null ? trim.to / 1000 : fileSec) - fromSec;
  const ms = there.playing ? there.pos + Math.max(0, now + clockOffset() - there.at) : there.pos;
  return (
    <View style={styles.time}>
      <Scrubber positionSec={Math.min(durationSec, Math.max(0, ms / 1000 - fromSec))} durationSec={durationSec} step={10} onSeek={(seconds) => onSeek(seconds + fromSec)} follow={false} />
    </View>
  );
}
