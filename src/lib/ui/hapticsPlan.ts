/**
 * How the app vibrates under a touch, as a setting: which kinds of moment
 * vibrate at all, and how strongly. Nothing here knows about a phone, so it
 * can be tested; `haptics.ts` puts the settings table and the motor behind it.
 *
 * Every vibration belongs to one group, and somebody chooses by the group:
 * all of them, the few that say most, none, or their own pick. The phone's
 * own switch for touch feedback is above all of this, and the native side
 * heeds it whatever is chosen here.
 */

/** The kinds of moment there are to feel, each a switch of its own under Custom. */
export const HAPTIC_GROUPS = ['holds', 'choices', 'notches', 'results', 'player', 'menus', 'fun'] as const;
export type HapticGroup = (typeof HAPTIC_GROUPS)[number];

/**
 *  - `holds`: a long press taking, a row lifted and dragged, a finger run down the checkboxes;
 *  - `choices`: switches, tabs of a choice, an option picked;
 *  - `notches`: the places a slider stops — normal speed, nought decibels, the middle — and a chart's columns;
 *  - `results`: something asked for has worked, or has not;
 *  - `player`: the player's own buttons;
 *  - `menus`: a menu or a card opening, felt only by somebody who asked for all of it;
 *  - `fun`: the game's keys, and the shuffle button pressed and pressed again.
 */
export type HapticMode = 'off' | 'essential' | 'balanced' | 'all' | 'custom';
export const HAPTIC_MODES: readonly HapticMode[] = ['off', 'essential', 'balanced', 'all', 'custom'];

/** The ones that say most for what they cost: what a hold did, what came of something, and the game. */
const ESSENTIAL: ReadonlySet<HapticGroup> = new Set(['holds', 'results', 'fun']);

/*
  Between the two, as the app comes (28 Nov, Kayra): the essential few and
  the presses that would feel dead without it, a switch, a choice, the
  player's buttons; and not what comes many times a second or with every
  menu, the stops on a slider and the opening of a card, which are all's.
*/
const BALANCED: ReadonlySet<HapticGroup> = new Set([...ESSENTIAL, 'player', 'choices']);

export type HapticSettings = {
  mode: HapticMode;
  /** Under Custom, the groups that are on. */
  groups: Record<HapticGroup, boolean>;
  /** From nought to one. Only a phone whose motor can be made lighter or stronger takes any notice. */
  strength: number;
};

/**
 * How strong a touch is felt, as a share of the recommended (1): up to twice
 * it, where the heaviest of the phone's own feels is at its fullest. Past 1
 * the same feels are made heavier, in `JukeboxAudioModule.kt` (`composed`).
 * It went to three times, past two the motor driven plainly at its fullest,
 * which was harder but a buzz and not a press, and felt the softer for it
 * (2 Dec, Kayra: "from 155 to 200 Play is pressed, 'ding'; above, it only
 * shakes, 'dit'"); a feel that is a press goes no heavier than this.
 */
export const RECOMMENDED_STRENGTH = 1;
export const STRONGEST = 2;

export const DEFAULT_HAPTICS: HapticSettings = {
  mode: 'balanced',
  // Under Custom, as Balanced has them, until each is set.
  groups: { holds: true, choices: true, notches: false, results: true, player: true, menus: false, fun: true },
  // The recommended, as the page says it is (2 Dec, Kayra: it came at 70%).
  strength: RECOMMENDED_STRENGTH,
};

/** Whether a vibration of [group] is felt, under [settings]. */
export function feels(settings: HapticSettings, group: HapticGroup): boolean {
  switch (settings.mode) {
    case 'off':
      return false;
    case 'essential':
      return ESSENTIAL.has(group);
    case 'balanced':
      return BALANCED.has(group);
    case 'all':
      return true;
    case 'custom':
      return settings.groups[group];
  }
}

/** The settings a stored string says, anything missing or unreadable as it comes. */
export function hapticsFrom(words: string | null): HapticSettings {
  if (!words) return DEFAULT_HAPTICS;
  try {
    const kept = JSON.parse(words) as Partial<HapticSettings> | null;
    const mode = HAPTIC_MODES.includes(kept?.mode as HapticMode) ? (kept!.mode as HapticMode) : DEFAULT_HAPTICS.mode;
    const groups = { ...DEFAULT_HAPTICS.groups };
    for (const group of HAPTIC_GROUPS) {
      const said = kept?.groups?.[group];
      if (typeof said === 'boolean') groups[group] = said;
    }
    const strength =
      typeof kept?.strength === 'number' && Number.isFinite(kept.strength)
        ? Math.min(STRONGEST, Math.max(0.1, kept.strength))
        : DEFAULT_HAPTICS.strength;
    return { mode, groups, strength };
  } catch {
    return DEFAULT_HAPTICS;
  }
}
