import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../Button';
import { Dialog } from '../Dialog';
import { MinusIcon, PlusIcon } from '../Icons';
import { Pressable } from '../Pressable';
import { TextPrompt } from '../TextPrompt';
import { djNative, type Side } from '../../lib/dj/native';
import { RANGES, saveBpm, saveFirstBeat, type Range } from '../../lib/dj/saved';
import { Segmented } from '../Segmented';
import { SwitchRow } from '../settings/rows';
import { useDeck, useLeadSide } from '../../lib/dj/status';
import { tappedBpm, withTap } from '../../lib/dj/tap';
import { camelotLabel, keyName } from '../../lib/dj/keys';
import { useT } from '../../lib/i18n';
import type { EnrichedTrack } from '../../lib/media/merge';
import { makeStyles } from '../../lib/theme';
import { SPACE, TYPE } from '../../lib/theme/measures';

/** How far one press of slower or faster moves the tempo, in beats a minute. */
const STEP = 0.1;

/** How far one press moves a song's grid, in milliseconds. */
const GRID_STEP_MS = 10;

/** The tempos that may be typed or tapped: past these it is a mistake, not a tempo. */
const SLOWEST = 40;
const FASTEST = 300;

const NAMES = ['A', 'B'] as const;

/** To a tenth, as the tempo is shown. */
const tenth = (bpm: number) => Math.round(bpm * 10) / 10;

/**
 * The card the tempo between the whole songs opens (8 Dec, Kayra; as
 * Traktor's master clock and djay's Edit BPM do it). Along the top the
 * tempo played at, the lead deck's ([useLeadSide]): slower and faster a
 * tenth at a time, the number pressed to type one, Tap to tap it in; a deck
 * in sync follows. Under it each song's own tempo put right, where it was
 * read at half its speed or twice it, or tapped; kept with the song for the
 * next time ([saveBpm]), and its grid moved a little or put where the deck
 * is ([saveFirstBeat]). Last, for both decks, whether a song keeps its
 * pitch at another tempo (key lock), whether the tempo goes from A's to B's
 * with the crossfader (tempo blend), and how far the tempo faders reach.
 */
export function TempoCard({
  visible,
  tracks,
  range,
  keyLock,
  blend,
  quantize,
  onRange,
  onQuantize,
  onKeyLock,
  onBlend,
  onClose,
}: {
  visible: boolean;
  tracks: readonly [EnrichedTrack | null, EnrichedTrack | null];
  /** How far the tempo faders reach, and whether pitch is kept: the screen's, set here. */
  range: Range;
  keyLock: boolean;
  blend: boolean;
  quantize: boolean;
  onRange: (range: Range) => void;
  onQuantize: (on: boolean) => void;
  onKeyLock: (on: boolean) => void;
  onBlend: (on: boolean) => void;
  onClose: () => void;
}) {
  const t = useT();
  const styles = useStyles();
  const lead = useLeadSide();
  const playing = useDeck(lead, (one) => tenth(one?.playingBpm ?? 0));
  const [typing, setTyping] = useState(false);
  const [taps, setTaps] = useState<number[]>([]);

  const playAt = (bpm: number) => djNative?.djPlayAt(lead, Math.min(FASTEST, Math.max(SLOWEST, bpm)));

  return (
    <>
      <Dialog visible={visible && !typing} onClose={onClose} title={t.dj.tempo} crossed>
        <View style={styles.lead}>
          <Button
            kind="secondary"
            label={t.dj.slower}
            disabled={playing <= 0}
            onPress={() => playAt(playing - STEP)}
            mark={(ink) => <MinusIcon color={ink} />}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t.dj.typeHint}
            disabled={playing <= 0}
            style={styles.number}
            onPress={() => setTyping(true)}>
            <Text style={styles.bpm} numberOfLines={1}>
              {playing > 0 ? t.dj.bpm(playing) : t.dj.noBpm}
            </Text>
          </Pressable>
          <Button
            kind="secondary"
            label={t.dj.faster}
            disabled={playing <= 0}
            onPress={() => playAt(playing + STEP)}
            mark={(ink) => <PlusIcon color={ink} />}
          />
          <Button
            kind="go"
            label={t.dj.tap}
            accessibilityHint={t.dj.tapHint}
            disabled={playing <= 0}
            onPress={() => {
              const next = withTap(taps, Date.now());
              setTaps(next);
              const bpm = tappedBpm(next);
              if (bpm != null) playAt(bpm);
            }}
          />
        </View>
        <Text style={styles.note}>{t.dj.playsAt(NAMES[lead])}</Text>
        <Text style={styles.heading}>{t.dj.songs}</Text>
        {([0, 1] as const).map((side) => (
          <SongTempo key={side} side={side} track={tracks[side]} />
        ))}
        <View style={styles.rule} />
        <SwitchRow title={t.dj.keyLock} hint={t.dj.keyLockHint} value={keyLock} onChange={onKeyLock} />
        <SwitchRow title={t.dj.blend} hint={t.dj.blendHint} value={blend} onChange={onBlend} />
        <SwitchRow title={t.dj.quantize} hint={t.dj.quantizeHint} value={quantize} onChange={onQuantize} />
        <Text style={styles.heading}>{t.dj.range}</Text>
        <Segmented
          accessibilityLabel={t.dj.rangeHint}
          options={RANGES.map((value) => ({ value, label: t.dj.rangeValue(value) }))}
          value={range}
          onChange={onRange}
        />
      </Dialog>
      <TextPrompt
        visible={visible && typing}
        heading={t.dj.tempo}
        hint={t.dj.typeHint}
        placeholder={playing > 0 ? String(playing) : ''}
        initial={playing > 0 ? String(playing) : ''}
        keyboardType="numeric"
        onSubmit={(typed) => {
          const bpm = Number(typed.replace(',', '.'));
          if (Number.isFinite(bpm) && bpm >= SLOWEST && bpm <= FASTEST) playAt(bpm);
          setTyping(false);
        }}
        onClose={() => setTyping(false)}
      />
    </>
  );
}

/** One deck's song and its own tempo, with ÷2, ×2 and Tap to put it right. */
function SongTempo({ side, track }: { side: Side; track: EnrichedTrack | null }) {
  const t = useT();
  const styles = useStyles();
  const bpm = useDeck(side, (one) => tenth(one?.bpm ?? 0));
  const tempo = useDeck(side, (one) => one?.tempo ?? 1);
  const key = useDeck(side, (one) => one?.key ?? -1);
  const [taps, setTaps] = useState<number[]>([]);

  const put = (to: number) => {
    if (!track || to < SLOWEST || to > FASTEST) return;
    djNative?.djSetBpm(side, to);
    saveBpm(track.id, to);
  };

  const grid = (to: number | null | undefined) => {
    if (track && to != null) saveFirstBeat(track.id, to);
  };

  return (
    <View>
    <View style={styles.song}>
      <View style={styles.songName}>
        <Text style={styles.name} numberOfLines={1}>
          {NAMES[side]} · {track?.title ?? t.dj.empty}
        </Text>
        <Text style={styles.found} numberOfLines={1}>
          {bpm > 0 ? t.dj.bpm(bpm) : t.dj.unknown}
          {key >= 0 ? ` · ${camelotLabel(key)} (${keyName(key)})` : ''}
        </Text>
      </View>
      <Button kind="secondary" size="small" label={t.dj.half} accessibilityHint={t.dj.halfHint} disabled={bpm <= 0} onPress={() => put(bpm / 2)} />
      <Button kind="secondary" size="small" label={t.dj.double} accessibilityHint={t.dj.doubleHint} disabled={bpm <= 0} onPress={() => put(bpm * 2)} />
      <Button
        kind="secondary"
        size="small"
        label={t.dj.tap}
        accessibilityHint={t.dj.tapHint}
        disabled={!track}
        onPress={() => {
          const next = withTap(taps, Date.now());
          setTaps(next);
          // What is tapped is what is heard, the song at the speed it plays: its own tempo is that taken back to its own speed.
          const heard = tappedBpm(next);
          if (heard != null) put(heard / tempo);
        }}
      />
    </View>
    {/* Its grid: the first beat a little earlier or later, or where the deck is now; kept with the song. */}
    <View style={styles.song}>
      <Text style={styles.gridName}>{t.dj.grid}</Text>
      <Button kind="secondary" size="small" label="‹" accessibilityLabel={t.dj.gridEarlier} disabled={bpm <= 0} onPress={() => grid(djNative?.djGridShift(side, -GRID_STEP_MS))} />
      <Button kind="secondary" size="small" label="›" accessibilityLabel={t.dj.gridLater} disabled={bpm <= 0} onPress={() => grid(djNative?.djGridShift(side, GRID_STEP_MS))} />
      <Button kind="secondary" size="small" label={t.dj.gridHere} accessibilityHint={t.dj.gridHereHint} disabled={bpm <= 0} onPress={() => grid(djNative?.djGridHere(side))} />
    </View>
    </View>
  );
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    lead: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s },
    number: { flex: 1, alignItems: 'center', paddingVertical: SPACE.s },
    bpm: { color: c.text, fontSize: TYPE.head, fontWeight: '700', fontVariant: ['tabular-nums'] },
    note: { color: c.textMuted, fontSize: TYPE.hint, marginTop: SPACE.s },
    heading: { color: c.textFaint, fontSize: TYPE.label, marginTop: SPACE.l, marginBottom: SPACE.xs, textTransform: 'uppercase' },
    song: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s, paddingVertical: SPACE.xs },
    songName: { flex: 1, minWidth: 0 },
    name: { color: c.text, fontSize: TYPE.body },
    found: { color: c.textMuted, fontSize: TYPE.small, fontVariant: ['tabular-nums'] },
    gridName: { flex: 1, color: c.textMuted, fontSize: TYPE.small },
    rule: { height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginTop: SPACE.m },
  })
);
