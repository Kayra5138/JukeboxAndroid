import { StyleSheet, Text, View } from 'react-native';
import { Pressable } from '../../components/Pressable';

import { finishOf, page } from './effects';
import { atStep, ROUND } from './measures';
import { MoonIcon, PencilIcon, SunIcon, TickIcon } from '../../components/Icons';
import {
  makeStyles,
  outlined,
  useColours,
  usePressed,
  type Palette,
  type ThemeOffer,
  type ThemeGroup,
} from './index';
import { useT, type Strings } from '../i18n/index';

/** The heading over each group. The first has none: it is the app as it comes. */
const HEADINGS: Record<ThemeGroup, keyof Strings['themes']> = {
  flatLight: 'flatLightGroup',
  flatDark: 'flatDarkGroup',
  glassLight: 'glassLightGroup',
  glassDark: 'glassDarkGroup',
  special: 'specialGroup',
};

/** The shelves of glass, which carry a word on what glass costs. */
export const GLASSY: ReadonlySet<ThemeGroup> = new Set(['glassLight', 'glassDark']);

/** The heading over each shelf. */
export const HEADINGS_OF = (group: ThemeGroup): keyof Strings['themes'] => HEADINGS[group];

/**
 * One theme as a tile: a small picture of it with its name under it, as the
 * picker and the shelves in Look & feel lay them out (28 Nov, Kayra). The
 * ring says it is the one chosen; [side] marks it as the theme of the
 * phone's light mode or dark one, or both, where the theme follows the phone;
 * [ticked], where the draw's themes are being ticked, is a box in its top
 * right corner; [onEdit], the Custom theme's, a pencil in its top left.
 */
export function ThemeTile({
  offer,
  on,
  side,
  ticked,
  role = 'radio',
  onPress,
  onLongPress,
  onPressOut,
  onEdit,
}: {
  offer: ThemeOffer;
  on: boolean;
  side?: { light: boolean; dark: boolean };
  ticked?: boolean;
  role?: 'radio' | 'checkbox';
  onPress: () => void;
  onLongPress?: () => void;
  onPressOut?: () => void;
  onEdit?: () => void;
}) {
  const t = useT();
  const c = useColours();
  const styles = useStyles();
  const pressed = usePressed();
  const name = t.themes[offer.nameKey];
  const used = [side?.light ? t.settings.theme.follow.used.light : null, side?.dark ? t.settings.theme.follow.used.dark : null]
    .filter(Boolean)
    .join(', ');
  return (
    <Pressable
      android_ripple={pressed}
      accessibilityRole={ticked !== undefined ? 'checkbox' : role}
      accessibilityLabel={used ? `${name}, ${used}` : name}
      accessibilityState={{ checked: ticked ?? on }}
      style={styles.tile}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressOut={onPressOut}
      delayLongPress={350}>
      <View style={[styles.ring, on && styles.ringOn]}>
        <View style={styles.swatch}>
          {offer.samples.map((sample) => (
            <Sample key={sample.id} colours={sample.colours} />
          ))}
        </View>
        {/* Which side of the phone's light and dark it is the theme for: a sun, a moon, or both. */}
        {side && (side.light || side.dark) ? (
          <View style={styles.sides} pointerEvents="none">
            {side.light ? <SunIcon size={12} color={c.onAccent} /> : null}
            {side.dark ? <MoonIcon size={12} color={c.onAccent} /> : null}
          </View>
        ) : null}
        {ticked !== undefined ? (
          <View style={[styles.tick, ticked && styles.tickOn]} pointerEvents="none">
            {ticked ? <TickIcon size={12} color={c.onAccent} /> : null}
          </View>
        ) : null}
      </View>
      {onEdit ? (
        <Pressable
          android_ripple={{ ...pressed, borderless: true, radius: 16 }}
          accessibilityRole="button"
          accessibilityLabel={t.settings.theme.edit}
          hitSlop={8}
          style={styles.edit}
          onPress={onEdit}>
          <PencilIcon size={14} color={c.text} />
        </Pressable>
      ) : null}
      <Text style={[styles.name, on && styles.nameOn]} numberOfLines={2}>
        {name}
      </Text>
    </Pressable>
  );
}

/**
 * A theme in a thumbnail: its page, with a card on it carrying a line of
 * text, a quieter line, and its accent.
 *
 * Takes whatever width it is given, so that following the phone can be two
 * of these side by side, the light and the dark it goes between.
 *
 * A theme that is more than its colours is shown with what else it has, as
 * far as a thumbnail can: its page is its backdrop, and its card has its
 * sheen.
 */
function Sample({ colours }: { colours: Palette }) {
  // Its card's corner the app's at the step of roundness chosen, so that the samples show that too.
  const corner = atStep(useColours().radius, 5);
  return (
    <View style={[sample.page, page(colours)]}>
      <View style={[sample.card, { borderRadius: corner, backgroundColor: colours.surface, borderColor: colours.border }, finishOf(colours, StyleSheet.hairlineWidth)]}>
        <View style={sample.lines}>
          <View style={[sample.line, { backgroundColor: colours.text }]} />
          <View style={[sample.lineShort, { backgroundColor: colours.textMuted }]} />
        </View>
        <View style={[sample.dot, { backgroundColor: colours.accent }]} />
      </View>
    </View>
  );
}

/** Shapes only. The colours are each sample's own and are handed in as it is drawn. */
const sample = StyleSheet.create({
  page: { flex: 1, justifyContent: 'flex-end', padding: 6 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 5,
    paddingVertical: 6,
  },
  lines: { flex: 1, gap: 3 },
  line: { height: 3, borderRadius: 1.5, width: '90%' },
  lineShort: { height: 3, borderRadius: 1.5, width: '55%' },
  dot: { width: 9, height: 9, borderRadius: 4.5 },
});

const useStyles = makeStyles((c) => StyleSheet.create({
  tile: { width: 86, gap: 4 },
  /*
    The mark of the one chosen, and room for it round the ones that are not,
    so that choosing does not move anything. Round the outside of the picture
    rather than over it: the picture is another theme's colours, and a ring
    in this theme's accent laid on those could vanish against any of them.
  */
  ring: { borderRadius: atStep(c.radius, 12), borderWidth: 2, borderColor: 'transparent', padding: 2 },
  ringOn: { borderColor: c.accent },
  /*
    An edge of its own, in this theme's colours: a sample whose page is the
    colour of the card the picker lies on would otherwise have no outline.
  */
  swatch: {
    flexDirection: 'row',
    height: 50,
    borderRadius: atStep(c.radius, 8),
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.borderStrong,
  },
  name: { color: c.textSecondary, fontSize: 12.5, lineHeight: 16, marginLeft: 3 },
  nameOn: { color: c.text, fontWeight: '600' },
  // The marks over the picture, each in a corner of its own: the sides at the foot, the box at the top right, the pencil at the top left.
  sides: { position: 'absolute', right: 6, bottom: 6, flexDirection: 'row', gap: 2, paddingHorizontal: 4, paddingVertical: 2, borderRadius: ROUND, backgroundColor: c.accent },
  tick: { position: 'absolute', right: 6, top: 6, width: 18, height: 18, borderRadius: c.radius.check, borderWidth: 1.5, borderColor: c.onAccent, backgroundColor: '#00000040', alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: c.accent, borderColor: c.accent },
  edit: { position: 'absolute', left: 6, top: 6, width: 26, height: 26, borderRadius: ROUND, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceRaised, ...outlined(c) },
}));
