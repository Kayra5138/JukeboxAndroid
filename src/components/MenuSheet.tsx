import { createContext, use, type ReactNode } from 'react';
import { SPACE, TYPE, lineFor } from '../lib/theme/measures';
import { StyleSheet, Text, View } from 'react-native';

import { About } from './About';
import { CardCross, CardFrame, CardScroll } from './Dialog';
import { Floating } from './Floating';
import { Image } from './Picture';
import { Pressable } from './Pressable';
import { makeStyles, useColours, usePressed } from '../lib/theme/index';

/**
 * The parts every sheet a long press opens is made of, so that they are one
 * look: what it is about at the top, with its picture; the most used of what
 * can be done across under that; and the rest in a list, each with a mark of
 * its own, the one that destroys something last and in red. What each does is
 * said to a screen reader and is not written under it.
 */

/** What can be drawn for an entry, in the colour it is given. */
export type MenuIcon = (props: { size: number; color: string }) => ReactNode;

/** How big the picture at the top of a menu is, for [art] drawn there. */
export const MENU_ART = 48;

/**
 * The top of the sheet. [picture] is left out where the thing has no picture
 * of its own, and [art] stands in its place where the picture is drawn by
 * something of its own (a list's square of four); [accessory] goes at the end; [about], what the thing says of
 * itself, under all of it, its first lines and the rest a press away
 * (`About`): an episode's summary, which its row has no room for.
 */
/**
 * A menu, as a card floating over the page, short of the bars (`Floating`): a
 * song's, held, a list's, what to do with what is ticked, where to add a song.
 * Every menu is one of these, in a tab and in the player alike (24 Nov,
 * Kayra): a page of its own was too much for a play next or a heart, and a
 * sheet from the foot of the screen was a third kind of thing.
 *
 * In the frame every floating card has (`CardFrame`), its rows to its sides,
 * its heading (`MenuHeader`) with the cross that puts it away, and what is
 * more than it has room for scrolling (`CardScroll`).
 */
export function MenuCard({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const styles = useStyles();
  return (
    <Floating visible={visible} onClose={onClose}>
      <CardFrame onClose={onClose}>
        <MenuClose value={onClose}>
          <CardScroll contentStyle={styles.menuBody}>{children}</CardScroll>
        </MenuClose>
      </CardFrame>
    </Floating>
  );
}

/**
 * How the menu a heading is in is put away, where it is a card over the page
 * (`MenuCard`): the heading then has the cross every card has at its top
 * right (`CardCross`), by itself, rather than each menu remembering to give
 * it one (24 Nov, Kayra). A page has its own way back and gives none.
 */
export const MenuClose = createContext<(() => void) | null>(null);

export function MenuHeader({
  title,
  detail,
  picture,
  art,
  accessory,
  under,
  about,
}: {
  title: string;
  /** A line of words, or of words some of which lead somewhere (`NameLinks`). */
  detail?: ReactNode;
  picture?: string | null | false;
  /** Drawn where the picture goes, the picture's size: see `MENU_ART`. */
  art?: ReactNode;
  accessory?: ReactNode;
  /** A line under the rest, for something the thing is in the middle of. */
  under?: ReactNode;
  about?: string | null;
}) {
  const styles = useStyles();
  const close = use(MenuClose);
  const head = (
    <View style={[styles.header, close ? styles.headerInCard : null]}>
      {art ? (
        <View style={styles.cover}>{art}</View>
      ) : picture !== false ? (
        <View style={styles.cover}>
          {picture ? <Image source={{ uri: picture }} style={styles.coverPicture} contentFit="cover" transition={0} /> : null}
        </View>
      ) : null}
      <View style={styles.named}>
        <Text accessibilityRole="header" style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        {detail ? (
          <Text style={styles.detail} numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
        {under}
      </View>
      {accessory}
      {close ? <CardCross onPress={close} /> : null}
    </View>
  );
  if (!about) return head;
  return (
    <>
      {head}
      <View style={styles.about}>
        <About text={about} />
      </View>
    </>
  );
}

/** One of those across the top: a mark and a short name, the whole name said to a screen reader. */
export type QuickEntry = {
  key: string;
  icon: MenuIcon;
  short: string;
  label: string;
  hint?: string;
  disabled?: boolean;
  onPress: () => void;
};

export function MenuQuick({ entries }: { entries: readonly QuickEntry[] }) {
  const c = useColours();
  const styles = useStyles();
  const pressed = usePressed();
  if (entries.length === 0) return null;
  return (
    <View style={styles.quick}>
      {entries.map((entry) => {
        const Icon = entry.icon;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={entry.label}
            accessibilityHint={entry.hint}
            accessibilityState={{ disabled: entry.disabled }}
            android_ripple={pressed}
            disabled={entry.disabled}
            key={entry.key}
            style={[styles.quickEntry, entry.disabled && styles.off]}
            onPress={entry.onPress}>
            <Icon size={24} color={c.accent} />
            <Text style={styles.quickLabel} numberOfLines={2}>
              {entry.short}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** One of the list. */
export function MenuEntry({
  icon: Icon,
  label,
  hint,
  detail,
  danger = false,
  disabled = false,
  onPress,
}: {
  icon: MenuIcon;
  label: string;
  hint?: string;
  /** A line under the name, for a choice that needs saying more of than its name: how a song is shared. */
  detail?: string;
  danger?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const c = useColours();
  const styles = useStyles();
  const pressed = usePressed();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      android_ripple={pressed}
      disabled={disabled}
      style={[styles.action, disabled && styles.off]}
      onPress={onPress}>
      <Icon size={22} color={danger ? c.danger : c.accent} />
      {detail ? (
        <View style={styles.actionWords}>
          <Text style={danger ? styles.destructive : styles.actionLabel} numberOfLines={1}>
            {label}
          </Text>
          <Text style={styles.detail} numberOfLines={2}>
            {detail}
          </Text>
        </View>
      ) : (
        <Text style={danger ? styles.destructive : styles.actionLabel} numberOfLines={1}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

/** The sheet's top's room at its sides, which its words under it keep as well. */
const HEADER_SIDE = 20;

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    /*
      As much over its first entry as under its last, where a card has no name
      at its head (the player's computer button: 11 Dec, Kayra, the two entries
      sat high); a card's name takes that much off its own room above, so that
      a card with one looks as it did.
    */
    menuBody: { paddingTop: SPACE.m, paddingBottom: SPACE.m },
    header: { flexDirection: 'row', alignItems: 'center', gap: SPACE.m, paddingHorizontal: HEADER_SIDE, paddingTop: SPACE.l, paddingBottom: SPACE.m },
    // In a card, whose body already has room over it (`menuBody`).
    headerInCard: { paddingTop: SPACE.l - SPACE.m },
    // Under the name, at its margins, before what can be done.
    about: { paddingHorizontal: HEADER_SIDE, paddingBottom: SPACE.m },
    cover: { width: MENU_ART, height: MENU_ART, borderRadius: c.radius.cover, overflow: 'hidden', backgroundColor: c.surfaceRaised },
    coverPicture: { width: MENU_ART, height: MENU_ART },
    named: { flex: 1, gap: SPACE.xxs },
    title: { color: c.text, fontSize: TYPE.heading, lineHeight: lineFor(TYPE.heading), fontWeight: '600' },
    detail: { color: c.textMuted, fontSize: TYPE.small, lineHeight: lineFor(TYPE.small) },
    quick: {
      flexDirection: 'row',
      paddingHorizontal: SPACE.s,
      paddingBottom: SPACE.xs,
      marginBottom: SPACE.xs,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.border,
    },
    quickEntry: { flex: 1, alignItems: 'center', gap: SPACE.xs, paddingVertical: SPACE.s, paddingHorizontal: SPACE.xxs },
    quickLabel: { color: c.text, fontSize: TYPE.hint, lineHeight: lineFor(TYPE.hint), textAlign: 'center' },
    action: { flexDirection: 'row', alignItems: 'center', gap: SPACE.l, paddingHorizontal: SPACE.l, paddingVertical: SPACE.m },
    actionWords: { flex: 1 },
    actionLabel: { flex: 1, color: c.text, fontSize: TYPE.body, lineHeight: lineFor(TYPE.body) },
    destructive: { flex: 1, color: c.danger, fontSize: TYPE.body, lineHeight: lineFor(TYPE.body) },
    off: { opacity: 0.4 },
  })
);
