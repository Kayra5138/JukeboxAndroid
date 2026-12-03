import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { Button } from './Button';
import { PauseIcon, PlayIcon, QueueIcon, ShuffleIcon, TickIcon } from './Icons';
import { useT } from '../lib/i18n/index';
import { startedFrom, useDealt, usePlayingFrom, useSomethingPlaying } from '../lib/player/current';
import { usePlayerActions } from '../lib/player/PlayerProvider';
import { useColours } from '../lib/theme/index';
import { ICON, ICON_SMALL, SPACE } from '../lib/theme/measures';
import { announce } from '../lib/ui/announce';
import { haptic } from '../lib/ui/haptics';
import { motionReduced } from '../lib/ui/motion';
import type { Track } from '../lib/types';

/**
 * The three things to do with all of [tracks], a record or a list, as round
 * marks side by side: play, shuffle and put at the end of the queue. The same
 * three wherever they are, at the head of a page, under the rack, beside a
 * shelf ([small]), and each says what it did (24 Nov, Kayra):
 *
 * - Play is Pause while a song of these is playing, and pauses it; paused,
 *   it goes on from there rather than from the start. Anything else
 *   playing, it plays these from the start ([onPlay]).
 * - Shuffle turns as it is pressed, and is lit while these are playing
 *   shuffled, however they were (`useDealt`).
 * - Queue becomes a tick for a moment, with a small jump, and goes back.
 *
 * Each sign changes by a short turn or fade, and at once where the
 * decoration is to hold still.
 *
 * None of them is glass-magnify (`Button` `magnify`): a lens bends what is
 * behind it, and these scroll with the page over the sky, so each was drawn
 * again at every frame of a scroll. Beside every shelf that was more than
 * the phone could keep up with (26 Nov, Kayra), and at the head of a page
 * three of them were the dearest thing on it after the bars (1 Dec). They
 * have the finish of any other button of the theme.
 */
export function PlayButtons({
  tracks,
  onPlay,
  onShuffle,
  small = false,
  spoken,
  from,
}: {
  tracks: Track[];
  onPlay: () => void;
  onShuffle?: () => void;
  small?: boolean;
  /** What each says to a screen reader where its sign alone does not say of what: a shelf's, by its name. */
  spoken?: { play: string; shuffle: string; queue: string };
  /**
   * A name for what these are of, where [tracks] change under them while
   * they play -- a shelf's: its pause is then for what it last played,
   * however the shelf has changed since (`usePlayingFrom`).
   */
  from?: string;
}) {
  const t = useT();
  const c = useColours();
  const { toggle, addToQueue } = usePlayerActions();
  // Pause only where what is playing was started from these, not where one of them is playing from elsewhere (27 Nov, Kayra).
  const here = usePlayingFrom(tracks, from);
  const started = () => {
    if (from != null) startedFrom.set({ from, ids: new Set(tracks.map((track) => track.id)) });
  };
  const playing = useSomethingPlaying();
  const playingHere = here && playing;
  const dealt = useDealt(tracks) && here;
  const [turns, setTurns] = useState(0);
  const [queued, setQueued] = useState(false);
  useEffect(() => {
    if (!queued) return;
    const timer = setTimeout(() => setQueued(false), QUEUED_FOR_MS);
    return () => clearTimeout(timer);
  }, [queued]);
  const queueAll = async () => {
    // Into the queue: something asked for that has been done, as everywhere a song goes into it (28 Nov).
    haptic('results', 'confirm');
    for (const track of tracks) await addToQueue(track);
    setQueued(true);
    announce(t.library.screen.queuedAll(tracks.length));
  };
  const nothing = tracks.length === 0;
  const size = small ? 'small' : 'normal';
  const icon = small ? ICON_SMALL : ICON;
  return (
    <View style={styles.row}>
      <Button
        label={playingHere ? t.common.pause : t.common.play}
        accessibilityLabel={playingHere ? undefined : spoken?.play}
        // The same as the two beside it, in every theme: a button of its own colour stood apart from them as another kind of thing (28 Nov, Kayra).
        kind="secondary"
        size={size}
        wide={false}
        disabled={nothing}
        onPress={() => {
          // One of these in the player: it is paused or goes on, where it is.
          // Playing and pausing are felt as the player's own button is (28 Nov).
          if (here) {
            haptic('player', 'click');
            void toggle();
          } else {
            haptic('player', 'click');
            started();
            onPlay();
          }
        }}
        mark={(ink) => (
          <Swap size={icon} second={playingHere}>
            <PlayIcon size={icon} color={ink} />
            <PauseIcon size={icon} color={ink} />
          </Swap>
        )}
      />
      {onShuffle ? (
        <Button
          label={dealt ? t.common.playingShuffled : t.common.shuffle}
          accessibilityLabel={dealt ? undefined : spoken?.shuffle}
          kind="secondary"
          size={size}
          wide={false}
          disabled={nothing}
          onPress={() => {
            haptic('player', 'click');
            setTurns((count) => count + 1);
            started();
            onShuffle();
          }}
          mark={(ink) => (
            <Turning turns={turns}>
              <ShuffleIcon size={icon} color={dealt ? c.accent : ink} />
            </Turning>
          )}
        />
      ) : null}
      <Button
        label={t.common.addToQueue}
        accessibilityLabel={spoken?.queue}
        kind="secondary"
        size={size}
        wide={false}
        disabled={nothing}
        onPress={() => void queueAll()}
        mark={(ink) => (
          <Swap size={icon} second={queued} jump>
            <QueueIcon size={icon} color={ink} />
            <TickIcon size={icon} color={ink} />
          </Swap>
        )}
      />
    </View>
  );
}

/** How long the queue button says it has done its work. */
const QUEUED_FOR_MS = 1800;
/** How long one sign takes to become the other. */
const SWAP_MS = 220;
/** How long the shuffle sign takes to turn once. */
const TURN_MS = 420;

/**
 * One of two signs, [second] or the first, the one going small and faint as
 * the other comes up: with a small jump past its size for one that says
 * something was done ([jump]).
 */
function Swap({ size, second, jump = false, children }: { size: number; second: boolean; jump?: boolean; children: [ReactNode, ReactNode] }) {
  const [along] = useState(() => new Animated.Value(second ? 1 : 0));
  useEffect(() => {
    Animated.timing(along, {
      toValue: second ? 1 : 0,
      duration: motionReduced() ? 0 : SWAP_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [along, second]);
  const grown = jump ? [0.4, 1.25, 1] : [0.6, 1, 1];
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.centred,
          { opacity: along.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ scale: along.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] }) }] },
        ]}>
        {children[0]}
      </Animated.View>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.centred,
          { opacity: along, transform: [{ scale: along.interpolate({ inputRange: [0, 0.6, 1], outputRange: grown }) }] },
        ]}>
        {children[1]}
      </Animated.View>
    </View>
  );
}

/** A sign turned once round each time [turns] goes up, as the player's shuffle turns at a press. */
function Turning({ turns, children }: { turns: number; children: ReactNode }) {
  const [round] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (turns === 0) return;
    round.setValue(0);
    Animated.timing(round, {
      toValue: 1,
      duration: motionReduced() ? 0 : TURN_MS,
      easing: Easing.out(Easing.back(1.4)),
      useNativeDriver: true,
    }).start();
  }, [round, turns]);
  return (
    <Animated.View style={{ transform: [{ rotate: round.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: SPACE.s },
  centred: { alignItems: 'center', justifyContent: 'center' },
});
