import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { Image } from '../Picture';
import { stripeColours, type Ground } from '../../lib/stats/ground';
import { mix, withAlpha } from '../../lib/theme/colour';
import { requireNativeViewManager } from 'expo-modules-core';
import type { ViewProps } from 'react-native';

/** A pattern drawn by the phone over a card's gradient: see `GroundView.kt`. */
const NativeGround = requireNativeViewManager<ViewProps & { kind: string; ink: string; shade: string; deep: string; values: number[]; seed: string }>('JukeboxAudio', 'GroundView');

/** A card's three colours, darkest first, each one white writing reads on. */
type Stops = readonly [string, string, string];

/** What the recap reads once for every card's ground: the seconds listened in each stripe of the period (`listeningStripes`). */
export type CardGrounds = { stripes: readonly number[] };

/** Nothing read yet: every ground that needs something falls back to the gradient. */
export const NO_GROUNDS: CardGrounds = { stripes: [] };

/**
 * What a recap card is drawn on, under everything else on it (`ground.ts`):
 * the one place a card's ground is drawn, its first child, filling it.
 *
 * Drawn only in ways a picture taken of the card in software keeps, since
 * that picture is what gets shared: gradients, background images, a picture
 * and what the phone draws on its canvas. No blur done
 * by the graphics chip, which such a picture comes out without.
 *
 * [down] has the gradient run straight down with its darkest colour held to
 * that share of the height, for a card with a picture across its top that
 * the colour comes up into. [cover] is the picture taken out of focus, and
 * [stripes] the period's listening for the stripes; where what a ground needs
 * is missing (nothing read yet, nothing listened to) it is the gradient.
 */
export function CardGround({
  ground,
  stops,
  down,
  cover,
  stripes,
  seed,
  unit,
}: {
  ground: Ground;
  stops: Stops;
  down?: number;
  cover?: string;
  stripes?: readonly number[];
  /** What places a pattern on the card, the same for the same album every time: its id. */
  seed?: string;
  /** The card's unit, a point at a card 360 wide: how far out of focus the cover is. */
  unit: number;
}) {
  const gradient = (
    <LinearGradient
      colors={stops}
      start={down != null ? { x: 0.5, y: 0 } : { x: 0.1, y: 0 }}
      end={down != null ? { x: 0.5, y: 1 } : { x: 1, y: 1 }}
      locations={down != null ? [0, down, 1] : [0, 0.55, 1]}
      style={styles.fill}
    />
  );
  if (ground === 'stripes') {
    const most = stripes ? Math.max(0, ...stripes) : 0;
    if (!stripes || most <= 0) return gradient;
    /*
      One gradient across, each stripe's colour at the middle of its band
      and run softly into the next (3 Dec, Kayra: softer; hard edges between
      them were bars, not a ground): one view where a row of fifty-three
      would each have to land on the pixel.
    */
    const colours = stripeColours(stripes, stops);
    const share = 1 / colours.length;
    // The ends held to the edges, so that never fewer than two colours are given.
    return (
      <LinearGradient
        colors={[colours[0]!, colours[0]!, ...colours.slice(1), colours[colours.length - 1]!]}
        locations={[0, 0.5 * share, ...colours.slice(1).map((_, at) => (at + 1.5) * share), 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.fill}
      />
    );
  }
  if (ground === 'grooves' || ground === 'wave' || ground === 'shapes' || ground === 'dots') {
    // The wave is the period's listening; with none, the gradient alone.
    if (ground === 'wave' && !(stripes && stripes.some((each) => each > 0))) return gradient;
    return (
      <View style={styles.fill} pointerEvents="none">
        {gradient}
        <NativeGround
          pointerEvents="none"
          style={styles.fill}
          kind={ground}
          ink={mix(stops[2], '#ffffff', 0.55)}
          shade={stops[0]}
          deep={mix(stops[0], '#000000', 0.35)}
          values={stripes ? [...stripes] : []}
          seed={seed ?? ''}
        />
      </View>
    );
  }
  if (ground === 'blurred' && cover) {
    return (
      <View style={styles.fill} pointerEvents="none">
        {gradient}
        <Image source={{ uri: cover }} style={styles.fill} contentFit="cover" blurRadius={BLUR * unit} />
        {/* The card's colours over it, thinly, and dark enough for white writing on any cover. */}
        <LinearGradient
          colors={[withAlpha(stops[0], BLURRED_OVER), withAlpha(stops[1], BLURRED_OVER), withAlpha(stops[2], BLURRED_OVER)]}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.fill}
        />
      </View>
    );
  }
  return gradient;
}

/** How far out of focus a cover behind a card is, at a card 360 wide, and how much of the card's colours lie over it. */
const BLUR = 24;
const BLURRED_OVER = 0.72;

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
});
