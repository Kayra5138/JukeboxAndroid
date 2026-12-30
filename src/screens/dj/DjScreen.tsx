import { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import JukeboxAudio from '../../../modules/jukebox-audio';
import { Busy } from '../../components/Busy';
import { Chip } from '../../components/Segmented';
import { Button } from '../../components/Button';
import { BackIcon, PauseIcon, PlayIcon } from '../../components/Icons';
import { CueButton } from '../../components/dj/CueButton';
import { EffectsPad } from '../../components/dj/EffectsPad';
import { Knob, KnobName } from '../../components/dj/Knob';
import { OptionSheet } from '../../components/OptionSheet';
import { MusicPicker } from '../../components/dj/MusicPicker';
import { Pressable } from '../../components/Pressable';
import { TempoCard } from '../../components/dj/TempoCard';
import { Slide } from '../../components/dj/Slide';
import { Together } from '../../components/dj/Together';
import { Hold } from '../../components/dj/Hold';
import { djNative, NearWaves, Platter, Wave, type EqKnob, type FxKind, type Side } from '../../lib/dj/native';
import {
  NO_CUES,
  saveBlend,
  saveCues,
  saveKeyLock,
  saveQuantize,
  saveRange,
  savedBlend,
  savedBpm,
  savedCues,
  savedFirstBeat,
  savedKeyLock,
  savedQuantize,
  savedRange,
  type Cues,
  type Range,
} from '../../lib/dj/saved';
import { across, useDeck, useLeadSide, useOutput, useRecording, watchDecks } from '../../lib/dj/status';
import { camelotLabel } from '../../lib/dj/keys';
import { markPlayed, newSet } from '../../lib/dj/crate';
import { scanTempos } from '../../lib/dj/tempos';
import { isTape } from '../../lib/tapes/tape';
import { useT } from '../../lib/i18n';
import { useLibraryTracks } from '../../lib/library/useLibrary';
import { useTrackArtwork } from '../../lib/media/artwork';
import type { EnrichedTrack } from '../../lib/media/merge';
import { formatRemaining } from '../../lib/player/sleep';
import { makeStyles, useColours } from '../../lib/theme';
import { CONTROL, DISABLED, PAGE, ROUND, SPACE, TOUCH, TYPE } from '../../lib/theme/measures';
import { useBack } from '../../lib/ui/back';
import { tell } from '../../lib/ui/undo';

/** The big timeline's share of the screen's height: less than in the drawing, for the records (8 Dec, Kayra). */
const NEAR_SHARE = 0.16;

/** A tempo fader's column. */
const FADER_WIDTH = CONTROL.height;

/** The knobs: one each side of the knob's name. */
const NAME_WIDTH = 48;
const KNOBS_WIDTH = TOUCH.small * 2 + NAME_WIDTH + SPACE.xs * 2;

/** Between the records: the tempo faders either side of the knobs, and under them the faders and the crossfader. */
const MIDDLE_WIDTH = KNOBS_WIDTH + (FADER_WIDTH + SPACE.xs) * 2;

/** The least the column beside a record may be, its buttons one over another: room for the widest word on them. */
const SIDE_WIDTH = 72;

/** The time either side of the whole songs. */
const TIME_WIDTH = 44;

const NAMES = ['A', 'B'] as const;
const SIDES: readonly Side[] = [0, 1];
const KNOBS: readonly EqKnob[] = ['mid', 'bass', 'filter'];

type Deck = { track: EnrichedTrack | null; state: 'empty' | 'loading' | 'ready' | 'failed' };

/**
 * The DJ screen, a prototype (8 Dec, laid out from Kayra's drawing): along
 * the top both songs near where they play, A over the line and B under it;
 * under that each whole song, the tempo and the beat counter between them;
 * then the records, as big as the rest leaves them (Kayra: bigger), each
 * with the effects pad and its FX, loop and play beside it at the edge, and
 * between them the mixer: the tempo faders and the knobs, under them each
 * deck's volume and the crossfader. Sync either side of the tempo. Held on
 * its side, in the app's own theme.
 *
 * The song it was opened from goes on deck A. The player is paused while it
 * is open and stays paused after: the decks have an output of their own
 * (`dj/Mixer.kt`).
 */
export default function DjScreen() {
  const t = useT();
  const c = useColours();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const library = useLibraryTracks();
  const { track: asked } = useLocalSearchParams<{ track?: string }>();
  const [decks, setDecks] = useState<[Deck, Deck]>([
    { track: null, state: 'empty' },
    { track: null, state: 'empty' },
  ]);
  const [choosing, setChoosing] = useState(false);
  const [tempoShown, setTempoShown] = useState(false);
  const [range, setRange] = useState<Range>(savedRange);
  const [keyLock, setKeyLock] = useState(savedKeyLock);
  const [blend, setBlend] = useState(savedBlend);
  const [quantize, setQuantize] = useState(savedQuantize);
  const [cues, setCues] = useState<[Cues, Cues]>([NO_CUES, NO_CUES]);

  // A hot cue tapped: gone to where it is set, or set where the deck is (on the beat with quantize), kept with the song.
  const cue = (side: Side, at: number) => {
    const track = decks[side].track;
    if (!track) return;
    const set = cues[side][at];
    if (set != null) {
      djNative?.djToCue(side, set);
      return;
    }
    const here = djNative?.djCueHere(side);
    if (here == null) return;
    const next = cues[side].map((one, index) => (index === at ? here : one)) as unknown as Cues;
    setCues((now) => with2(now, side, next));
    saveCues(track.id, next);
  };
  const clearCue = (side: Side, at: number) => {
    const track = decks[side].track;
    if (!track) return;
    const next = cues[side].map((one, index) => (index === at ? null : one)) as unknown as Cues;
    setCues((now) => with2(now, side, next));
    saveCues(track.id, next);
  };
  const [height, setHeight] = useState(0);
  const [room, setRoom] = useState({ width: 0, height: 0 });

  useBack(true, () => (choosing ? setChoosing(false) : router.back()));

  const load = (side: Side, track: EnrichedTrack) => {
    markPlayed(track.id);
    setDecks((now) => with2(now, side, { track, state: 'loading' }));
    djNative
      ?.djLoadAsync(side, track.id)
      .then(() => {
        // A tempo put right on an earlier day stands over what is found.
        const said = savedBpm(track.id);
        if (said != null) djNative?.djSetBpm(side, said);
        const first = savedFirstBeat(track.id);
        if (first != null) djNative?.djSetFirstBeat(side, first);
        setCues((now) => with2(now, side, savedCues(track.id)));
        setDecks((now) => (now[side].track === track ? with2(now, side, { track, state: 'ready' }) : now));
      })
      .catch(() => setDecks((now) => (now[side].track === track ? with2(now, side, { track, state: 'failed' }) : now)));
  };

  useEffect(() => {
    void JukeboxAudio.pauseAsync().catch(() => {});
    djNative?.djOpen();
    newSet();
    djNative?.djRange(savedRange() / 100);
    djNative?.djKeyLock(savedKeyLock());
    djNative?.djBlend(savedBlend());
    djNative?.djQuantize(savedQuantize());
    const stop = watchDecks();
    // Out of the app, the decks stop, as the player would not.
    const away = AppState.addEventListener('change', (now) => {
      if (now !== 'active') for (const side of SIDES) djNative?.djPlay(side, false);
    });
    return () => {
      stop();
      away.remove();
      djNative?.djClose();
      across.set(0.5);
    };
  }, []);

  // The library's tempos, listened to in the background for as long as the screen is open, once the library is in.
  const [scanning, setScanning] = useState(false);
  useEffect(() => {
    if (scanning || library.length === 0) return;
    setScanning(true);
  }, [library.length, scanning]);
  useEffect(() => {
    if (!scanning) return;
    return scanTempos(library.filter((track) => !isTape(track)).map((track) => track.id));
    // Started once with the library as it was: a scan follows no change to it while the screen is open.
  }, [scanning]);

  // The song the screen was opened from, on deck A, once the library has it.
  const [put, setPut] = useState(false);
  useEffect(() => {
    if (put || !asked) return;
    const track = library.find((one) => one.id === asked);
    if (!track) return;
    setPut(true);
    load(0, track);
  }, [asked, library, put]);

  const near = Math.round(height * NEAR_SHARE);
  // As big as the height under the whole songs, or as the width leaves after the middle and the columns at the edges.
  const record = Math.max(0, Math.min(room.height, (room.width - MIDDLE_WIDTH - SIDE_WIDTH * 2 - SPACE.s * 4) / 2));

  return (
    <View
      style={[
        styles.page,
        {
          paddingTop: insets.top + SPACE.s,
          paddingBottom: insets.bottom + SPACE.s,
          paddingLeft: insets.left + PAGE.side,
          paddingRight: insets.right + PAGE.side,
        },
      ]}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      <View style={styles.head}>
        <Button kind="secondary" size="small" label={t.common.back} onPress={() => router.back()} mark={(ink) => <BackIcon size={20} color={ink} />} />
        <Delay />
        <View style={styles.headEnd}>
          <RecordButton />
          <Button kind="secondary" size="small" label={t.dj.choose} onPress={() => setChoosing(true)} />
        </View>
      </View>

      <NearWaves colours={[c.accent, c.textSecondary]} accent={c.text} ground={c.surface} style={{ height: near }} />

      <View style={styles.wholes}>
        <DeckTime side={0} />
        <Wave side={0} colour={c.accent} accent={c.text} ground={c.surface} style={styles.whole} />
        <View style={styles.tempoRow}>
          <SyncChip side={0} />
          <Tempo onPress={() => setTempoShown(true)} />
          <SyncChip side={1} />
        </View>
        <Wave side={1} colour={c.textSecondary} accent={c.text} ground={c.surface} style={styles.whole} />
        <DeckTime side={1} />
      </View>

      <View style={styles.decks} onLayout={(event) => setRoom({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}>
        <DeckSide side={0} ready={decks[0].state === 'ready'} />
        <Record side={0} deck={decks[0]} size={record} cues={cues[0]} onCue={(at) => cue(0, at)} onClearCue={(at) => clearCue(0, at)} />
        <View style={styles.middle}>
          <View style={styles.mixer}>
            <TempoFader key={decks[0].track?.id ?? 'none'} side={0} deck={decks[0]} range={range} blended={blend} />
            <View style={styles.knobColumn}>
              {KNOBS.map((knob) => (
                <View key={knob} style={styles.knobs}>
                  <Knob label={`${t.dj[knob]} ${NAMES[0]}`} accent={c.accent} onTurn={(value) => djNative?.djEq(0, knob, value)} />
                  <View style={styles.knobName}>
                    <KnobName>{t.dj[knob]}</KnobName>
                  </View>
                  <Knob label={`${t.dj[knob]} ${NAMES[1]}`} accent={c.accent} onTurn={(value) => djNative?.djEq(1, knob, value)} />
                </View>
              ))}
            </View>
            <TempoFader key={decks[1].track?.id ?? 'none'} side={1} deck={decks[1]} range={range} blended={blend} />
          </View>
          <View style={styles.volumes}>
            <Slide label={t.dj.volume(NAMES[0])} value={1} accent={c.textSecondary} onSlide={(value) => djNative?.djVolume(0, value)} />
            <BothDecks ready={decks[0].state === 'ready' && decks[1].state === 'ready'} />
            <Slide label={t.dj.volume(NAMES[1])} value={1} accent={c.textSecondary} onSlide={(value) => djNative?.djVolume(1, value)} />
          </View>
          <View style={styles.volumes}>
            <Slide
              label={t.dj.across}
              value={0.5}
              notch={0.5}
              accent={c.accent}
              onSlide={(value) => {
                across.set(value);
                djNative?.djAcross(value);
              }}
            />
          </View>
        </View>
        <Record side={1} deck={decks[1]} size={record} cues={cues[1]} onCue={(at) => cue(1, at)} onClearCue={(at) => clearCue(1, at)} />
        <DeckSide side={1} ready={decks[1].state === 'ready'} />
      </View>

      <TempoCard
        visible={tempoShown}
        tracks={[decks[0].track, decks[1].track]}
        range={range}
        keyLock={keyLock}
        onRange={(to) => {
          setRange(to);
          saveRange(to);
          djNative?.djRange(to / 100);
        }}
        onKeyLock={(on) => {
          setKeyLock(on);
          saveKeyLock(on);
          djNative?.djKeyLock(on);
        }}
        quantize={quantize}
        onQuantize={(on) => {
          setQuantize(on);
          saveQuantize(on);
          djNative?.djQuantize(on);
        }}
        blend={blend}
        onBlend={(on) => {
          setBlend(on);
          saveBlend(on);
          djNative?.djBlend(on);
        }}
        onClose={() => setTempoShown(false)}
      />

      <MusicPicker
        visible={choosing}
        library={library}
        range={range / 100}
        onChoose={(side, track) => {
          load(side, track);
          setChoosing(false);
        }}
        onClose={() => setChoosing(false)}
      />
    </View>
  );
}

/** A deck's record, or what is on the deck instead: a song being read, one that cannot be, or none. */
function Record({
  side,
  deck,
  size,
  cues,
  onCue,
  onClearCue,
}: {
  side: Side;
  deck: Deck;
  size: number;
  cues: Cues;
  onCue: (at: number) => void;
  onClearCue: (at: number) => void;
}) {
  const t = useT();
  const c = useColours();
  const styles = useStyles();
  const artwork = useTrackArtwork(deck.track);
  const ready = deck.state === 'ready';
  return (
    <View style={[styles.record, { width: size, height: size }]}>
      {ready ? (
        <Platter side={side} cover={artwork} accent={c.accent} style={{ width: size, height: size }} />
      ) : deck.state === 'loading' ? (
        <>
          <Busy size={28} color={c.textMuted} />
          <Text style={styles.note}>{t.dj.loading}</Text>
        </>
      ) : (
        <Text style={styles.note}>{deck.state === 'failed' ? t.dj.failed : t.dj.empty}</Text>
      )}
      {/* The four hot cues in the corners the round record leaves: 1 and 2 along the top, 3 and 4 along the foot. */}
      {cues.map((cue, at) => (
        <View key={at} style={[styles.corner, CORNERS[at]]}>
          <CueButton number={at + 1} set={cue != null} disabled={!ready} onPress={() => onCue(at)} onClear={() => onClearCue(at)} />
        </View>
      ))}
    </View>
  );
}

/** Where each hot cue stands on its record's square. */
const CORNERS = [{ top: 0, left: 0 }, { top: 0, right: 0 }, { bottom: 0, left: 0 }, { bottom: 0, right: 0 }] as const;

/**
 * A deck's tempo fader, showing the tempo the deck plays at however it was
 * set; kept to the other deck ([SyncChip]), it stands aside.
 */
function TempoFader({ side, deck, range, blended }: { side: Side; deck: Deck; range: Range; blended: boolean }) {
  const t = useT();
  const c = useColours();
  const styles = useStyles();
  // Kept to the other deck, or both kept to the crossfader's tempo: the fader stands aside.
  const synced = useDeck(side, (one) => one?.synced ?? false) || blended;
  // As the deck plays: set here, by the tempo's card or by keeping to the other deck; in per cent, to a tenth.
  const tempo = useDeck(side, (one) => Math.round(((one?.tempo ?? 1) - 1) * 1000) / 10);
  return (
    <View style={[styles.fader, synced && styles.aside]} pointerEvents={synced ? 'none' : 'auto'}>
      <Text style={[styles.reading, tempo !== 0 && { color: c.accent }]} numberOfLines={1}>
        {t.dj.tempoValue(tempo)}
      </Text>
      {deck.track ? (
        <Slide
          label={t.dj.tempo}
          value={(tempo + range) / (range * 2)}
          notch={0.5}
          upright
          accent={c.accent}
          // To a tenth of a per cent, as it is read.
          onSlide={(value) => djNative?.djTempo(side, 1 + Math.round((value * 2 - 1) * range * 10) / 1000)}
        />
      ) : (
        <View style={styles.whole} />
      )}
      <Text style={styles.readingName} numberOfLines={1}>
        {t.dj.tempo}
      </Text>
    </View>
  );
}

/** Whether a deck keeps to the other's tempo, beside the tempo between the whole songs; only once its own beat is known. */
function SyncChip({ side }: { side: Side }) {
  const t = useT();
  const synced = useDeck(side, (one) => one?.synced ?? false);
  const known = useDeck(side, (one) => (one?.bpm ?? 0) > 0);
  const mine = useDeck(side, (one) => one?.bpm ?? 0);
  const theirs = useDeck(side === 0 ? 1 : 0, (one) => one?.playingBpm ?? 0);
  const sync = () => {
    if (djNative?.djSync(side, !synced) === false) tell(t.dj.tooFar(mine, theirs), { bad: true });
  };
  return (
    <Together onPress={sync} disabled={!known}>
      <Chip label={t.dj.sync} on={synced} disabled={!known} onPress={sync} />
    </Together>
  );
}

/** The beats a press of Loop loops: a bar. */
const LOOP_BEATS = 4;

/**
 * The effects, the most useful to a DJ first, the same order always and for
 * everyone (9 Dec, Kayra): the slicer, which the pads open on, then echo and
 * reverb, what DJs reach for most, the sweeps, and last what is done to the
 * record itself.
 */
const FX_KINDS: readonly FxKind[] = ['slicer', 'echo', 'reverb', 'flanger', 'pingpong', 'phaser', 'brake', 'reverse'];

/** What across and up do on the pad, for each effect: the names along its foot and up its side. */
const AXES = {
  echo: ['echoX', 'echoY'],
  pingpong: ['pingpongX', 'pingpongY'],
  reverb: ['reverbX', 'reverbY'],
  flanger: ['flangerX', 'flangerY'],
  phaser: ['phaserX', 'phaserY'],
  slicer: ['slicerX', 'slicerY'],
  // Brake's length is across, and nothing is up; reverse has nothing to set.
  brake: ['brakeX', null],
  reverse: [null, null],
} as const;

/**
 * Beside a record at the edge of the screen: the effects pad, and under it
 * the deck's FX, which chooses the pad's effect and names it, Loop and Play.
 */
function DeckSide({ side, ready }: { side: Side; ready: boolean }) {
  const t = useT();
  const c = useColours();
  const styles = useStyles();
  const playing = useDeck(side, (one) => one?.playing ?? false);
  const looping = useDeck(side, (one) => one?.looping ?? false);
  const [kind, setKind] = useState<FxKind>('slicer');
  const [choosing, setChoosing] = useState(false);
  const choose = () => setChoosing(true);
  const loop = () => (looping ? djNative?.djLoopOff(side) : djNative?.djLoopHere(side, LOOP_BEATS));
  const play = () => djNative?.djPlay(side, !playing);
  return (
    <View style={styles.side}>
      <EffectsPad
        label={`${t.dj.effect} ${NAMES[side]}: ${t.dj[kind]}`}
        hint={t.dj.padHint}
        across={AXES[kind][0] ? t.dj[AXES[kind][0]] : ''}
        up={AXES[kind][1] ? t.dj[AXES[kind][1]] : ''}
        accent={c.accent}
        onPad={(on, x, y) => djNative?.djPad(side, on, x, y)}
      />
      <Together onPress={choose} style={styles.sideButton}>
        <Button kind="secondary" size="small" fitted style={styles.sideButton} label={t.dj[kind]} accessibilityHint={t.dj.effect} onPress={choose} />
      </Together>
      <Together onPress={loop} disabled={!ready} style={styles.sideButton}>
        <Button
          kind={looping ? 'go' : 'secondary'}
          size="small"
          fitted
          style={styles.sideButton}
          label={t.dj.loop}
          accessibilityHint={t.dj.loopHint}
          disabled={!ready}
          onPress={loop}
        />
      </Together>
      <View style={styles.bends}>
        <Hold onHold={(held) => djNative?.djBend(side, held ? -1 : 0)}>
          <Button kind="secondary" size="small" label="‹" accessibilityLabel={t.dj.bendBack} onPress={() => {}} />
        </Hold>
        <Hold onHold={(held) => djNative?.djBend(side, held ? 1 : 0)}>
          <Button kind="secondary" size="small" label="›" accessibilityLabel={t.dj.bendOn} onPress={() => {}} />
        </Hold>
      </View>
      <Together onPress={play} disabled={!ready}>
        <Button
          kind="go"
          size="small"
          label={playing ? t.common.pause : t.common.play}
          disabled={!ready}
          onPress={play}
          mark={(ink) => (playing ? <PauseIcon size={20} color={ink} /> : <PlayIcon size={20} color={ink} />)}
        />
      </Together>
      <OptionSheet
        visible={choosing}
        heading={`${t.dj.effect} ${NAMES[side]}`}
        options={FX_KINDS.map((value) => ({ value, label: t.dj[value] }))}
        chosen={kind}
        onChoose={(value) => {
          setKind(value);
          djNative?.djFx(side, value);
          setChoosing(false);
        }}
        onClose={() => setChoosing(false)}
      />
    </View>
  );
}

/**
 * Between the two decks' volumes, one button for both (9 Dec, Kayra): with
 * either playing it stops both, with neither it starts both, at the same
 * moment (`playBoth` in `dj/Mixer.kt`).
 */
function BothDecks({ ready }: { ready: boolean }) {
  const t = useT();
  const aPlaying = useDeck(0, (one) => one?.playing ?? false);
  const bPlaying = useDeck(1, (one) => one?.playing ?? false);
  const playing = aPlaying || bPlaying;
  const both = () => djNative?.djPlayBoth(!playing);
  return (
    <Together onPress={both} disabled={!ready && !playing}>
      <Button
        kind="go"
        size="small"
        label={playing ? t.dj.pauseBoth : t.dj.playBoth}
        disabled={!ready && !playing}
        onPress={both}
        mark={(ink) => (playing ? <PauseIcon size={20} color={ink} /> : <PlayIcon size={20} color={ink} />)}
      />
    </Together>
  );
}

/**
 * Beside Choose music, the mix recorded (9 Dec, Kayra): pressed, everything
 * heard is kept from then on, the button red with the time gone; pressed
 * again, the mix is put in Music › DJ mixes and said so.
 */
function RecordButton() {
  const t = useT();
  const recording = useRecording((one) => one?.recording ?? false);
  const seconds = useRecording((one) => one?.seconds ?? 0);
  const press = () => {
    if (!recording) {
      djNative?.djRecordStart();
      return;
    }
    void djNative
      ?.djRecordStopAsync()
      .then((name) => tell(name ? t.dj.mixSaved(name) : t.dj.mixNotSaved, { bad: !name }))
      .catch(() => tell(t.dj.mixNotSaved, { bad: true }));
  };
  return (
    <Button
      kind={recording ? 'danger' : 'secondary'}
      size="small"
      label={recording ? t.dj.recording(formatRemaining(seconds * 1000)) : t.dj.record}
      accessibilityLabel={recording ? t.dj.stopRecording : t.dj.record}
      onPress={press}
    />
  );
}

/** Where a deck is in its song, and how long the song is. */
function DeckTime({ side }: { side: Side }) {
  const styles = useStyles();
  const at = useDeck(side, (one) => (one ? Math.floor(one.atMs / 1000) : -1));
  const length = useDeck(side, (one) => (one ? Math.round(one.durationMs / 1000) : -1));
  return (
    <View style={styles.time}>
      <Text style={styles.clock} numberOfLines={1}>
        {at >= 0 ? formatRemaining(at * 1000) : ''}
      </Text>
      <Text style={styles.length} numberOfLines={1}>
        {length >= 0 ? formatRemaining(length * 1000) : ''}
      </Text>
    </View>
  );
}

/**
 * The tempo between the whole songs, the lead deck's ([useLeadSide]), with
 * its key on the Camelot wheel, and
 * under it the beat counter, a row of four for each deck, lit on the beat of
 * the bar each is on. Pressed, it opens the tempo's card ([TempoCard]).
 */
function Tempo({ onPress }: { onPress: () => void }) {
  const t = useT();
  const styles = useStyles();
  const lead = useLeadSide();
  const bpm = useDeck(lead, (one) => Math.round((one?.playingBpm ?? 0) * 10) / 10);
  const key = useDeck(lead, (one) => one?.key ?? -1);
  return (
    <Together onPress={onPress}>
    <Pressable accessibilityRole="button" accessibilityHint={t.dj.openTempo} style={styles.tempoMiddle} onPress={onPress}>
      <Text style={styles.bpm} numberOfLines={1}>
        {bpm > 0 ? t.dj.bpm(bpm) : t.dj.noBpm}
        {key >= 0 ? ` · ${camelotLabel(key)}` : ''}
      </Text>
      {SIDES.map((side) => (
        <Beats key={side} side={side} />
      ))}
    </Pressable>
    </Together>
  );
}

function Beats({ side }: { side: Side }) {
  const c = useColours();
  const styles = useStyles();
  const beat = useDeck(side, (one) => one?.beat ?? -1);
  return (
    <View style={styles.beats}>
      {[0, 1, 2, 3].map((at) => (
        <View key={at} style={[styles.beat, at === beat && { backgroundColor: side === 0 ? c.accent : c.text }]} />
      ))}
    </View>
  );
}

/** How late the sound is behind a finger, small, between the buttons at the top. */
function Delay() {
  const t = useT();
  const styles = useStyles();
  const ms = useOutput((output) => (output ? Math.round(output.bufferMs) : -1));
  const fast = useOutput((output) => output?.fast ?? true);
  return (
    <Text style={styles.status} numberOfLines={1}>
      {ms >= 0 ? t.dj.status(ms, fast) : ''}
    </Text>
  );
}

/** [pair] with the one at [side] put in place of what it was. */
function with2<T>(pair: [T, T], side: Side, value: T): [T, T] {
  return side === 0 ? [value, pair[1]] : [pair[0], value];
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    // Nothing of its own under it: the theme's page, picture or sky is drawn round it (`Pages`).
    page: { flex: 1, gap: SPACE.xs },
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.m },
    headEnd: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s },
    status: { flex: 1, color: c.textFaint, fontSize: TYPE.label, textAlign: 'center' },
    wholes: { flexDirection: 'row', alignItems: 'stretch', gap: SPACE.s, height: TOUCH.small },
    whole: { flex: 1 },
    time: { width: TIME_WIDTH, justifyContent: 'center' },
    clock: { color: c.text, fontSize: TYPE.small, fontVariant: ['tabular-nums'], textAlign: 'center' },
    length: { color: c.textFaint, fontSize: TYPE.label, fontVariant: ['tabular-nums'], textAlign: 'center' },
    tempoRow: { width: MIDDLE_WIDTH, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    tempoMiddle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE.xxs },
    bpm: { color: c.text, fontSize: TYPE.small, fontWeight: '700', fontVariant: ['tabular-nums'] },
    beats: { flexDirection: 'row', gap: SPACE.xs },
    beat: { width: SPACE.m, height: SPACE.xs, borderRadius: ROUND, backgroundColor: c.borderStrong },
    decks: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.s },
    side: { flex: 1, minWidth: SIDE_WIDTH, alignSelf: 'stretch', alignItems: 'center', gap: SPACE.xs },
    record: { alignItems: 'center', justifyContent: 'center', gap: SPACE.s },
    note: { color: c.textMuted, fontSize: TYPE.hint, textAlign: 'center' },
    middle: { width: MIDDLE_WIDTH, alignSelf: 'stretch', gap: SPACE.xs },
    mixer: { flex: 1, flexDirection: 'row', gap: SPACE.xs },
    fader: { width: FADER_WIDTH, alignItems: 'center', gap: SPACE.xxs },
    reading: { color: c.textFaint, fontSize: TYPE.label, fontVariant: ['tabular-nums'] },
    readingName: { color: c.textFaint, fontSize: TYPE.label },
    aside: { opacity: DISABLED },
    knobColumn: { width: KNOBS_WIDTH, justifyContent: 'center', gap: SPACE.xs },
    knobs: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    knobName: { width: NAME_WIDTH },
    bends: { flexDirection: 'row', gap: SPACE.xs },
    // As wide as the column, the word on it made smaller where it does not fit (`Button` `fitted`).
    sideButton: { alignSelf: 'stretch' },
    corner: { position: 'absolute' },
    volumes: { flexDirection: 'row', gap: SPACE.s },
  })
);
