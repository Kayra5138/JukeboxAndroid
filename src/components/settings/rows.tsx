import { Link, type Href } from 'expo-router';
import { createContext, use, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { PageScroll } from '../Page';
import { Pressable } from '../Pressable';
import { Switch } from '../Switch';
import { Text } from './Find';
import { useT } from '../../lib/i18n/index';
import { makeStyles, outlinedClip, useColours, usePressed } from '../../lib/theme/index';
import { ElsewhereIcon } from '../Icons';
import { CARD_GAP, LEADING, ROW, SPACE, TYPE, TOUCH, lineFor } from '../../lib/theme/measures';

/**
 * What a row of Settings is made of, for the tab and for the page each of its
 * categories opens.
 *
 * They were the tab's own while every row was on the tab. The rows have since
 * gone to six pages, and a row has to be the same row on each: so they are
 * kept here once, and their measures are the app's own (`theme/measures.ts`).
 */
export const useRows = makeStyles((c) => StyleSheet.create({
  /*
    One surface per group with its rows ruled off inside it. Clipped, so the
    top and bottom rows are cut to the card's own corners and no row has to
    know whether it is at an end.
  */
  card: { backgroundColor: c.surface, borderRadius: c.radius.card, overflow: 'hidden', ...outlinedClip(c) },
  row: { paddingHorizontal: ROW.horizontal, paddingVertical: ROW.vertical, gap: SPACE.xs },
  /*
    A line of its own between the rows rather than a border on them. As a
    border it had to be turned off again on whichever row came first, and a
    row given its style as a list of two lost its padding when it was also
    inside a Link — so every row here is handed exactly one style object.
  */
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginLeft: ROW.horizontal },
  /** Name on the left, whatever acts on it on the right, on one line. */
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.m, minHeight: TOUCH.row },

  section: {
    color: c.textFaint,
    fontSize: TYPE.label, lineHeight: lineFor(TYPE.label),
    fontWeight: '600',
    letterSpacing: 0.8,
    marginBottom: SPACE.s,
    marginLeft: SPACE.xs,
  },
  /** A heading that follows another card in the same column, and needs room above it. */
  sectionAfter: { marginTop: CARD_GAP },
  /** A line under a card that is about the whole card rather than a row of it. */
  aside: { color: c.textFaint, fontSize: TYPE.hint, lineHeight: LEADING.hint, marginTop: SPACE.s, marginLeft: SPACE.xs },
  /** Where a line of how something went stands under a card (`Note`). */
  noteRoom: { marginTop: SPACE.s, marginLeft: SPACE.xs },

  /*
    Things side by side at the end of a row: what it is set to and its
    chevron. A row of alternatives, one of them the answer, is a `Segmented`.
  */
  choices: { flexDirection: 'row', alignItems: 'center', gap: SPACE.xs },

  title: { color: c.text, fontSize: TYPE.body, lineHeight: lineFor(TYPE.body), flexShrink: 1 },
  /** A row's name with a small sign after it, the two kept together (`LinkRow` `elsewhere`). */
  named: { flexDirection: 'row', alignItems: 'center', gap: SPACE.xs, flexShrink: 1 },
  /** What a row that opens a list is set to at the moment, beside its chevron. */
  value: { color: c.textSecondary, fontSize: TYPE.small, lineHeight: lineFor(TYPE.small), flexShrink: 1 },
  muted: { color: c.textMuted, fontSize: TYPE.small, lineHeight: LEADING.small },
  // A mark drawn as a letter, at the size the letter has to be to be seen as one.
  chevron: { color: c.textDisabled, fontSize: 20, lineHeight: 22, textAlign: 'center' },
  chevronLarge: { color: c.textMuted, fontSize: 28, lineHeight: 30 },

}));

/**
 * The page one category of Settings opens: its cards, scrolling, clear of
 * whatever is at the edges of the glass.
 *
 * [veiled] is for a page that lays a sheet over itself — a layer and not a
 * window, which only the playback sheet is — and [sheets] is where such a
 * sheet and any other go: beside the page and not inside what goes out of
 * focus behind them.
 */
export function SettingsPage({
  veiled = false,
  sheets,
  children,
}: {
  veiled?: boolean;
  sheets?: ReactNode;
  children: ReactNode;
}) {
  // The skeleton every page has: see `PageScroll`.
  return (
    <PageScroll veiled={veiled} sheets={sheets}>
      {children}
    </PageScroll>
  );
}

/**
 * The small capitals over the rows, or over a card: what is under them, and
 * how many. [after] where something stands above it, from which it keeps a
 * card's distance.
 */
export function SectionLabel({ children, after = true }: { children: string; after?: boolean }) {
  const t = useT();
  const rows = useRows();
  return (
    <Text accessibilityRole="header" style={[rows.section, after && rows.sectionAfter]}>
      {t.format.upper(children)}
    </Text>
  );
}

/**
 * The mark at the end of what opens more: a page, a list, what folds open
 * under it. [turned] where it folds: `down` while what is under it is shut
 * and about to open downwards, or open below it; `up` once it is open, for
 * a row that folds back up. Drawn the same everywhere, where some thirty
 * rows each drew their own.
 */
export function Chevron({ turned = null, large = false }: { turned?: 'down' | 'up' | null; /** Pressed on its own, at a row's end: a finger's mark. */ large?: boolean }) {
  const rows = useRows();
  return (
    <Text style={[rows.chevron, large && rows.chevronLarge, turned === 'down' && TURNED_DOWN, turned === 'up' && TURNED_UP]} importantForAccessibility="no">
      ›
    </Text>
  );
}

const TURNED_DOWN = { transform: [{ rotate: '90deg' }] };
const TURNED_UP = { transform: [{ rotate: '-90deg' }] };

/** The line between two rows of a card (`useRows().rule`). */
export function Rule() {
  const rows = useRows();
  return <View style={rows.rule} />;
}

/**
 * A setting that is on or off: its name and its switch on one line, and
 * [hint], what it does, under them. [beside] stands between the name and the
 * switch (arrows to move it up and down a list). Each page drew its own, the
 * same some fifty times.
 */
export function SwitchRow({
  title,
  hint,
  value,
  onChange,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  beside,
}: {
  title: string;
  /** What a screen reader calls the switch, where the name alone does not say what it does. */
  accessibilityLabel?: string;
  hint?: ReactNode;
  value: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
  accessibilityHint?: string;
  beside?: ReactNode;
}) {
  const rows = useRows();
  const toggle = (
    <Switch accessibilityLabel={accessibilityLabel ?? title} accessibilityHint={accessibilityHint} value={value} disabled={disabled} onValueChange={onChange} />
  );
  return (
    <View style={rows.row}>
      <View style={rows.line}>
        <Text style={rows.title}>{title}</Text>
        {beside ? (
          <View style={rows.choices}>
            {beside}
            {toggle}
          </View>
        ) : (
          toggle
        )}
      </View>
      {hint ? <Text style={rows.muted}>{hint}</Text> : null}
    </View>
  );
}

/**
 * A row that opens something more: a page ([href]) or a list of choices
 * ([onPress]). Its name, what it is set to ([value]) beside the chevron that
 * says there is more, and [hint] under them.
 *
 * [elsewhere] is for a setting looked for here whose own place is another
 * page: the name of that page, said beside the chevron, and a small arrow
 * out beside the row's name, so that the row is read as a way there and not
 * as the setting itself (28 Nov, Kayra). A setting is set in one place; every
 * other place it is expected in has this row instead of a copy of it.
 */
export function LinkRow({
  title,
  value,
  hint,
  href,
  onPress,
  elsewhere,
}: {
  title: string;
  value?: string | null;
  hint?: ReactNode;
  href?: Href;
  onPress?: () => void;
  elsewhere?: string;
}) {
  const t = useT();
  const rows = useRows();
  const c = useColours();
  const pressed = usePressed();
  const shown = value ?? elsewhere;
  // Nowhere to go and nothing to do: the same row, said and not pressed, with no › (a credit with no page, 12 Dec).
  if (!href && !onPress) {
    return (
      <View style={rows.row}>
        <View style={rows.line}>
          <Text style={rows.title}>{title}</Text>
          {shown ? (
            <View style={rows.choices}>
              <Text style={rows.value} numberOfLines={1}>
                {shown}
              </Text>
            </View>
          ) : null}
        </View>
        {hint ? <Text style={rows.muted}>{hint}</Text> : null}
      </View>
    );
  }
  const row = (
    <Pressable
      android_ripple={pressed}
      accessibilityRole="button"
      accessibilityHint={elsewhere ? t.settings.elsewhere(elsewhere) : undefined}
      style={rows.row}
      onPress={href ? undefined : onPress}>
      <View style={rows.line}>
        {elsewhere ? (
          <View style={rows.named}>
            <Text style={rows.title}>{title}</Text>
            <ElsewhereIcon size={TYPE.body} color={c.accent} />
          </View>
        ) : (
          <Text style={rows.title}>{title}</Text>
        )}
        <View style={rows.choices}>
          {shown ? (
            <Text style={rows.value} numberOfLines={1}>
              {shown}
            </Text>
          ) : null}
          <Chevron />
        </View>
      </View>
      {hint ? <Text style={rows.muted}>{hint}</Text> : null}
    </Pressable>
  );
  return href ? (
    <Link href={href} asChild>
      {row}
    </Link>
  ) : (
    row
  );
}

/**
 * A row that folds open onto more rows under it: its name and a chevron
 * turned down while it is open, [hint] under them, and [children] beneath
 * it while open, each a row of the same card, a line before the first. For
 * what most never need and some want, kept out of sight until asked for:
 * each bar's own floating (Screen layout), Discover's lists (29 Nov).
 */
export function FoldRow({
  title,
  hint,
  open,
  onToggle,
  children,
}: {
  title: string;
  hint?: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const rows = useRows();
  const pressed = usePressed();
  return (
    <>
      <Pressable
        android_ripple={pressed}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={rows.row}
        onPress={onToggle}>
        <View style={rows.line}>
          <Text style={rows.title}>{title}</Text>
          <Chevron turned={open ? 'down' : null} />
        </View>
        {hint ? <Text style={rows.muted}>{hint}</Text> : null}
      </Pressable>
      {open ? children : null}
    </>
  );
}

/** How wide each of two [Halves] is, measured; null before it is, or one under the other. */
const HalfWidth = createContext<number | null>(null);

/**
 * Two groups of a page beside each other sideways, each exactly half of the
 * width less [gap], and one under the other upright: `<Halves wide><Half>…
 * </Half><Half>…</Half></Halves>`. The width is measured and handed down,
 * not left to the layout to share out: from nothing and grown alike
 * (`flexBasis: 0`), the two came out halves as the page was first drawn
 * sideways, but turned from upright to sideways they were shared by how much
 * each held, the one with the longer words the wider (28 Nov, Kayra). Before
 * the first measure, shared out as before. [stretch] runs the shorter down to
 * the foot of the longer.
 */
export function Halves({
  wide,
  gap = CARD_GAP,
  stretch = false,
  style,
  children,
}: {
  wide: boolean;
  gap?: number;
  stretch?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const [across, setAcross] = useState(0);
  const half = wide && across > 0 ? (across - gap) / 2 : null;
  return (
    <View
      style={[{ gap }, wide && { flexDirection: 'row', alignItems: stretch ? 'stretch' : 'flex-start' }, style]}
      onLayout={(event) => {
        const width = event.nativeEvent.layout.width;
        setAcross((was) => (Math.abs(was - width) < 0.5 ? was : width));
      }}>
      <HalfWidth value={wide ? (half ?? -1) : null}>{children}</HalfWidth>
    </View>
  );
}

/** One of two [Halves]: half the width sideways, the whole of it upright. */
export function Half({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const width = use(HalfWidth);
  return <View style={[width == null ? null : width < 0 ? halves.shared : { width }, style]}>{children}</View>;
}

const halves = StyleSheet.create({
  // Not yet measured: shared out from nothing, which is right as the page is first drawn sideways.
  shared: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 },
});
