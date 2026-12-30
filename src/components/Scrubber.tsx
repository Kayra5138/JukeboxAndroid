import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View } from 'react-native';

import { useT } from '../lib/i18n/index';
import { scrubbing } from '../lib/player/scrub';
import { makeStyles } from '../lib/theme/index';
import { SPACE, TYPE, lineFor } from '../lib/theme/measures';
import { haptic } from '../lib/ui/haptics';

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** How often the time under the finger is redrawn while scrubbing. */
const LABEL_INTERVAL_MS = 100;

/*
  The bar is drawn three points thick in a strip twenty-odd tall, and that
  strip was all a finger had to land on. Reaching further above and below
  makes it a finger's height to aim at without moving anything on screen.
*/
const SCRUB_SLOP = { top: 13, bottom: 13 };

/** What a screen reader may ask of the bar: a step on and a step back. */
const ADJUST = [{ name: 'increment' }, { name: 'decrement' }];

/**
 * The progress bar, and the way to move through a track.
 *
 * Follows the same rule as Media3's own PlayerControlView: while the finger is
 * down only the display moves, and the song is moved once, when it lifts.
 * Seeking as the finger travels sounds like the track stopping and starting,
 * because that is what it is — every seek is a jump to another part of the
 * file and a buffer refilled from nothing.
 *
 * The bar is driven by an animated value rather than by state. State meant a
 * React render per touch event, sixty a second, each re-measuring a percentage
 * width; an animated value is written to the view without a render at all.
 */
export function Scrubber({
  positionSec,
  durationSec,
  step,
  onSeek,
  remaining = false,
  marks,
  chapters,
  middle,
  follow = true,
}: {
  /** Between the two times: the sleep timer counting down, where one is set. */
  middle?: ReactNode;
  /**
   * Whether the time under the finger is told to what follows this phone's
   * player as it is dragged (`scrub.ts`: the lyrics, the scope): not for a
   * bar of what plays elsewhere, the computer's (`ThereStrip`).
   */
  follow?: boolean;
  positionSec: number;
  durationSec: number;
  /** Places marked in it, in seconds, shown as ticks on the bar: a tape's. */
  marks?: readonly number[];
  /** Where its chapters begin, in seconds, shown as fine breaks in the bar: a tape's. */
  chapters?: readonly number[];
  /** What is left at the right end, for a tape, rather than how long it is. */
  remaining?: boolean;
  /** How far one swipe of a screen reader moves, in seconds: the player's own jump. */
  step: number;
  onSeek: (seconds: number) => void;
}) {
  const styles = useStyles();
  const t = useT();
  const [width, setWidth] = useState(0);
  /** The time under the finger, or null when nobody is scrubbing. */
  const [scrubbed, setScrubbed] = useState<number | null>(null);

  const widthRef = useRef(0);
  const durationRef = useRef(0);
  const followRef = useRef(follow);
  // Kept for the gesture, which is made once; after the drawing, so that the drawing reads no ref.
  useEffect(() => {
    widthRef.current = width;
    durationRef.current = durationSec;
    followRef.current = follow;
  }, [width, durationSec, follow]);

  /** 0 to 1, the share of the track behind the playhead. */
  const [filled] = useState(() => new Animated.Value(0));
  const dragging = useRef(false);
  /** Where the bar starts in window coordinates, fixed for the whole gesture. */
  const originX = useRef(0);
  const lastLabel = useRef(0);
  /**
   * Where the finger last was, from the moment it came down. The gesture's
   * own `moveX` is nought until the finger moves, so a tap that never moved
   * read as a press at the very left of the screen, and sent the track back
   * to its start.
   */
  const fingerX = useRef(0);
  /** Where the last seek was aimed, until the player reports having got there. */
  const settling = useRef<{ seconds: number; since: number } | null>(null);

  /*
    While a finger is down it owns the bar, and for a moment after it lifts it
    still does. The position is polled, so the first reading after a seek is
    the one taken before it — accepting that would drop the bar back to where
    the track used to be and jump it forward again a moment later.

    Given up on after a second, since a seek that never arrives must not leave
    the bar frozen for the rest of the song.
  */
  useEffect(() => {
    if (dragging.current) return;

    const target = settling.current;
    if (target) {
      const arrived = Math.abs(positionSec - target.seconds) < 1.5;
      if (!arrived && Date.now() - target.since < 1000) return;
      settling.current = null;
    }

    filled.setValue(durationSec > 0 ? clamp(positionSec / durationSec) : 0);
  }, [filled, positionSec, durationSec]);

  const panResponder = useMemo(() => {
    const move = (pageX: number) => {
      const fraction = clamp((pageX - originX.current) / (widthRef.current || 1));
      // Straight to the view: the bar keeps up with the finger because nothing
      // between them has to re-render.
      filled.setValue(fraction);

      /*
        The reading below the bar is the one thing here that needs a render, so
        it gets a slower clock than the bar does. At a hundred milliseconds it
        is still quicker than the eye reads a changing number, and it is ten
        renders a second instead of sixty.
      */
      // And to what follows the time under the finger as it goes: see `scrub.ts`.
      if (followRef.current) scrubbing.set(fraction * durationRef.current);
      const now = Date.now();
      if (now - lastLabel.current >= LABEL_INTERVAL_MS) {
        lastLabel.current = now;
        setScrubbed(fraction * durationRef.current);
      }
      return fraction;
    };

    const finish = (fraction: number) => {
      dragging.current = false;
      setScrubbed(null);
      const seconds = fraction * durationRef.current;
      settling.current = { seconds, since: Date.now() };
      if (followRef.current) {
        scrubbing.set(seconds);
        scrubbing.set(null);
      }
      onSeek(seconds);
    };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      /*
        A drag that began on the bar belongs to the bar. Without this the
        player's own drag-to-dismiss asks for the gesture as soon as the finger
        strays upwards or downwards, and the default answer is to hand it over —
        so scrubbing started sliding the screen instead.
      */
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: (event) => {
        dragging.current = true;
        /*
          Taken once, and only here. `locationX` is measured against whichever
          view the touch is over, so recomputing it as the finger travels means
          that the moment it leaves the bar the origin belongs to some other
          view and the position jumps.
        */
        originX.current = event.nativeEvent.pageX - event.nativeEvent.locationX;
        lastLabel.current = 0;
        fingerX.current = event.nativeEvent.pageX;
        move(event.nativeEvent.pageX);
      },
      onPanResponderMove: (_event, gesture) => {
        fingerX.current = gesture.moveX;
        move(gesture.moveX);
      },
      onPanResponderRelease: (_event, gesture) => {
        // Felt as the finger lets go, which is when the song moves; never
        // while it is dragged, which would be a buzz the length of the bar.
        haptic('player', 'tick');
        // A tap never moved, so it ends where it began and seeks there.
        finish(clamp((fingerX.current - originX.current) / (widthRef.current || 1)));
      },
      onPanResponderTerminate: () => {
        dragging.current = false;
        setScrubbed(null);
        if (followRef.current) scrubbing.set(null);
      },
    });
  }, [filled, onSeek]);

  /*
    Slid rather than resized. A width cannot change without laying the view out
    again, and layout is the part that was too slow; a translation is a
    transform, which costs nothing to move.
  */
  // Made again only for a new width: the bar is drawn four times a second, and the rest of what follows is held as well.
  const slide = useMemo(() => filled.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] }), [filled, width]);
  const breaks = useMemo(
    () =>
      chapters && chapters.length > 1 && durationSec > 0 ? (
        <View style={styles.marks} pointerEvents="none" importantForAccessibility="no-hide-descendants">
          {chapters.slice(1).map((at, index) => (
            <View key={index} style={[styles.chapterBreak, { left: `${clamp(at / durationSec) * 100}%` }]} />
          ))}
        </View>
      ) : null,
    [chapters, durationSec, styles]
  );
  const markViews = useMemo(
    () =>
      marks && marks.length > 0 && durationSec > 0 ? (
        <View style={styles.marks} pointerEvents="none" importantForAccessibility="no-hide-descendants">
          {marks.map((at, index) => (
            <View key={index} style={[styles.mark, { left: `${clamp(at / durationSec) * 100}%` }]} />
          ))}
        </View>
      ) : null,
    [marks, durationSec, styles]
  );

  /*
    For a screen reader the bar is one control that says where the track has
    got to and moves by a step when swiped, since a finger dragging along it
    is the one thing such a reader cannot do.

    What it says is rounded down to five seconds. The position arrives four
    times a second, and a value that changed every time would be read out
    again and again for as long as the bar had the reader's attention.
  */
  const heard = scrubbed ?? Math.floor(positionSec / 5) * 5;
  const stepTo = (direction: 1 | -1) => {
    if (durationSec <= 0) return;
    const seconds = Math.min(Math.max(positionSec + direction * step, 0), durationSec);
    settling.current = { seconds, since: Date.now() };
    filled.setValue(clamp(seconds / durationSec));
    onSeek(seconds);
  };

  return (
    <View>
      <View
        style={styles.scrubHitArea}
        hitSlop={SCRUB_SLOP}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t.player.sheet.position}
        accessibilityValue={{
          min: 0,
          max: Math.max(0, Math.round(durationSec)),
          now: Math.min(Math.round(heard), Math.max(0, Math.round(durationSec))),
          text: t.player.sheet.positionValue(formatTime(heard), formatTime(durationSec)),
        }}
        accessibilityActions={ADJUST}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'increment') stepTo(1);
          else if (event.nativeEvent.actionName === 'decrement') stepTo(-1);
        }}
        {...panResponder.panHandlers}>
        {/*
          Never what a finger lands on, so that where it lands is measured
          against the bar itself. The fill is slid along by however much has
          played, and a press caught by it was measured against wherever it
          had been slid to: early in a tape, a press near the start sent it
          near the end.
        */}
        <View style={styles.scrubTrack} pointerEvents="none">
          <Animated.View
            style={[styles.scrubFill, { width, transform: [{ translateX: slide }] }]}
          />
        </View>
        {/* Breaks in the bar where a chapter begins, finer than a mark, which is somebody's own. */}
        {breaks}
        {/* Over the bar and taller than it, so a mark shows on the part heard as well as on the part to come. */}
        {markViews}
      </View>
      {/* Said by the bar itself to a screen reader; see above. */}
      <View style={styles.times}>
        <Text style={styles.time} importantForAccessibility="no">{formatTime(scrubbed ?? positionSec)}</Text>
        {middle}
        <Text style={styles.time} importantForAccessibility="no">
          {/* A length not known yet (a stream, a tape still being read) is not nothing left. */}
          {!(durationSec > 0)
            ? '–:––'
            : remaining
              ? `−${formatTime(Math.max(0, durationSec - (scrubbed ?? positionSec)))}`
              : formatTime(durationSec)}
        </Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    scrubHitArea: { paddingVertical: SPACE.s, justifyContent: 'center' },
    scrubTrack: { height: 3, borderRadius: 2, backgroundColor: c.borderStrong, overflow: 'hidden' },
    scrubFill: { height: 3, backgroundColor: c.text },
    marks: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center' },
    chapterBreak: { position: 'absolute', width: 2, height: 7, marginLeft: -1, backgroundColor: c.bg, opacity: 0.85 },
    mark: { position: 'absolute', width: 3, height: 11, marginLeft: -1.5, borderRadius: 1.5, backgroundColor: c.accent },
    times: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SPACE.s },
    time: { color: c.textFaint, fontSize: TYPE.label, lineHeight: lineFor(TYPE.label), fontVariant: ['tabular-nums'] },
  })
);
