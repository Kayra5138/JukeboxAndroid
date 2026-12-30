/**
 * How white light of a colour temperature lights each of red, green and
 * blue, as a share of daylight's (6500K): the black body's colour, as
 * Redshift's table has it, every five hundred degrees.
 */
const WHITES: readonly (readonly [number, number, number, number])[] = [
  [2000, 1, 0.5436, 0.0868],
  [2500, 1, 0.6437, 0.2882],
  [3000, 1, 0.7198, 0.4286],
  [3500, 1, 0.7799, 0.5464],
  [4000, 1, 0.8285, 0.6482],
  [4500, 1, 0.8686, 0.7369],
  [5000, 1, 0.902, 0.8147],
  [5500, 1, 0.9302, 0.8829],
  [6000, 1, 0.9543, 0.9446],
  [6500, 1, 1, 1],
];

/**
 * What each of red, green and blue is multiplied by, as they are written
 * (sRGB), for the screen to look lit at [kelvin]: the light's own share
 * taken back through the screen's curve, so that what is multiplied is what
 * a colour filter multiplies (`warmWindow`, a `ColorMatrix` over the
 * window). The same numbers warm a colour here (`warmed`), so what the
 * tests read is what is drawn.
 */
export function warmthGains(kelvin: number): [number, number, number] {
  const at = Math.min(6500, Math.max(2000, kelvin));
  const upper = WHITES.findIndex(([k]) => k >= at);
  const [k1, ...high] = WHITES[upper]!;
  const [k0, ...low] = WHITES[Math.max(0, upper - 1)]!;
  const share = k1 === k0 ? 0 : (at - k0) / (k1 - k0);
  return [0, 1, 2].map((i) => (low[i]! + (high[i]! - low[i]!) * share) ** (1 / 2.2)) as [number, number, number];
}

/** [colour], `#rrggbb` or `#rrggbbaa`, under the [gains]; its alpha as it was. */
export function warmed(colour: string, [r, g, b]: readonly [number, number, number]): string {
  const channel = (at: number, gain: number) =>
    Math.round(parseInt(colour.slice(at, at + 2), 16) * gain)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(1, r)}${channel(3, g)}${channel(5, b)}${colour.slice(7)}`;
}
