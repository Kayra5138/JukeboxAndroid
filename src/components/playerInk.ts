import type { Colours } from '../lib/theme/tokens';

/**
 * The ink of the player's small buttons -- shuffle, repeat, settings, lyrics,
 * the heart -- on the full player and on the bar of what is playing alike.
 *
 * At rest in the theme's muted text, not its disabled one: these are buttons
 * that work, and in the disabled ink they all but vanished over a glass theme's
 * sky (1 Dec, Kayra, on Aero and Dorfic). Muted is close to the text itself on
 * some themes, so a button that is on says so in the accent rather than by
 * being a shade darker.
 */
export function playerInk(c: Colours): { idle: string; on: string } {
  return { idle: c.textMuted, on: c.accent };
}
