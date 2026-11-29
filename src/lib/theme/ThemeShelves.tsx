import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, useColorScheme, View } from 'react-native';

import { Button, TextButton } from '../../components/Button';
import { Pressable } from '../../components/Pressable';
import { FadingScroll } from '../../components/FadingScroll';
import { Note } from '../../components/Note';
import { Segmented } from '../../components/Segmented';
import { Text } from '../../components/settings/Find';
import { Chevron, Rule, SwitchRow, useRows } from '../../components/settings/rows';
import { useT } from '../i18n/index';
import { SETTINGS } from '../db/index';
import { haptic } from '../ui/haptics';
import { switchSetting } from '../ui/switchSetting';
import {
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
  useSystemThemes,
  useThemeOffers,
  useThemeShuffle,
  type ThemeId,
  type ThemeOffer,
} from './index';
import { SPACE, TYPE } from './measures';
import { GLASSY, HEADINGS_OF, ThemeTile } from './ThemePicker';

/** Whether the shelves are shown whole, or folded to the theme in use (28 Nov, Kayra). Shown unless folded. */
const shelvesShown = switchSetting(SETTINGS.themeShelvesShown, true);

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
 */
export function ThemeShelves() {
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
  const ticks = shuffle.on && ticking;
  const shown = shelvesShown.useOn();
  const said = t.settings.theme;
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
    if (following) chooseSystemTheme(side, id);
    else chooseTheme(id);
  };

  const tile = (offer: ThemeOffer, folded = false) => {
    const id = offer.id as ThemeId;
    return (
      <ThemeTile
        key={offer.id}
        offer={offer}
        on={following ? id === pair[side] : id === chosen}
        side={following ? { light: id === pair.light, dark: id === pair.dark } : undefined}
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
        onEdit={id === 'custom' ? () => router.push('/theme') : undefined}
      />
    );
  };

  const all = groups.flatMap((group) => group.offers);
  const inUse = following ? [...new Set([pair.light, pair.dark])] : [chosen];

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
        <View style={styles.shelves}>
          {groups.map(({ group, offers }) => {
            const ids = offers.map((offer) => offer.id as ThemeId);
            const whole = ids.every((id) => pool.includes(id));
            return (
              <View key={group} style={styles.shelf}>
                <View style={styles.shelfHead}>
                  <Text style={styles.heading}>{t.themes[HEADINGS_OF(group)]}</Text>
                  {/* While ticking, the whole shelf at once. */}
                  {ticks ? (
                    <TextButton label={whole ? said.shuffle.none : said.shuffle.all} onPress={() => setThemeShuffled(ids, !whole, listed)} />
                  ) : null}
                </View>
                {GLASSY.has(group) ? <Text style={styles.note}>{t.themes.effectsNote}</Text> : null}
                <FadingScroll horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
                  {offers.map((offer) => tile(offer))}
                </FadingScroll>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={[styles.row, styles.folded]}>
          {inUse.map((id) => {
            const offer = all.find((entry) => entry.id === id);
            return offer ? tile(offer, true) : null;
          })}
        </View>
      )}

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
    </View>
  );
}

const useStyles = makeStyles((c) =>
  StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    shelves: { gap: SPACE.l, paddingBottom: SPACE.m },
    side: { paddingHorizontal: SPACE.l, paddingTop: SPACE.m },
    fold: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
    shelf: { gap: SPACE.xs },
    shelfHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACE.l, minHeight: 28 },
    heading: { color: c.textFaint, fontSize: TYPE.small, fontWeight: '600' },
    note: { color: c.textFaint, fontSize: TYPE.label, paddingHorizontal: SPACE.l },
    // The shelf runs from the card's edge to its edge, the first tile in line with the words over it.
    row: { flexDirection: 'row', gap: SPACE.s, paddingHorizontal: SPACE.l },
    folded: { paddingBottom: SPACE.m },
    said: { paddingHorizontal: SPACE.l, paddingBottom: SPACE.m },
    draw: { paddingHorizontal: SPACE.l, paddingBottom: SPACE.m, gap: SPACE.s },
    drawButtons: { flexDirection: 'row', gap: SPACE.s },
  })
);
