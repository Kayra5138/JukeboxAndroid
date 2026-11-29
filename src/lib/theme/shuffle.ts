import { THEMES, type ThemeChoice, type ThemeId } from './registry.ts';

/**
 * A different theme each time the app is opened, out of the ones somebody
 * has said they like.
 *
 * Two settings: whether it is on, and which themes it draws from. They are
 * kept apart so that turning it off does not forget the list, and a list can
 * be made before it is turned on.
 *
 * The draw is made once, as the app starts, and what it draws becomes the
 * chosen theme like any other — written down, shown as chosen in the picker,
 * there to be changed by hand for the rest of the day. So nothing else in
 * the app knows about this at all.
 */

/** The themes a stored list names, in the registry's order. One that is no longer a theme is no choice. */
export function poolFrom(stored: string | null): ThemeId[] {
  const named = new Set((stored ?? '').split(','));
  return THEMES.filter((theme) => named.has(theme.id)).map((theme) => theme.id);
}

/** The other direction: what to write down for a list. */
export function poolToSetting(pool: readonly ThemeId[]): string {
  return THEMES.filter((theme) => pool.includes(theme.id))
    .map((theme) => theme.id)
    .join(',');
}

/** A list with one theme put in or taken out. */
export function withTheme(pool: readonly ThemeId[], theme: ThemeId, on: boolean): ThemeId[] {
  return THEMES.filter((entry) => (entry.id === theme ? on : pool.includes(entry.id))).map((entry) => entry.id);
}

/**
 * The theme to open in, or null to leave the choice as it stands.
 *
 * Null with nothing to draw from. With one theme in the list it is that
 * theme, every time, which is what was asked for. With more, never the one
 * the app was last in: the point is a change, and a draw that came up the
 * same twice running would look as if it had not been made.
 *
 * [random] is `Math.random` to the app and whatever a test likes to a test.
 */
export function drawn(pool: readonly ThemeId[], last: ThemeChoice, random: () => number): ThemeId | null {
  if (pool.length === 0) return null;
  const others = pool.length > 1 ? pool.filter((theme) => theme !== last) : pool;
  return others[Math.min(others.length - 1, Math.floor(random() * others.length))] ?? null;
}

/**
 * The themes a draw is made from, as Look & feel ticks them (28 Nov, Kayra):
 * one list where the theme is chosen outright, and one for each side where it
 * follows the phone, ticked while that side is being chosen for. A theme may
 * be on both sides' lists.
 */
export type Pools = { any: readonly ThemeId[]; light: readonly ThemeId[]; dark: readonly ThemeId[] };

/**
 * A draw for each side of the pair following the phone, from that side's
 * list: a side whose list is empty keeps the theme it has. Each side's draw is
 * another than the one it had, where there is another to be had.
 */
export function drawnPair(
  pools: Pools,
  pair: { light: ThemeId; dark: ThemeId },
  random: () => number
): { light: ThemeId; dark: ThemeId } {
  return {
    light: drawn(pools.light, pair.light, random) ?? pair.light,
    dark: drawn(pools.dark, pair.dark, random) ?? pair.dark,
  };
}
