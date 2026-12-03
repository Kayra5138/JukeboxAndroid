import { useEffect, useMemo, useState } from 'react';
import { Text } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Segmented } from '../../components/Segmented';
import { SETTINGS } from '../../lib/db/index';
import { lineAt, parseLrc, type LyricLine } from '../../lib/lyrics/lrc';
import { useLyrics } from '../../lib/lyrics/useLyrics';
import { useTranslation, type TranslationState } from '../../lib/lyrics/useTranslation';
import { findTrack } from '../../lib/media/library';
import type { Track } from '../../lib/types';
import { choiceSetting } from '../../lib/ui/choiceSetting';
import { useMotionReduced } from '../../lib/ui/motion';
import { CHIP_SLOP } from './constants';
import { styles } from './styles';
import { Words } from './Words';

/** Whether the song's words are shown over the board while a run is played, and in which language. */
type Shown = 'off' | 'original' | 'translated';

/**
 * The words over the board (1 Dec, Kayra): none, as they are sung, or in the
 * language lyrics are translated into (Settings › Language). Off until it is
 * chosen, and kept from one game to the next; the switch it was at first is
 * read as the words as they are sung.
 */
const shown = choiceSetting<Shown>(SETTINGS.tilesLyrics, ['off', 'original', 'translated'], 'off', {
  true: 'original',
  false: 'off',
});

/** How long a line takes to come in. */
const COME_IN_MS = 260;

/**
 * The record the game is played on, as the library has it: what its words
 * are looked up by. Nothing until it is found, and nothing for another one
 * while the next is being looked for.
 */
function useTrack(trackId: string | null): Track | null {
  const [track, setTrack] = useState<Track | null>(null);
  useEffect(() => {
    if (!trackId) return;
    let live = true;
    findTrack(trackId)
      .then((found) => {
        if (live) setTrack(found);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [trackId]);
  return track != null && track.id === trackId ? track : null;
}

/** The timed words of the record, if they are shown, and their translation if that is what is shown. */
type GameWords = {
  chosen: Shown;
  /** Whether the record is known yet: until it is, nothing is said of its words. */
  found: boolean;
  looking: boolean;
  lines: readonly LyricLine[];
  /** The words' own shift, in milliseconds, later where positive. */
  shiftMs: number;
  translation: TranslationState;
};

/**
 * The words of the record [trackId], timed, as the choice of them asks: the
 * same lookup and the same translation, kept, as the player's, so that what
 * is found or translated for one is there for the other.
 */
function useGameWords(trackId: string | null): GameWords {
  const chosen = shown.useChoice();
  const on = chosen !== 'off';
  const track = useTrack(on ? trackId : null);
  const { lyrics, looking } = useLyrics(track, on);
  const synced = lyrics?.synced ?? null;
  const lines = useMemo(() => (synced ? parseLrc(synced) : []), [synced]);
  const texts = useMemo(() => lines.map((line) => line.text), [lines]);
  const times = useMemo(() => (lines.length > 0 ? lines.map((line) => line.at) : null), [lines]);
  const translation = useTranslation(track?.id ?? null, texts, chosen === 'translated' && lines.length > 0, undefined, times);
  return { chosen, found: track != null, looking, lines, shiftMs: lyrics?.offsetMs ?? 0, translation };
}

/**
 * Whether the words are shown, on the page before a run, and how: off, as
 * they are sung, or translated, beside the other choices there, and once
 * chosen what is known of them. They are looked for, and translated, here,
 * while the keys are being made, so that a run starts with them ready; a
 * record without timings has nothing to follow the song with, and is said
 * to have none rather than a still page of words over the game. Where the
 * translation cannot be had, the words are shown as they are sung.
 */
export function LyricsChoice({ trackId }: { trackId: string | null }) {
  const { chosen, found, looking, lines, translation } = useGameWords(trackId);
  return (
    <Words>
      {(t) => {
        const said = t.tiles.setup;
        const note = chosen === 'off' || !found ? null
          : looking ? said.lyricsLooking
          : lines.length === 0 ? said.lyricsNone
          : chosen === 'translated' && translation.working ? t.lyrics.translating
          : chosen === 'translated' ? translation.note
          : null;
        return (
          <>
            <Text style={styles.small}>{said.lyrics}</Text>
            {/* In the game's own colours, as the difficulties above it are. */}
            <Segmented
              variant="chips"
              hitSlop={CHIP_SLOP}
              style={styles.row}
              optionStyle={styles.chip}
              plateStyle={styles.chipPlate}
              markStyle={styles.chipOn}
              labelStyle={styles.chipLabel}
              chosenLabelStyle={styles.chipLabelOn}
              options={[
                { value: 'off' as const, label: t.common.off },
                { value: 'original' as const, label: said.lyricsOriginal },
                { value: 'translated' as const, label: said.lyricsTranslated },
              ]}
              value={chosen}
              onChange={shown.set}
            />
            {note ? <Text style={styles.small}>{note}</Text> : null}
          </>
        );
      }}
    </Words>
  );
}

/**
 * The line being sung, large, across the middle of the board while a run is
 * played (1 Dec, Kayra: one line, lower and larger than under the score),
 * in the language chosen. No ground of its own, only a dark glow round the
 * letters, so that the keys coming down behind it are seen whole. Each line
 * comes in, rising a little out of nothing; held still, it is simply there.
 *
 * The line is found on the thread that draws, from the same clock the keys
 * fall by, and this is drawn again only when it changes: once every few
 * seconds, and never the screen round it. The song as it is heard, which is
 * the clock less the delay set for a wireless headphone ([lateMs]), as the
 * keys are, and with the words' own shift where they have one.
 *
 * Nothing at all while the words are off, or the record has none with
 * timings.
 */
export function LyricsBand({
  trackId,
  songMs,
  lateMs,
}: {
  trackId: string | null;
  songMs: SharedValue<number>;
  lateMs: SharedValue<number>;
}) {
  const { chosen, lines, shiftMs, translation } = useGameWords(trackId);
  const still = useMotionReduced();
  const [at, setAt] = useState(-1);
  // How far the line in has come: nothing the moment it changes, all of it once it has come in.
  const come = useSharedValue(1);
  useAnimatedReaction(
    () => (lines.length > 0 ? lineAt(lines as LyricLine[], (songMs.value - lateMs.value - shiftMs) / 1000) : -1),
    (now, before) => {
      if (now === before) return;
      // The line going is gone at once, here, rather than seen to change into the next before it comes in.
      if (!still) come.value = 0;
      runOnJS(setAt)(now);
    },
    [lines, shiftMs, still]
  );
  // Brought in once it is drawn.
  useEffect(() => {
    come.set(still ? 1 : withTiming(1, { duration: COME_IN_MS, easing: Easing.out(Easing.cubic) }));
  }, [at, still, come]);
  const coming = useAnimatedStyle(() => ({
    opacity: come.value,
    transform: [{ translateY: (1 - come.value) * 14 }],
  }));
  if (chosen === 'off' || lines.length === 0) return null;
  // A blank line is a pause in the singing, and shows nothing.
  const sung = at >= 0 ? (lines[at]?.text.trim() ?? '') : '';
  const said = chosen === 'translated' && sung !== '' ? (translation.lines?.[at]?.trim() || sung) : sung;
  return (
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[styles.lyrics, coming]}>
      <Text numberOfLines={3} style={styles.lyricSung}>
        {said}
      </Text>
    </Animated.View>
  );
}
