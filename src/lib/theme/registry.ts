import { aero } from './themes/aero.ts';
import { aurora } from './themes/aurora.ts';
import { auroraLight } from './themes/auroraLight.ts';
import { black } from './themes/black.ts';
import { contrast } from './themes/contrast.ts';
import { cover } from './themes/cover.ts';
import { coverLight } from './themes/coverLight.ts';
import { custom } from './themes/custom.ts';
import { dark } from './themes/dark.ts';
import { dusk } from './themes/dusk.ts';
import { forest } from './themes/forest.ts';
import { frost } from './themes/frost.ts';
import { sundown } from './themes/sundown.ts';
import { dorfic } from './themes/dorfic.ts';
import { abyss } from './themes/abyss.ts';
import { amber } from './themes/amber.ts';
import { grove } from './themes/grove.ts';
import { obsidian } from './themes/obsidian.ts';
import { rain } from './themes/rain.ts';
import { citrus } from './themes/citrus.ts';
import { sakura } from './themes/sakura.ts';
import { seaglass } from './themes/seaglass.ts';
import { glass } from './themes/glass.ts';
import { ice } from './themes/ice.ts';
import { lavender } from './themes/lavender.ts';
import { light } from './themes/light.ts';
import { material } from './themes/material.ts';
import { midnight } from './themes/midnight.ts';
import { mint } from './themes/mint.ts';
import { pastel } from './themes/pastel.ts';
import { peach } from './themes/peach.ts';
import { plum } from './themes/plum.ts';
import { sepia } from './themes/sepia.ts';
import { sunset } from './themes/sunset.ts';
import type { Need, Surroundings, Theme, ThemeGroup } from './tokens.ts';
import { createStore } from '../ui/store.ts';

/**
 * The themes there are, in the order the picker shows them.
 *
 * Adding one is a file beside `dark.ts` answering the same tokens, a line
 * here, and its name in each language's `themes`. Nothing else knows how many
 * there are: the picker is drawn from this list, and screens only ever read
 * tokens.
 *
 * A theme that is worked out as the app runs — from the cover of what is
 * playing, from the phone's wallpaper, from colours somebody chose — is the
 * same line here. What makes it different is in its own file, as a `dynamic`
 * that says what it needs and what to make of it; `resolveTheme` below is the
 * only thing that looks.
 */
export const THEMES = [
  /*
    In the order of the shelves (8 Dec, Kayra's table): each shelf takes its
    themes in the order they are here. Glass, light then dark; flat, light
    then dark, each its plain one and then its Adaptive first; and the
    special shelf, where Black and Sepia moved to.
  */
  frost,
  auroraLight,
  aero,
  seaglass,
  sakura,
  dorfic,
  citrus,
  glass,
  aurora,
  sundown,
  abyss,
  obsidian,
  amber,
  grove,
  light,
  coverLight,
  pastel,
  ice,
  lavender,
  peach,
  mint,
  dark,
  cover,
  dusk,
  midnight,
  plum,
  sunset,
  forest,
  custom,
  rain,
  black,
  sepia,
  material,
  contrast,
] as const satisfies readonly Theme[];

export type ThemeId = (typeof THEMES)[number]['id'];

/** Follow the phone, or one theme by name. */
export type ThemeChoice = 'system' | ThemeId;

/** What `'system'` means when the phone is in its light mode, and in its dark one, until somebody says otherwise. */
export const SYSTEM_LIGHT: ThemeId = 'light';
export const SYSTEM_DARK: ThemeId = 'dark';

/** The two themes following the phone goes between: one for its light mode, one for its dark. */
export type SystemThemes = { light: ThemeId; dark: ThemeId };

/** The pair a stored pair of settings means. One that names no theme, or is absent, is the default for its side. */
export function systemThemesFrom(light: string | null, dark: string | null): SystemThemes {
  const named = (stored: string | null, otherwise: ThemeId): ThemeId =>
    THEMES.find((theme) => theme.id === stored)?.id ?? otherwise;
  return { light: named(light, SYSTEM_LIGHT), dark: named(dark, SYSTEM_DARK) };
}

/**
 * The pair in use. Held like the choice itself, outside React, and read by
 * `resolveTheme`: following the phone is then one choice with two themes
 * behind it, and which two is a setting like any other.
 *
 * Any theme may stand on either side. A dark theme by day is an odd thing to
 * want and nobody's business to forbid; and the themes that are worked out —
 * from the cover, from the wallpaper — settle which way up they are for
 * themselves.
 */
export const systemThemes = createStore<SystemThemes>({ light: SYSTEM_LIGHT, dark: SYSTEM_DARK });

/** The app as it comes: Night glass (3 Dec, Kayra), rather than following the phone. */
export const DEFAULT_THEME_CHOICE: ThemeChoice = 'glass';

/** The shelves the themes are laid out on, in their order: glass first, above the flat (5 Dec, Kayra). */
export const THEME_GROUPS = ['glassLight', 'glassDark', 'flatLight', 'flatDark', 'special'] as const satisfies readonly ThemeGroup[];

export function themeOf(id: ThemeId): Theme {
  return THEMES.find((theme) => theme.id === id) ?? dark;
}

/**
 * The choice a stored setting means. Following the phone, where it was
 * chosen, is kept; a theme that has since been removed is no choice at all.
 */
export function themeChoiceFrom(stored: string | null): ThemeChoice {
  if (stored === 'system') return 'system';
  return THEMES.find((theme) => theme.id === stored)?.id ?? DEFAULT_THEME_CHOICE;
}

/** What is known when nothing has been found out: a dark phone, silent, from before Android 12, with no colours chosen. */
export const NOTHING_AROUND: Surroundings = { scheme: 'dark', cover: null, coverHues: null, system: null, custom: null };

/**
 * The last thing each worked-out theme was worked out to, and from what.
 *
 * Screens are redrawn when the theme they are handed is a different object,
 * and their styles are kept by palette; a theme made afresh on every ask
 * would look like a change of theme every time anything was drawn. So the
 * same surroundings get the same object back. One answer a theme is plenty:
 * the surroundings move forwards, and nobody asks about the track before.
 * One for each of light and dark, which are asked about side by side.
 */
const worked = new Map<string, { around: Surroundings; theme: Theme }>();

/** A theme as it is in these surroundings: itself, if it is written down. */
function inSurroundings(theme: Theme, around: Surroundings): Theme {
  if (!theme.dynamic) return theme;
  // By the scheme as well: the Themes page asks for one theme as it is in
  // the light and in the dark together, and kept under one name the two
  // threw each other out, a new object at every ask.
  const key = `${theme.id}/${around.scheme}`;
  const last = worked.get(key);
  if (
    last &&
    last.around.scheme === around.scheme &&
    last.around.cover === around.cover &&
    last.around.coverHues === around.coverHues &&
    last.around.system === around.system &&
    last.around.custom === around.custom
  ) {
    return last.theme;
  }
  const { base, colours } = theme.dynamic.resolve(around);
  const made: Theme = { ...theme, base, colours };
  worked.set(key, { around, theme: made });
  return made;
}

/**
 * The theme to draw with, from what was chosen and what the phone says.
 *
 * A phone that does not say is taken to be dark. That is what the app was
 * before it could be anything else, and it is the kinder guess to be wrong
 * with: a dark screen in a bright room is dim, a white one in a dark room is
 * a torch.
 *
 * [around] is for the themes that are worked out, and can be left off by
 * anything that only wants to know which theme a choice means.
 *
 * [pair] is the two themes following the phone goes between. A component
 * hands in the pair it is watching, so that what it draws is plainly made
 * from it; anything else can leave it off and gets the pair in use.
 */
export function resolveTheme(
  choice: ThemeChoice,
  system: string | null | undefined,
  around: Omit<Surroundings, 'scheme'> = NOTHING_AROUND,
  pair: SystemThemes = systemThemes.get()
): Theme {
  const scheme = system === 'light' ? 'light' : 'dark';
  const theme = themeOf(choice === 'system' ? pair[scheme] : choice);
  if (!theme.dynamic) return theme;
  /*
    Only what the theme said it needs is passed on, so that it is not made
    again for a change in something it never looks at: the cover changing
    under the wallpaper's theme is no change to it.
  */
  return inSurroundings(theme, {
    scheme,
    cover: theme.dynamic.needs.includes('cover') ? around.cover : null,
    coverHues: theme.dynamic.needs.includes('cover') ? (around.coverHues ?? null) : null,
    system: theme.dynamic.needs.includes('system') ? around.system : null,
    custom: theme.dynamic.needs.includes('custom') ? around.custom : null,
  });
}

/** Whether a theme can be offered on this phone. Every written-down theme can. */
export function isOffered(theme: Theme, around: Surroundings): boolean {
  return theme.dynamic?.available?.(around) ?? true;
}

/** What has to be fetched for a choice to be drawn: nothing, for most. */
export function needsOf(choice: ThemeChoice): readonly Need[] {
  if (choice !== 'system') return themeOf(choice).dynamic?.needs ?? [];
  /*
    Both sides of the pair, whichever the phone is on: it can change its mind
    while the app is open, and the theme it turns to should find what it
    needs already fetched.
  */
  const { light, dark } = systemThemes.get();
  return [...new Set([...(themeOf(light).dynamic?.needs ?? []), ...(themeOf(dark).dynamic?.needs ?? [])])];
}

/** What has been chosen. Set through `chooseTheme`; read by `useTheme`. */
export const currentThemeChoice = createStore<ThemeChoice>(DEFAULT_THEME_CHOICE);

/**
 * The cover's colours, the phone's palette and the colours of the theme
 * somebody made, as last found out.
 *
 * Held like the choice, outside React, and for the same reason: the theme is
 * read by everything, including the layout that sits above the player, and
 * what the cover is can only be known below it. Whoever knows writes here;
 * whoever draws reads, and neither has to be inside the other.
 */
export const themeSurroundings = createStore<Omit<Surroundings, 'scheme'>>(NOTHING_AROUND);
