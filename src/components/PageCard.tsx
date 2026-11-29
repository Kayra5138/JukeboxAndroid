import { createContext, use, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from './Button';
import { CardPagesOf, useCardPages } from './CardPages';
import { CardCross, CardFrame } from './Dialog';
import { Floating } from './Floating';
import { BackIcon } from './Icons';
import { useT } from '../lib/i18n/index';
import { makeStyles } from '../lib/theme/index';
import { ICON, SPACE, TYPE } from '../lib/theme/measures';

/** How what is in a `PageCard` puts it away, to go somewhere else: none outside one. */
const LeaveOf = createContext<(() => void) | null>(null);

/**
 * [go], somewhere else in the app, from wherever this is drawn: in a
 * `PageCard`, the card put away first, which would otherwise stand over the
 * page gone to. For what can be drawn on a page or in a card alike.
 */
export function useLeave(): (go: () => void) => void {
  const leave = use(LeaveOf);
  return (go) => {
    leave?.();
    go();
  };
}

/** Whether what is drawn here is in a `PageCard`, where going back is putting the card away. */
export function useInPageCard(): boolean {
  return use(LeaveOf) != null;
}

/**
 * A page floating over the tab as a card, while [visible]: [title] over it
 * with the card's cross, and [children], a page's body, under that. As tall
 * as a card may be whatever is in it, the page's lists and scrolling its
 * own. What it opens opens in it (`PageInCard`), with a way back; its small
 * questions stand over it. Back puts it away, as [onClose].
 *
 * For a page opened from a button as a thing to do and put away, rather than
 * a place gone to (the tapes view's marks, settings and Add tapes, 25 Nov,
 * Kayra): the same page is still a page where it is gone to.
 */
export function PageCard({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Floating visible={visible} onClose={onClose}>
      <PageCardBody title={title} onClose={onClose}>
        {children}
      </PageCardBody>
    </Floating>
  );
}

function PageCardBody({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useT();
  const styles = useStyles();
  const { pages, open } = useCardPages();
  const top = open.at(-1) ?? null;
  return (
    <CardFrame onClose={onClose} scrolls style={styles.card}>
      <LeaveOf value={onClose}>
        <CardPagesOf value={pages}>
          <View style={styles.head}>
            {top ? <Button kind="secondary" size="small" label={t.common.back} mark={(ink) => <BackIcon size={ICON} color={ink} />} onPress={top.onClose} /> : null}
            <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
              {top ? top.title : title}
            </Text>
            <CardCross onPress={onClose} />
          </View>
          {/* Kept, out of sight, under a page it opened: what is open in it is its own. */}
          <View style={[styles.fill, top && styles.away]}>{children}</View>
          {top == null ? null : top.bare ? (
            <View key={top.key} style={styles.fill}>
              {top.body}
            </View>
          ) : (
            <ScrollView key={top.key} style={styles.fill} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              {top.body}
            </ScrollView>
          )}
        </CardPagesOf>
      </LeaveOf>
    </CardFrame>
  );
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    // As tall as a card goes: a page's lists fill it, rather than a card drawn as tall as what is in it.
    card: { height: '85%' },
    head: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s, padding: SPACE.m, paddingBottom: SPACE.s },
    title: { flex: 1, color: c.text, fontSize: TYPE.heading, fontWeight: '600' },
    fill: { flex: 1 },
    away: { display: 'none' },
    body: { padding: SPACE.m },
  })
);
