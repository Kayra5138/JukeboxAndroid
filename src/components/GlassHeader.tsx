import { StyleSheet, Text, View } from 'react-native';
import { CONTROL, PAGE, SPACE, ROUND, lineFor } from '../lib/theme/measures';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackIcon } from './Icons';
import { Pressable } from './Pressable';
import { useT } from '../lib/i18n/index';
import { makeStyles, outlineWidth, useColours, usePressed } from '../lib/theme/index';
import { HEADER_BAR } from '../lib/ui/bars';
import { BarGlass, ControlLens, lensHalo, LensScope, useLensed, useSceneTarget } from './Frosted';
import { controlFace } from './ControlBar';
import { TopFade } from './UnderBars';
import { useTopFloats } from '../lib/ui/floatingBars';
import { useLandscape } from '../lib/ui/layout';

/**
 * The bar at the top of a pushed screen, in a theme of glass: the way back
 * and the screen's name, drawn as part of the screen.
 *
 * The navigator's own bar is drawn apart from the screen, in a layer of its
 * own, so when one screen of glass was opened over another the screen below
 * went out of focus and darker and its bar did not: its name stood sharp
 * behind the new screen's, in the same place, and the two read as one smear.
 * Drawn here, the bar is in the page and goes back with it.
 *
 * Laid out to the same measures as the bar it stands in for, so that going
 * from a theme of glass to one without moves nothing.
 *
 * Glass itself, as every bar is that something can pass under: washed with
 * the page dense enough to be read over whatever does, and edged where the
 * theme draws edges. [over] lays it over the top of the screen instead of
 * above it, for a screen whose list runs on beneath it (see `UnderBars`);
 * otherwise it takes its room, and the screen begins under it.
 *
 * Also the bar of a page that is no screen of the navigator's but stands as
 * one, so that the two cannot look different: a record opened over the
 * library (`AlbumListing`). [top] is then how much of it is under the clock,
 * where what it is drawn in keeps clear of that already.
 */
export function GlassHeader({
  title,
  onBack,
  over = false,
  top,
}: {
  title: string;
  onBack: (() => void) | null;
  over?: boolean;
  top?: number;
}) {
  const t = useT();
  const styles = useStyles();
  const pressed = usePressed();
  const insets = useSafeAreaInsets();
  const clock = top ?? insets.top;
  // What scrolls under it, out of focus behind it: only where it is laid over a list. See `Frosted`.
  const target = useSceneTarget();
  // All the bars or none, or as set apart: see `useFloats`.
  const floating = useTopFloats();
  const landscape = useLandscape();
  // The name, written straight over what scrolls up under it, glows on the page's colour where the glass bends.
  const lensed = useLensed(over && floating ? target : null);
  const c = useColours();
  const halo = lensed ? lensHalo(c) : null;
  if (floating) {
    /*
      As the top of a tab's page floats (`TopBar`): no bar, the way back a
      bead of glass of its own and the name beside it, over the top of the
      screen fading out (`TopFade`). The same height, so that nothing under
      it moves when the setting does.
    */
    return (
      <View style={[styles.floatBar, over && styles.over, { paddingTop: clock, height: HEADER_BAR + clock }]}>
        {over ? <TopFade /> : null}
        {onBack ? (
          <Pressable
            android_ripple={pressed}
            accessibilityRole="button"
            accessibilityLabel={t.common.back}
            hitSlop={4}
            style={styles.backBead}
            onPress={onBack}>
            {/* A lens over what scrolls under it, where the theme's glass bends: see `ControlLens`. */}
            <LensScope target={over ? target : null}>
              <ControlLens radius={ROUND} />
            </LensScope>
            <BackIcon size={22} />
          </Pressable>
        ) : null}
        <Text accessibilityRole="header" style={[styles.title, !onBack && styles.titleAlone, halo]} numberOfLines={1}>
          {title}
        </Text>
      </View>
    );
  }
  return (
    <View style={[styles.bar, over && styles.over, { paddingTop: clock, height: HEADER_BAR + clock }]}>
      {/* Its back, every bar's (`BarGlass`): the page's own top where bars are not glass, and sideways a frame as the rail is (`useTopLaidOver`). */}
      <BarGlass over={!landscape} target={over ? target : null} edge="bottom" plain={landscape ? 'frame' : 'page'} />
      {onBack ? (
        <Pressable
          android_ripple={{ ...pressed, borderless: true, radius: 22 }}
          accessibilityRole="button"
          accessibilityLabel={t.common.back}
          hitSlop={4}
          style={styles.back}
          onPress={onBack}>
          <BackIcon size={22} />
        </Pressable>
      ) : null}
      <Text accessibilityRole="header" style={[styles.title, !onBack && styles.titleAlone]} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((c) => StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.xs,
    borderBottomWidth: Math.max(StyleSheet.hairlineWidth, outlineWidth(c)),
    borderBottomColor: c.border,
  },
  /*
    Over the top of the screen, and drawn over what is scrolled there though
    it comes first in the page: first, so that a screen reader starts with
    the way back and the name, as it always has.
  */
  over: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1 },
  // Floating: the bar's room and no bar, its sides as a page's.
  floatBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAGE.side },
  // The way back as a control of the bar over a tab's page is, round.
  backBead: { ...controlFace(c), width: CONTROL.height, borderRadius: ROUND, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  back: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: ROUND },
  title: { flex: 1, minWidth: 0, color: c.text, fontSize: 20, lineHeight: lineFor(20), fontWeight: '500', marginLeft: SPACE.l, marginRight: SPACE.l },
  titleAlone: { marginLeft: SPACE.l },
}));
