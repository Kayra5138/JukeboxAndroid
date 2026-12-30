import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { Animated, StyleSheet, Text, type View } from 'react-native';

import { TextButton } from './Button';
import { CardCross } from './Dialog';
import { useBatch } from './downloads/useBatch';
import { useMotionReduced } from '../lib/ui/motion';
import { Frost, paneRadius, useFrosted } from './Frosted';
import { laid, makeStyles, outlined, outlinedClip } from '../lib/theme/index';
import { SPACE, TOUCH, TYPE, lineFor } from '../lib/theme/measures';
import { useDownloadsButtonPlace, useDownloadsButtonWanted } from '../lib/ui/downloadsButton';
import { motionReduced } from '../lib/ui/motion';

/**
 * What was just done, said for a moment along the foot of the screen, with
 * the way to take it back where there is one ([action]): a song taken out of
 * a list or let go (`UndoNotice`), a song of Discover's turned away
 * (`DiscoverNotice`). Each was the other's copy.
 *
 * As wide as the room it is put in, on one line: what is too long for it is
 * cut at its end, which is where every such sentence puts the song's name,
 * and what can be done is always at the right. [bad] where it says
 * something went wrong, in the colour of a failure and at once to a screen
 * reader; [icon] before the words. [behind]: what is under it, blurred
 * behind its words in a theme of glass, as the bars are (24 Nov, Kayra).
 */
export function Snack({
  text,
  bad = false,
  icon,
  action,
  behind = null,
  onClose,
}: {
  text: string;
  bad?: boolean;
  icon?: ReactNode;
  behind?: RefObject<View | null> | null;
  action?: { label: string; accessibilityLabel?: string; onPress: () => void };
  /** For a notice that stays until it is answered: a cross after the action that puts it away. */
  onClose?: () => void;
}) {
  const styles = useStyles();
  const rise = useRise();
  // A card to be read, not a bar: held still, its own flat colour rather than a bar's veil (see `CardGlass`).
  const still = useMotionReduced();
  const frosted = useFrosted(behind) && !still;
  return (
    <Animated.View
      // Said when it appears, without taking the reader from where it is; a failure at once.
      accessibilityLiveRegion={bad ? 'assertive' : 'polite'}
      accessibilityRole={bad ? 'alert' : undefined}
      style={[styles.snack, frosted && styles.glass, rise]}>
      {frosted && behind ? <Frost target={behind} alone /> : null}
      {icon}
      <Text style={[styles.text, bad && styles.bad]} numberOfLines={1}>
        {text}
      </Text>
      {action ? (
        <TextButton label={action.label} accessibilityLabel={action.accessibilityLabel} strong onPress={action.onPress} style={styles.action} />
      ) : null}
      {onClose ? <CardCross onPress={onClose} /> : null}
    </Animated.View>
  );
}

/** The room at either side of the foot that the floating downloads button takes. */
export type Beside = { readonly left: number; readonly right: number };

const NO_ROOM: Beside = Object.freeze({ left: 0, right: 0 });

/**
 * The room the floating downloads button takes along the foot, at the side
 * it was put (`ui/buttonPlace.ts`), for what lies there beside it, handed to
 * [children]: the button's, while it is there and down at the foot, and none
 * otherwise. In two parts for the reason the button is: with the button
 * switched off, the downloads are not read at all.
 */
export function BesideDownloads({ children }: { children: (room: Beside) => ReactNode }) {
  return useDownloadsButtonWanted() ? <Counted>{children}</Counted> : <>{children(NO_ROOM)}</>;
}

function Counted({ children }: { children: (room: Beside) => ReactNode }) {
  // The button is there for as long as there is a recent download to speak of.
  const batch = useBatch();
  const place = useDownloadsButtonPlace();
  // Put higher than the card along the foot, it is out of its way.
  const there = batch.total > 0 && place.up < DOWNLOADS_ROOM;
  if (!there) return <>{children(NO_ROOM)}</>;
  return <>{children(place.side === 'left' ? { left: DOWNLOADS_ROOM, right: 0 } : { left: 0, right: DOWNLOADS_ROOM })}</>;
}

/** The floating downloads button and the space beside it. */
const DOWNLOADS_ROOM = TOUCH.normal + SPACE.m;

/**
 * Comes up a few points as it fades in, once, when it is first drawn. Run
 * by the phone; and not run at all where Settings has asked for things to
 * hold still, when it is simply there.
 */
function useRise() {
  const [along] = useState(() => new Animated.Value(motionReduced() ? 1 : 0));
  const [style] = useState(() => ({
    opacity: along,
    transform: [{ translateY: along.interpolate({ inputRange: [0, 1], outputRange: [SPACE.s, 0] }) }],
  }));
  useEffect(() => {
    Animated.timing(along, { toValue: 1, duration: 160, useNativeDriver: true }).start();
  }, [along]);
  return style;
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    snack: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACE.s,
      minHeight: TOUCH.normal,
      paddingHorizontal: SPACE.l,
      // A floating card, cornered as every one is: see `paneRadius`.
      borderRadius: paneRadius(c),
      /*
        A flat colour, whatever the theme writes its surfaces in. This lies
        over rows that go on scrolling underneath, and through a fill of glass
        their titles would be read through its own words.
      */
      backgroundColor: laid(c.surfaceRaised, c.bg),
      ...outlined(c, c.borderStrong),
    },
    // Its fill left to the glass, which is cut to its corners.
    glass: { backgroundColor: 'transparent', overflow: 'hidden', ...outlinedClip(c, c.borderStrong) },
    text: { flex: 1, color: c.text, fontSize: TYPE.small, lineHeight: lineFor(TYPE.small) },
    bad: { color: c.danger },
    // In the middle of the card's height, at its right edge, as far in from it as the words are from the left.
    action: { alignSelf: 'center' },
  })
);
