import { useRouter } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useColorScheme, View } from 'react-native';

import { Button, TextButton } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Pressable } from '../../components/Pressable';
import { FadingScroll } from '../../components/FadingScroll';
import { Note } from '../../components/Note';
import { Segmented } from '../../components/Segmented';
import { Text } from '../../components/settings/Find';
import { Chevron, Rule, SwitchRow, useRows } from '../../components/settings/rows';
import { useT } from '../i18n/index';
import { SETTINGS } from '../db/index';
import { haptic } from '../ui/haptics';
import { motionReduced } from '../ui/motion';
import { switchSetting } from '../ui/switchSetting';
import {
  choosePlainGlass,
  chooseSystemTheme,
  chooseTheme,
  drawThemeNow,
  followPhone,
  makeStyles,
  pairCrossed,
  usePressed,
  previewTheme,
  setThemeShuffle,
  setThemeShuffled,
  usePlainGlass,
  useSystemThemes,
  useThemeOffers,
  useThemeShuffle,
  type ThemeId,
  type ThemeOffer,
} from './index';
import { lineFor, SPACE, TYPE } from './measures';
import type { ThemeGroup } from './tokens';
import { hasDrawnSky } from './plainSky';
import { themeOf } from './registry';
import { ThemeTile } from './ThemePicker';
import { glassOf } from './Veil';

/** Whether the shelves are shown whole, or folded to the theme in use (28 Nov, Kayra). Shown unless folded. */
const shelvesShown = switchSetting(SETTINGS.themeShelvesShown, true);

/**
 * Whether the card saying a theme of glass held still has no blur has been
 * read: once, put away by its cross, which a notice along the foot was not,
 * cut short and gone before it was read (30 Nov, Kayra).
 */
const stillGlassTold = switchSetting(SETTINGS.stillGlassTold, false);

/**
 * The themes, on shelves at the top of Look & feel (28 Nov, Kayra), where
 * they were a screen of their own behind a row: flat light, flat dark, glass
 * light, glass dark and the special ones, each a row of tiles that scrolls
 * sideways. A tap chooses the theme.
 *
 * Under them, following the phone: a switch, where there was a tile among the
 * themes, and over it a tray that says, while it is on, which side a tap
 * chooses for, the phone's light mode or its dark; the two themes carry a sun
 * and a moon.
 * Either side may be either way up; where one is, it is said under the
 * switch and nothing more.
 *
 * And a different theme each time the app opens: a switch, and while it is
 * on a way of ticking the themes to draw from, in place of choosing — each
 * shelf with a tick for all of it — and of drawing now. Following the phone,
 * each side has its list, ticked while that side is the one in the tray.
 *
 * Folded, only the theme in use is shown, or the two following the phone
 * goes between. A tile held is the whole app in that theme until it is let
 * go, nothing chosen.
 *
 * At the [first] start, the shelves alone and open, every theme on them
 * (2 Dec, Kayra: no handful picked out), a tap choosing the theme outright;
 * following the phone, the plain glass and a different one each time are
 * left to Settings, as is the custom theme's pencil.
 */
export function ThemeShelves({ first = false }: { first?: boolean } = {}) {
  const t = useT();
  const styles = useStyles();
  const rows = useRows();
  const router = useRouter();
  const pressed = usePressed();
  const { groups, chosen } = useThemeOffers();
  const pair = useSystemThemes();
  const following = chosen === 'system';
  // The side a tap chooses for, while following the phone: first the one the phone is on.
  const phone = useColorScheme() === 'light' ? 'light' : 'dark';
  const [side, setSide] = useState<'light' | 'dark'>(phone);
  const shuffle = useThemeShuffle();
  const [ticking, setTicking] = useState(false);
  // Whether a tile is being held for its preview, so that letting go of it lets go of the preview and is not a tap.
  const holding = useRef(false);
  const ticks = !first && shuffle.on && ticking;
  const shown = shelvesShown.useOn() || first;
  const plainGlass = usePlainGlass();
  const said = t.settings.theme;
  // The card saying a theme of glass held still has no blur: see `stillGlassTold`.
  const [tellingStill, setTellingStill] = useState(false);
  // The list a tick goes on: the side's, following the phone; the one list otherwise.
  const listed = following ? side : 'any';
  const pool = shuffle.pools[listed];

  const pick = (id: ThemeId) => {
    if (ticks) {
      const on = !pool.includes(id);
      haptic('choices', on ? 'toggleOn' : 'toggleOff');
      setThemeShuffled([id], on, listed);
      return;
    }
    haptic('choices', 'click');
    if (following && !first) chooseSystemTheme(side, id);
    else chooseTheme(id);
    // A theme of glass chosen with the decoration held still is told, the first time, that it will be without its blur.
    if (motionReduced() && glassOf(themeOf(id).colours) > 0 && !stillGlassTold.isOn()) setTellingStill(true);
  };

  const tile = (offer: ThemeOffer, folded = false) => {
    const id = offer.id as ThemeId;
    return (
      <ThemeTile
        key={offer.id}
        offer={offer}
        on={following ? id === pair[side] : id === chosen}
        side={following && !first ? { light: id === pair.light, dark: id === pair.dark } : undefined}
        ticked={ticks && !folded ? pool.includes(id) : undefined}
        // Folded, a tile is the way back to the shelves.
        onPress={folded ? () => shelvesShown.set(true) : () => pick(id)}
        // Held, the whole app is shown in it until it is let go, and nothing is chosen.
        onLongPress={
          folded
            ? undefined
            : () => {
                haptic('holds', 'hold');
                holding.current = true;
                previewTheme(id);
              }
        }
        onPressOut={() => {
          if (!holding.current) return;
          holding.current = false;
          previewTheme(null);
        }}
        onEdit={id === 'custom' && !first ? () => router.push('/theme') : undefined}
      />
    );
  };

  const all = groups.flatMap((group) => group.offers);
  const inUse = following ? [...new Set([pair.light, pair.dark])] : [chosen];

  const stillCard = (
    // Read and put away by its cross alone (`firm`), and not shown again once it has been.
    <Dialog
      visible={tellingStill}
      onClose={() => {
        setTellingStill(false);
        stillGlassTold.set(true);
      }}
      title={t.settings.still.title}
      body={said.stillGlass}
      crossed
      firm
    />
  );

  /*
    Three kinds, each under its name (7 Dec, Kayra): glass, with the word on
    what it costs said once under it, then its light shelf and its dark; the
    flat themes, the same two shelves; and the special ones, one shelf. The
    shelves themselves unnamed: which is light and which dark is seen. A shelf
    with nothing on it is left out, and a kind with no shelf.
  */
  const shelf = (group: ThemeGroup, offers: readonly ThemeOffer[]) => {
    const ids = offers.map((offer) => offer.id as ThemeId);
    const whole = ids.every((id) => pool.includes(id));
    return (
      <View key={group} style={styles.shelf}>
        {/* While ticking, the whole shelf at once. */}
        {ticks ? (
          <View style={styles.shelfHead}>
            <TextButton label={whole ? said.shuffle.none : said.shuffle.all} onPress={() => setThemeShuffled(ids, !whole, listed)} />
          </View>
        ) : null}
        <ShelfRow style={styles.row} at={offers.findIndex((offer) => inUse.includes(offer.id as ThemeId))}>
          {offers.map((offer) => tile(offer))}
        </ShelfRow>
      </View>
    );
  };
  const offersOf = (group: ThemeGroup) => groups.find((one) => one.group === group)?.offers ?? [];
  const kinds = [
    { key: 'glass', name: t.themes.glassKind, note: t.themes.effectsNote, shelves: ['glassLight', 'glassDark'] },
    { key: 'flat', name: t.themes.flatKind, note: null, shelves: ['flatLight', 'flatDark'] },
    { key: 'special', name: t.themes.specialGroup, note: null, shelves: ['special'] },
  ] as const;

  const shelves = (
    <View style={styles.shelves}>
      {kinds.map((kind) => {
        const filled = kind.shelves.filter((group) => offersOf(group).length > 0);
        if (filled.length === 0) return null;
        return (
          <View key={kind.key} style={styles.kind}>
            <View style={styles.kindHead}>
              <Text accessibilityRole="header" style={styles.kindName}>
                {kind.name}
              </Text>
              {kind.note ? <Text style={styles.note}>{kind.note}</Text> : null}
            </View>
            {filled.map((group) => shelf(group, offersOf(group)))}
          </View>
        );
      })}
    </View>
  );

  if (first) {
    return (
      <View>
        {shelves}
        {stillCard}
      </View>
    );
  }

  return (
    <View>
      <View style={[rows.row, styles.head]}>
        <Text style={rows.title}>{said.title}</Text>
        {/* Folding them, as a section folds: a sign, its words for a screen reader (28 Nov, Kayra). */}
        <Pressable
          android_ripple={{ ...pressed, borderless: true, radius: 22 }}
          accessibilityRole="button"
          accessibilityLabel={shown ? said.shelves.hide : said.shelves.show}
          accessibilityState={{ expanded: shown }}
          hitSlop={8}
          style={styles.fold}
          onPress={() => {
            haptic('choices', 'tick');
            shelvesShown.set(!shown);
          }}>
          <Chevron turned={shown ? 'up' : 'down'} />
        </Pressable>
      </View>
      {shown ? (
        shelves
      ) : (
        <View style={[styles.row, styles.folded]}>
          {inUse.map((id) => {
            const offer = all.find((entry) => entry.id === id);
            return offer ? tile(offer, true) : null;
          })}
        </View>
      )}

      {/*
        The page of a theme of glass plain, in place of its photograph or its
        cover's sky (1 Dec, Kayra): faded while no theme in use has one.
      */}
      <Rule />
      <SwitchRow
        title={said.plainGlass.title}
        hint={said.plainGlass.note}
        value={plainGlass}
        onChange={choosePlainGlass}
        disabled={!inUse.some((id) => hasDrawnSky(themeOf(id)))}
      />

      <Rule />
      {/*
        Which side a tapped theme is for, over the switch it belongs to, and
        there whether or not it is on, only faded while it is off: shown only
        once it was turned on, it pushed the page down under the finger that
        turned it (28 Nov, Kayra).
      */}
      <View style={styles.side}>
        <Segmented
          disabled={!following}
          options={[
            { value: 'light' as const, label: said.follow.side.light },
            { value: 'dark' as const, label: said.follow.side.dark },
          ]}
          value={side}
          // Felt by the tray itself: a second here was two (28 Nov).
          onChange={setSide}
        />
      </View>
      <SwitchRow title={said.follow.title} hint={said.follow.note} value={following} onChange={followPhone} />
      {following && pairCrossed(pair) ? (
        <View style={styles.said}>
          <Note>{said.follow.crossed}</Note>
        </View>
      ) : null}

      <Rule />
      <SwitchRow
        title={said.shuffle.title}
        hint={said.shuffle.note}
        value={shuffle.on}
        onChange={(on) => {
          setThemeShuffle(on);
          if (!on) setTicking(false);
        }}
      />
      {shuffle.on ? (
        <View style={styles.draw}>
          <View style={styles.drawButtons}>
            <Button
              kind="secondary"
              size="small"
              label={ticking ? said.shuffle.done : said.shuffle.tick}
              onPress={() => {
                // The shelves shown for ticking, if they were folded.
                if (!ticking) shelvesShown.set(true);
                setTicking(!ticking);
              }}
            />
            <Button kind="secondary" size="small" label={said.shuffle.now} onPress={drawThemeNow} />
          </View>
          {/* Following the phone, how many each side's list holds: the one left empty is seen at once. */}
          {following ? <Text style={rows.muted}>{said.shuffle.split(shuffle.pools.light.length, shuffle.pools.dark.length)}</Text> : null}
          {(following ? shuffle.pools.light.length + shuffle.pools.dark.length : shuffle.pools.any.length) === 0 ? (
            <Note tone="warn">{said.shuffle.empty}</Note>
          ) : null}
        </View>
      ) : null}
      {stillCard}
    </View>
  );
}

/**
 * A shelf's row of tiles, scrolled when it is first laid out so that the
 * tile [at] (the theme in use on it) is in sight, in the middle as near as
 * the row allows (8 Dec, Kayra): a theme chosen far along its shelf was out
 * of sight each time the page was opened. Only the first time: after, the
 * row is where it was left.
 */
function ShelfRow({ children, at, style }: { children: ReactNode[]; at: number; style: object }) {
  const scroll = useRef<ScrollView | null>(null);
  const placed = useRef({ wide: 0, done: false });
  const place = (x: number, width: number) => {
    const row = placed.current;
    if (row.done || row.wide <= 0) return;
    row.done = true;
    scroll.current?.scrollTo({ x: Math.max(0, x - (row.wide - width) / 2), animated: false });
  };
  const tileAt = useRef<{ x: number; width: number } | null>(null);
  return (
    <FadingScroll
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={style}
      onLayout={(event) => {
        placed.current.wide = event.nativeEvent.layout.width;
        if (tileAt.current) place(tileAt.current.x, tileAt.current.width);
      }}>
      {children.map((child, index) =>
        index === at ? (
          <View
            key="in-use"
            onLayout={(event) => {
              const { x, width } = event.nativeEvent.layout;
              tileAt.current = { x, width };
              place(x, width);
            }}>
            {child}
          </View>
        ) : (
          child
        )
      )}
    </FadingScroll>
  );
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    shelves: { gap: SPACE.xl, paddingBottom: SPACE.m },
    // A kind of theme: its name, then its shelves.
    kind: { gap: SPACE.m },
    kindHead: { gap: SPACE.xxs, paddingHorizontal: SPACE.l },
    kindName: { color: c.text, fontSize: TYPE.heading, lineHeight: lineFor(TYPE.heading), fontWeight: '700' },
    side: { paddingHorizontal: SPACE.l, paddingTop: SPACE.m },
    fold: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
    shelf: { gap: SPACE.xs },
    // Over a shelf only while ticking: its tick for all of it, at the end.
    shelfHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: SPACE.l, minHeight: 28 },
    note: { color: c.textFaint, fontSize: TYPE.label },
    // The shelf runs from the card's edge to its edge, the first tile in line with the words over it.
    row: { flexDirection: 'row', gap: SPACE.s, paddingHorizontal: SPACE.l },
    folded: { paddingBottom: SPACE.m },
    said: { paddingHorizontal: SPACE.l, paddingBottom: SPACE.m },
    draw: { paddingHorizontal: SPACE.l, paddingBottom: SPACE.m, gap: SPACE.s },
    drawButtons: { flexDirection: 'row', gap: SPACE.s },
  })
);
