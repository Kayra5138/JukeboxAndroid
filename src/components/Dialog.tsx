import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Button } from './Button';
import { CardAnswers, type Answer } from './CardAnswers';
import { FloatingCard } from './CardGlass';
import { paneRadius } from './Frosted';
import { FadingScroll } from './FadingScroll';
import { CrossIcon } from './Icons';
import { Floating } from './Floating';
import { Pressable } from './Pressable';
import { makeStyles, outlinedClip } from '../lib/theme/index';
import { useT } from '../lib/i18n/index';
import { CARD_WIDEST, ICON, LEADING, SPACE, TYPE } from '../lib/theme/measures';
import { scrimOf } from '../lib/theme/Veil';

/**
 * A small card over the page that asks or says something: [title], [body]
 * under it, whatever else it needs ([children]), and its answers along the
 * foot (`CardAnswers`). Over a scrim, touching which is [onClose], as Back
 * is; short of the bars (`Floating`). [edge] where what is in it runs to the
 * card's sides, a list of choices (`OptionSheet`), and only the words keep
 * the card's margins.
 *
 * Every card of the app's was this, each its own copy: four margins round the
 * card, three of room inside it, two sizes of heading, two of tallest.
 */
export function Dialog({ visible, onClose, ...card }: DialogProps & { visible: boolean }) {
  return (
    <Floating visible={visible} onClose={onClose}>
      <DialogCard onClose={onClose} {...card} />
    </Floating>
  );
}

type DialogProps = {
  onClose: () => void;
  title?: string;
  /**
   * A cross at the right of the title that closes it, in the place of an
   * answer along the foot: for a card that is read or set and then put away,
   * where a row of one "Close" kept the foot of the card for nothing (24 Nov,
   * Kayra). The cross is the one the player's settings card has (`TabbedCard`).
   */
  crossed?: boolean;
  /** Put away by its cross or Back alone, not by a touch beside it: see `CardFrame`. */
  firm?: boolean;
  /** Beside the title, before its cross: a word that acts on all of what is in the card (All, None). */
  aside?: ReactNode;
  body?: string;
  answers?: Answer[];
  edge?: boolean;
  children?: ReactNode;
};

/** The card itself, for one drawn in a `Floating` of its own making (`TextPrompt`, made afresh each time it opens). */
export function DialogCard({ onClose, title, crossed = false, firm = false, aside, body, answers, edge = false, children }: DialogProps) {
  const styles = useStyles();
  return (
    <CardFrame onClose={onClose} firm={firm} style={[styles.inside, edge && styles.edge]}>
        {title && (crossed || aside) ? (
          <View style={[styles.titleRow, edge && styles.inset]}>
            <Text accessibilityRole="header" style={[styles.title, styles.titleBeside]}>
              {title}
            </Text>
            {aside}
            {crossed ? <CardCross onPress={onClose} /> : null}
          </View>
        ) : title ? (
          <Text accessibilityRole="header" style={[styles.title, edge && styles.inset]}>
            {title}
          </Text>
        ) : null}
        {body ? <Text style={[styles.body, edge && styles.inset]}>{body}</Text> : null}
        {children}
        {answers && answers.length > 0 ? <CardAnswers answers={answers} style={edge ? styles.inset : null} /> : null}
    </CardFrame>
  );
}

/**
 * The frame of every card floating over a page, a question's (`DialogCard`)
 * and a menu's (`MenuCard`) alike: the scrim round it, touched for never
 * mind, and the card's size, corners, fill and edge, from here and nowhere
 * else (24 Nov, Kayra: every card one kind). What is in it lays itself out:
 * a question's words keep a margin, a menu's rows run to its sides.
 */
export function CardFrame({
  onClose,
  scrolls = false,
  firm = false,
  style,
  children,
}: {
  onClose: () => void;
  /**
   * Not put away by a touch beside it, only by its cross or Back: for what
   * has to be read before it goes, a word said once (30 Nov, Kayra: the
   * warning a theme of glass is held still under went before it was read).
   */
  firm?: boolean;
  /**
   * What is in it scrolls itself, a page's lists (`PageCard`): the card is
   * then not a press inside its scrim but stands over it beside it, so that
   * a touch on the card is nobody's and a drag begun anywhere in it is the
   * list's. Inside the scrim, a press itself, it took every drag that began
   * on words, as the card's scroll does unless it is `CardScroll`.
   */
  scrolls?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const styles = useStyles();
  if (scrolls) {
    return (
      <View style={styles.around}>
        <Pressable style={[StyleSheet.absoluteFill, styles.scrim]} onPress={firm ? undefined : onClose} accessible={false} />
        <FloatingCard held={false} style={[styles.card, style]}>
          {children}
        </FloatingCard>
      </View>
    );
  }
  return (
    // Neither the backdrop nor the card is a stop for a screen reader: both are pressable only to sort touches, and as
    // stops they read the heading as a button that does nothing, or one that closes the card unasked.
    <Pressable style={styles.backdrop} onPress={firm ? undefined : onClose} accessible={false}>
      <FloatingCard style={[styles.card, style]}>{children}</FloatingCard>
    </Pressable>
  );
}

/**
 * The cross at the top right of a card that puts it away: a small card's
 * (`Dialog` `crossed`) and the player's settings card's (`TabbedCard`), one
 * and the same, so that every card is closed by the same mark in the same
 * place (24 Nov, Kayra).
 */
export function CardCross({ onPress }: { onPress: () => void }) {
  const t = useT();
  return <Button kind="secondary" size="small" label={t.common.close} mark={(ink) => <CrossIcon size={ICON} color={ink} />} onPress={onPress} />;
}

/**
 * What scrolls in a card: as tall as what is in it, up to what the card
 * allows, and scrolled past that, its ends fading where there is more.
 *
 * The card takes every touch that lands on it and nothing in it wants, so
 * that a touch inside it does not close it as one on the scrim does; and on
 * Android a view that has a touch keeps every move of it from what is inside
 * it. A drag begun on words or on the room between rows went to the card,
 * and the list under the finger never moved (24 Nov, Kayra: Discover's
 * settings). What is in the scroll takes those touches itself, so that the
 * scroll is between it and the card and can have the drag.
 */
export function CardScroll({
  style,
  contentStyle,
  children,
}: {
  style?: StyleProp<ViewStyle>;
  /** How what is in it is laid out: its room and the distance between its parts. */
  contentStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    // A press in it with a keyboard up is the press it was meant to be, not only the keyboard put away (`MenuCard`).
    <FadingScroll style={[scroll.self, style]} keyboardShouldPersistTaps="always">
      <View style={contentStyle} onStartShouldSetResponder={claim}>
        {children}
      </View>
    </FadingScroll>
  );
}

const claim = () => true;

const scroll = StyleSheet.create({ self: { flexGrow: 0 } });

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: scrimOf(c), alignItems: 'center', justifyContent: 'center', padding: SPACE.l },
    around: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACE.l },
    scrim: { backgroundColor: scrimOf(c) },
    card: {
      alignSelf: 'stretch',
      // No wider than reads well on a tablet or a phone on its side.
      maxWidth: CARD_WIDEST,
      width: '100%',
      // Short enough to leave the scrim showing above and below, so there is always somewhere to touch for never mind.
      maxHeight: '85%',
      // Every floating card and pane at one corner: see `paneRadius`.
      borderRadius: paneRadius(c),
      backgroundColor: c.surface,
      // Cut to its corners, for a row's wash pressed at its edge.
      overflow: 'hidden',
      ...outlinedClip(c),
    },
    // A question's: its words a margin in from the card's sides.
    inside: { gap: SPACE.m, padding: SPACE.l },
    edge: { paddingHorizontal: 0 },
    inset: { paddingHorizontal: SPACE.l },
    title: { color: c.text, fontSize: TYPE.heading, fontWeight: '600' },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.m },
    titleBeside: { flex: 1, minWidth: 0 },
    body: { color: c.textMuted, fontSize: TYPE.small, lineHeight: LEADING.small },
  })
);
