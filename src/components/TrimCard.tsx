import { useEffect, useState } from 'react';
import { PanResponder, processColor, StyleSheet, Text, View } from 'react-native';

import { useT } from '../lib/i18n/index';
import { TrimWave, trimNative, type SongShape } from '../lib/library/trimNative';
import { setTrim, trimOf } from '../lib/library/trims';
import { endMoved, trimWithin } from '../lib/media/trim';
import { makeStyles, useColours } from '../lib/theme/index';
import { SPACE, TYPE } from '../lib/theme/measures';
import type { Track } from '../lib/types';
import { haptic } from '../lib/ui/haptics';
import { Button } from './Button';
import { DialogCard } from './Dialog';
import { Floating } from './Floating';
import { MinusIcon, PauseIcon, PlayIcon, PlusIcon } from './Icons';
import { Note } from './Note';
import { Segmented } from './Segmented';

/** The whole song's height, and the near view's: enough for a finger to take hold anywhere along either. */
const TALL = 56;
const TALL_NEAR = 72;

/** How much of the song the near view shows: a finger's width of it is about a second, and a hair's a hundredth. */
const NEAR_MS = 8_000;

/** How far one press of − or + moves an end, in milliseconds. */
const STEP_MS = 100;

/** Where the song is played from by the button while its finish is being chosen: this long before it. */
const BEFORE_END_MS = 5_000;

/** Silence shorter than this at an end is left where the file has it. */
const WORTH_MS = 100;

/** How near an end a finger takes hold of it as it comes down, and how far it goes anywhere else before it is a drag and not a tap. */
const REACH = 28;
const SLACK = 6;

type End = 'from' | 'to';
type Ends = { from: number; to: number };

/**
 * The card that trims a song (28 Dec, Kayra): where it starts and where it
 * ends, chosen by ear (29 Dec, Kayra). An end is heard as it is moved: the
 * start from there on, the finish up to there, over and over while it is held
 * (`transitions/TrimReader.kt`). Along the whole song it is moved roughly, on
 * the near view under it finely, by the buttons a tenth of a second; or the
 * song is played and an end put where it has got to. The file is never
 * touched: only the two places are (`library/trims.ts`), and Reset plays the
 * song whole again.
 */
export function TrimCard({ track, onClose }: { track: Track | null; onClose: () => void }) {
  return (
    <Floating visible={track != null} onClose={onClose}>
      {track ? <Trimming key={track.id} track={track} onClose={onClose} /> : null}
    </Floating>
  );
}

function Trimming({ track, onClose }: { track: Track; onClose: () => void }) {
  const t = useT();
  const styles = useStyles();
  const [shape, setShape] = useState<SongShape | null>(null);
  // The library's length, as the player goes by; what was decoded where the library has none.
  const durationMs = Math.round(track.durationSec > 0 ? track.durationSec * 1000 : (shape?.durationMs ?? 0));
  const [moved, setMoved] = useState<Ends | null>(() => {
    const held = trimWithin(trimOf(track.id), durationMs);
    return held ? { from: held.from, to: held.to ?? durationMs } : null;
  });
  const ends = moved ?? { from: 0, to: durationMs };
  const [end, setEnd] = useState<End>('from');
  const [heard, setHeard] = useState(false);
  const [said, setSaid] = useState<string | null>(null);

  useEffect(() => {
    let still = true;
    void (trimNative?.songShapeAsync(track.id) ?? Promise.resolve(null)).catch(() => null).then((read) => still && setShape(read));
    return () => {
      still = false;
    };
  }, [track.id]);

  useEffect(() => {
    if (durationMs <= 0) return;
    const told = trimNative?.addListener('onHearing', (now) => setHeard(now.heard));
    void trimNative?.openAsync(track.id, durationMs).catch(() => {});
    return () => {
      told?.remove();
      void trimNative?.shutAsync().catch(() => {});
    };
  }, [track.id, durationMs]);

  /** An end put at [to], or as near as the other lets it: answers where the two are then. */
  const put = (which: End, to: number): Ends => {
    const next = endMoved(ends, which, to, durationMs);
    setSaid(null);
    setEnd(which);
    setMoved(next);
    return next;
  };
  const drag = (which: End, to: number) => {
    const next = put(which, to);
    trimNative?.hold(which, next.from, next.to);
  };
  const letGo = () => {
    trimNative?.letGo();
    haptic('player', 'tick');
  };
  const nudge = (by: number) => {
    const next = put(end, ends[end] + by);
    trimNative?.hear(end, next.from, next.to);
  };
  const play = (from: number) => {
    trimNative?.ends(ends.from, ends.to);
    trimNative?.play(from);
  };
  const here = () => {
    const place = trimNative?.place() ?? -1;
    if (place < 0) return;
    const next = put(end, place);
    trimNative?.ends(next.from, next.to);
    // Ended here, it ends; started here, it plays on.
    if (end === 'to') trimNative?.stop();
    haptic('results', 'confirm');
  };

  const findSilence = () => {
    if (!shape || shape.soundFromMs == null || shape.soundToMs == null) return setSaid(t.trim.noSilence);
    const from = shape.soundFromMs < WORTH_MS ? 0 : shape.soundFromMs;
    const to = shape.durationMs - shape.soundToMs < WORTH_MS ? durationMs : Math.min(durationMs, shape.soundToMs);
    if (from === 0 && to === durationMs) return setSaid(t.trim.noSilence);
    setSaid(null);
    setMoved({ from, to });
    trimNative?.hear(end, from, to);
    haptic('results', 'confirm');
  };

  const reset = () => {
    trimNative?.stop();
    setMoved({ from: 0, to: durationMs });
  };

  const save = () => {
    setTrim(track.id, trimWithin({ from: ends.from, to: ends.to >= durationMs ? null : ends.to }, durationMs));
    haptic('results', 'confirm');
    onClose();
  };

  const whole = ends.from === 0 && ends.to >= durationMs;
  const wave = { ends, durationMs, onDrag: drag, onLetGo: letGo };
  return (
    <DialogCard
      onClose={onClose}
      title={t.trim.title}
      crossed
      firm
      answers={[
        { label: t.trim.reset, kind: 'quiet', disabled: whole, onPress: reset },
        { label: t.common.save, kind: 'yes', disabled: durationMs <= 0, onPress: save },
      ]}>
      <Text style={styles.name} numberOfLines={1}>
        {track.title}
      </Text>
      <Wave {...wave} onTap={play} />
      <Segmented
        value={end}
        onChange={setEnd}
        options={[
          { value: 'from', label: `${t.trim.start}  ${clock(ends.from)}` },
          { value: 'to', label: `${t.trim.end}  ${clock(ends.to)}` },
        ]}
      />
      <Wave {...wave} near={end} />
      <View style={styles.buttons}>
        <Button
          kind="secondary"
          label={end === 'from' ? t.trim.startEarlier : t.trim.endEarlier}
          onPress={() => nudge(-STEP_MS)}
          mark={(ink) => <MinusIcon color={ink} />}
        />
        <Button
          kind="secondary"
          label={heard ? t.trim.stop : t.trim.play}
          onPress={() => (heard ? trimNative?.stop() : play(end === 'from' ? ends.from : Math.max(ends.from, ends.to - BEFORE_END_MS)))}
          mark={(ink) => (heard ? <PauseIcon size={20} color={ink} /> : <PlayIcon size={20} color={ink} />)}
        />
        <Button kind="secondary" wide fitted label={end === 'from' ? t.trim.startHere : t.trim.endHere} disabled={!heard} onPress={here} />
        <Button
          kind="secondary"
          label={end === 'from' ? t.trim.startLater : t.trim.endLater}
          onPress={() => nudge(STEP_MS)}
          mark={(ink) => <PlusIcon color={ink} />}
        />
      </View>
      <Text style={styles.left}>{t.trim.plays(clock(Math.max(0, ends.to - ends.from)))}</Text>
      <Button kind="outline" label={t.trim.findSilence} disabled={!shape} onPress={findSilence} />
      {said ? <Note tone="muted">{said}</Note> : null}
      <Text style={styles.hint}>{t.trim.how}</Text>
      <Text style={styles.hint}>{t.trim.note}</Text>
    </DialogCard>
  );
}

/** Minutes, seconds and a tenth: what an end is moved by. */
function clock(ms: number): string {
  const tenths = Math.round(ms / 100);
  const seconds = Math.floor(tenths / 10);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}.${tenths % 10}`;
}

/** What a finger on a wave is told by. */
type Told = {
  ends: Ends;
  durationMs: number;
  width: number;
  near?: End;
  onDrag: (end: End, to: number) => void;
  onLetGo: () => void;
  onTap?: (ms: number) => void;
};

/**
 * The song's sound, and a finger on it. On the whole song, near an end it
 * takes hold of it at once; anywhere else a tap plays from there, and a drag
 * takes the end that is nearer, by as far as the finger goes, so that taking
 * hold does not move it. On the near view ([near]) the end stays in the middle
 * and the song is drawn along under it, as a tape is.
 */
function Wave({ ends, durationMs, near, onDrag, onLetGo, onTap }: Omit<Told, 'width'>) {
  const styles = useStyles();
  const c = useColours();
  const [width, setWidth] = useState(0);
  // The gesture is made once, and what it reads is put on an object of its own, told after each drawing.
  const [finger] = useState(() => {
    const now: Told & { end: End; from: number; place: number; holds: boolean } = {
      ends: { from: 0, to: 0 },
      durationMs: 0,
      width: 0,
      onDrag: () => {},
      onLetGo: () => {},
      end: 'from',
      from: 0,
      place: 0,
      holds: false,
    };
    const take = () => {
      now.holds = true;
      now.from = now.ends[now.end];
      now.onDrag(now.end, now.from);
    };
    const lift = () => {
      if (now.holds) now.onLetGo();
      now.holds = false;
    };
    const pan = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: (event) => {
        now.holds = false;
        if (now.width <= 0 || now.durationMs <= 0) return;
        if (now.near) {
          now.end = now.near;
          take();
          return;
        }
        now.place = Math.min(1, Math.max(0, event.nativeEvent.locationX / now.width)) * now.durationMs;
        const away = { from: Math.abs(now.place - now.ends.from), to: Math.abs(now.place - now.ends.to) };
        now.end = away.from <= away.to ? 'from' : 'to';
        if ((away[now.end] / now.durationMs) * now.width <= REACH) take();
      },
      onPanResponderMove: (_event, gesture) => {
        if (now.width <= 0 || now.durationMs <= 0) return;
        if (!now.holds) {
          if (Math.abs(gesture.dx) < SLACK) return;
          take();
        }
        now.onDrag(now.end, now.from + (gesture.dx / now.width) * (now.near ? -NEAR_MS : now.durationMs));
      },
      onPanResponderRelease: () => {
        if (!now.holds && now.durationMs > 0) now.onTap?.(now.place);
        lift();
      },
      onPanResponderTerminate: lift,
    });
    return { handlers: pan.panHandlers, told: (next: Told) => void Object.assign(now, next) };
  });
  useEffect(() => {
    finger.told({ ends, durationMs, width, near, onDrag, onLetGo, onTap });
  });
  return (
    <View
      style={near ? styles.near : styles.whole}
      importantForAccessibility="no-hide-descendants"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      {...finger.handlers}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <TrimWave
          style={StyleSheet.absoluteFill}
          from={ends.from}
          to={ends.to}
          whole={durationMs}
          around={near ? ends[near] : -1}
          span={NEAR_MS}
          colour={processColor(c.accent) as number}
          line={processColor(c.text) as number}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    name: { color: c.textMuted, fontSize: TYPE.small },
    whole: { height: TALL },
    near: { height: TALL_NEAR, overflow: 'hidden' },
    buttons: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s },
    left: { color: c.text, fontSize: TYPE.body, fontVariant: ['tabular-nums'] },
    hint: { color: c.textMuted, fontSize: TYPE.hint },
  })
);
