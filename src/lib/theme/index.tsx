import { StatusBar } from 'expo-status-bar';
import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';

import { DEFAULT_SEEDS, seedsFrom, seedsToSetting, type CustomSeeds } from './custom.ts';
import {
  currentThemeChoice,
  isOffered,
  needsOf,
  resolveTheme,
  systemThemes,
  systemThemesFrom,
  THEME_GROUPS,
  themeChoiceFrom,
  themeOf,
  THEMES,
  themeSurroundings,
  type ThemeChoice,
  type ThemeId,
} from './registry.ts';
import { drawn, drawnPair, poolFrom, poolToSetting, withTheme, type Pools } from './shuffle.ts';
import { readSystemPalette } from './systemPalette.ts';
import JukeboxAudio from '../../../modules/jukebox-audio/index.ts';
import type { Colours, Need, Palette, Theme, ThemeGroup } from './tokens.ts';
import { ROUNDNESS, scaleOf, type Roundness } from './measures.ts';
import { readSetting, SETTINGS, whenChangedElsewhere, writeSetting } from '../db/index';
import { createStore } from '../ui/store.ts';

export { withAlpha } from './colour.ts';
export { DEFAULT_SEEDS, type CustomSeeds } from './custom.ts';
export { outlined, outlinedClip, outlinedControl, outlineWidth, ringed } from './edges.ts';
export { backdropOf, controlGo, effectsOf, laid, page, scene } from './effects.ts';
import { withPlainSky } from './plainSky.ts';
import { withRoundness, withSquareCovers } from './rounded.ts';
export { THEMES, type ThemeChoice, type ThemeId } from './registry.ts';
export type { Palette, Theme, ThemeGroup } from './tokens.ts';

/**
 * The half of the theme that needs the app around it: the stored choice, what
 * the phone says, and the hooks a screen draws with.
 *
 * Like the language, the choice is one value held outside React and there is
 * no provider to forget: a component that asks is subscribed. The only context
 * is the one a `ThemeScope` sets, for the parts of the app that are a fixed
 * theme whatever was chosen.
 *
 * A theme that is worked out as the app runs is no exception. What it is
 * worked out from — the cover that is playing, the phone's palette — is one
 * more value held outside React, kept up to date by `ThemeSurroundings`, and
 * a component that asks for the theme is subscribed to that as well. The
 * colours of the theme somebody made are held there too, and are written
 * from here, since they are a setting and not something found out.
 */

/**
 * Reads the stored choice. Called once, before anything is drawn; see
 * `loadLanguage` for why. With [draw] false, as when the theme was chosen on
 * the computer and arrives by a sync, the choice is taken as it is and no
 * theme is drawn for the shuffle: that is done once, as the app opens.
 */
export function loadTheme(draw = true): void {
  try {
    // Before the choice, since following the phone is drawn with these.
    systemThemes.set(systemThemesFrom(readSetting(SETTINGS.themeLight), readSetting(SETTINGS.themeDark)));
  } catch {
    // The plain pair, which is what it was before there was a choice.
  }
  try {
    const stored = themeChoiceFrom(readSetting(SETTINGS.theme));
    /*
      Or one drawn from the themes somebody likes, where they have asked for
      a different one each time. Drawn here, once, and written down as the
      choice, so that for the rest of this run it is a chosen theme like any
      other and nothing else has to know how it was come by.
    */
    const on = draw && readSetting(SETTINGS.themeShuffle) === 'true';
    if (on && stored === 'system') {
      /*
        Following the phone: a draw for each side from that side's own list,
        written down as the pair, so that the phone turning dark later in the
        run turns to the dark side's draw and not a new one.
      */
      const pools = poolsStored();
      const pair = drawnPair(pools, systemThemes.get(), Math.random);
      setPair(pair);
      currentThemeChoice.set(stored);
    } else {
      const pool = on ? poolFrom(readSetting(SETTINGS.themeShufflePool)) : [];
      const turn = drawn(pool, stored, Math.random);
      currentThemeChoice.set(turn ?? stored);
      if (turn && turn !== stored) writeSetting(SETTINGS.theme, turn);
    }
  } catch {
    // Following the phone is the default, and a fine thing to fall back to.
  }
  /*
    The colours of the theme somebody made, read with the choice so that an
    app set to it opens in it. Only where some were stored: with none, the
    theme is its default without being told, and nothing has to be written
    for an app that never opens the editor.
  */
  try {
    const stored = readSetting(SETTINGS.customTheme);
    if (stored) themeSurroundings.set({ ...themeSurroundings.get(), custom: seedsFrom(stored) });
    else if (!draw) themeSurroundings.set({ ...themeSurroundings.get(), custom: null });
  } catch {
    // The default colours, which are a theme too.
  }
  try {
    const stored = readSetting(SETTINGS.roundness);
    if (stored && (ROUNDNESS as readonly string[]).includes(stored)) roundness.set(stored as Roundness);
    // The covers' own; where there is none yet, the corners' if they were chosen, so that nothing changes until it is set.
    const covers = readSetting(SETTINGS.coverRoundness);
    if (covers && (ROUNDNESS as readonly string[]).includes(covers)) coverRoundness.set(covers as Roundness);
    else if (stored) coverRoundness.set(roundness.get());
    tellWidget(coverRoundness.get());
  } catch {
    // The corners as they were before there was a choice.
  }
  try {
    plainGlass.set(readSetting(SETTINGS.plainGlass) === 'true');
  } catch {
    // The pages of glass as they are drawn.
  }
  // Here and not later, so that an app set to the wallpaper's colours opens in them.
  readSystemPalette();
}

/**
 * How round the corners are, chosen in Settings: a step of `ROUNDNESS`,
 * drawn into every theme as its corners (`Colours.radius`), so that the one
 * choice is every corner at once, as the theme is every colour.
 */
// Rounder than the middle step as the app comes, the covers square (2 Dec, Kayra).
const roundness = createStore<Roundness>('rounder');

export function useRoundness(): Roundness {
  return useSyncExternalStore(roundness.subscribe, roundness.get);
}

export function chooseRoundness(level: Roundness): void {
  roundness.set(level);
  writeSetting(SETTINGS.roundness, level);
}

/**
 * How round the covers' corners are: a step of `ROUNDNESS` of their own,
 * apart from the cards and buttons round them (28 Nov, Kayra), drawn into
 * every theme as `Colours.radius.cover`.
 */
const coverRoundness = createStore<Roundness>('sharp');

export function useCoverRoundness(): Roundness {
  return useSyncExternalStore(coverRoundness.subscribe, coverRoundness.get);
}

export function chooseCoverRoundness(level: Roundness): void {
  coverRoundness.set(level);
  writeSetting(SETTINGS.coverRoundness, level);
  tellWidget(level);
}

/**
 * Whether the themes of glass whose page is a photograph or the cover's sky
 * have a plain gradient for a page instead (1 Dec, Kayra), as they did
 * before they had photographs: see `withPlainSky`. Off until it is turned on.
 */
const plainGlass = createStore(false);

export function usePlainGlass(): boolean {
  return useSyncExternalStore(plainGlass.subscribe, plainGlass.get);
}

export function choosePlainGlass(on: boolean): void {
  plainGlass.set(on);
  writeSetting(SETTINGS.plainGlass, on ? 'true' : 'false');
}

/** [theme] as it is drawn: its page plain where that is chosen, and its corners. */
function drawnAs(theme: Theme, plainPage: boolean, level: Roundness, covers: Roundness): Theme {
  return withRoundness(plainPage ? withPlainSky(theme) : theme, level, covers);
}

/** The home screen widget rounds its cover as the app does (28 Nov, Kayra); a build from before it could be told is not. */
function tellWidget(level: Roundness): void {
  void JukeboxAudio.setWidgetCoverScaleAsync?.(scaleOf(level))?.catch(() => {});
}


/** Changes the theme, for good, and redraws everything. */
export function chooseTheme(choice: ThemeChoice): void {
  currentThemeChoice.set(choice);
  writeSetting(SETTINGS.theme, choice);
  // The bars float as they are set to beside it, whatever the theme (26 Nov, Kayra): choosing one no longer sets them.
}

/**
 * Changes the colours the custom theme is made from, for good.
 *
 * Whether or not it is the theme in use: its tile in the picker is drawn
 * from these, and it is redrawn either way. The app is only redrawn when it
 * is the one chosen, since no other theme is made again for a change in
 * something it never looks at.
 *
 * A new object each time, which is what says the colours have changed — a
 * worked-out theme is kept by what it was worked out from, and asked again
 * with the same object it answers with the same palette. So the object held
 * is left alone between one change and the next, and is never altered in
 * place.
 */
export function saveCustomTheme(seeds: CustomSeeds): void {
  const held: CustomSeeds = { background: seeds.background, accent: seeds.accent, surface: seeds.surface };
  themeSurroundings.set({ ...themeSurroundings.get(), custom: held });
  writeSetting(SETTINGS.customTheme, seedsToSetting(held));
}

/** The colours the custom theme is made from at the moment: for its editor. */
export function useCustomSeeds(): CustomSeeds {
  const around = useSyncExternalStore(themeSurroundings.subscribe, themeSurroundings.get);
  return around.custom ?? DEFAULT_SEEDS;
}

/** The lists a draw is made from, as stored: see `Pools`. */
function poolsStored(): Pools {
  return {
    any: poolFrom(readSetting(SETTINGS.themeShufflePool)),
    light: poolFrom(readSetting(SETTINGS.themeShufflePoolLight)),
    dark: poolFrom(readSetting(SETTINGS.themeShufflePoolDark)),
  };
}

/** The setting each list is kept under. */
const POOL_SETTING = {
  any: SETTINGS.themeShufflePool,
  light: SETTINGS.themeShufflePoolLight,
  dark: SETTINGS.themeShufflePoolDark,
} as const;

/** Whether the app opens in a theme drawn at random, and from which; held like the choice, for the shelves that set them. */
const shuffle = createStore<{ on: boolean; pools: Pools } | null>(null);

const NO_POOLS: Pools = { any: [], light: [], dark: [] };

function shuffleNow(): { on: boolean; pools: Pools } {
  let held = shuffle.get();
  if (!held) {
    try {
      held = { on: readSetting(SETTINGS.themeShuffle) === 'true', pools: poolsStored() };
    } catch {
      held = { on: false, pools: NO_POOLS };
    }
    shuffle.set(held);
  }
  return held;
}

/*
  The theme chosen on the computer (a sync): everything of it read again, and
  everything drawn in it drawn again at once.
*/
whenChangedElsewhere(
  [
    SETTINGS.theme,
    SETTINGS.themeLight,
    SETTINGS.themeDark,
    SETTINGS.customTheme,
    SETTINGS.roundness,
    SETTINGS.coverRoundness,
    SETTINGS.plainGlass,
    SETTINGS.themeShuffle,
    SETTINGS.themeShufflePool,
    SETTINGS.themeShufflePoolLight,
    SETTINGS.themeShufflePoolDark,
  ],
  () => {
    loadTheme(false);
    shuffle.set(null);
    glassAgain.set(glassAgain.get() + 1);
  }
);

/*
  Counted up when the theme comes from elsewhere (a sync) to whatever is on
  the screen: the glass of the bars is made again (`Frost`). It takes in
  what is behind it only when it or the list under it moves, and a page
  whose picture changed under it kept the last theme's dark glass until the
  tab was changed (10 Dec, Kayra: Night glass to DORFic from the computer).
*/
export const glassAgain = createStore(0);

/** The draw's settings, watched. Read from the database the first time anything asks. */
export function useThemeShuffle(): { on: boolean; pools: Pools } {
  return useSyncExternalStore(shuffle.subscribe, shuffleNow);
}

/** Turns the draw on or off. The lists are kept either way. */
export function setThemeShuffle(on: boolean): void {
  shuffle.set({ ...shuffleNow(), on });
  writeSetting(SETTINGS.themeShuffle, on ? 'true' : 'false');
}

/**
 * Puts [themes] into a list the draw is made from, or takes them out: the
 * list for the theme chosen outright (`any`), or a side's where the theme
 * follows the phone.
 */
export function setThemeShuffled(themes: readonly ThemeId[], on: boolean, side: keyof Pools): void {
  const now = shuffleNow();
  const pool = themes.reduce((list, theme) => withTheme(list, theme, on), now.pools[side]);
  shuffle.set({ ...now, pools: { ...now.pools, [side]: pool } });
  writeSetting(POOL_SETTING[side], poolToSetting(pool));
}

/**
 * A draw now rather than at the next opening (28 Nov, Kayra: "change now"):
 * for each side of the pair where the theme follows the phone, for the theme
 * itself otherwise. Nothing where there is nothing to draw from.
 */
export function drawThemeNow(): void {
  const { pools } = shuffleNow();
  const choice = currentThemeChoice.get();
  if (choice === 'system') {
    setPair(drawnPair(pools, systemThemes.get(), Math.random));
    return;
  }
  const turn = drawn(pools.any, choice, Math.random);
  if (turn) chooseTheme(turn);
}

/** Both sides of the pair at once, kept and written down. */
function setPair(pair: { light: ThemeId; dark: ThemeId }): void {
  systemThemes.set(pair);
  writeSetting(SETTINGS.themeLight, pair.light);
  writeSetting(SETTINGS.themeDark, pair.dark);
}

/**
 * Follows the phone's light and dark, or stops: following, the choice is the
 * pair; stopping, it is the theme the phone has it on just now, so that
 * nothing on the screen changes for it.
 */
export function followPhone(on: boolean): void {
  if (on) {
    chooseTheme('system');
    return;
  }
  const now = resolveTheme('system', Appearance.getColorScheme(), themeSurroundings.get(), systemThemes.get());
  chooseTheme(now.id as ThemeId);
}

/**
 * Whether a side of the pair is the other way up: a dark theme for the
 * phone's light mode, or a light one for its dark. Allowed; only said
 * (28 Nov, Kayra: "nobody is stopping you").
 */
export function pairCrossed(pair: { light: ThemeId; dark: ThemeId }): boolean {
  return themeOf(pair.light).base === 'dark' || themeOf(pair.dark).base === 'light';
}

/** The two themes following the phone goes between, watched. */
export function useSystemThemes(): { light: ThemeId; dark: ThemeId } {
  return useSyncExternalStore(systemThemes.subscribe, systemThemes.get);
}

/** Says which theme following the phone uses in the phone's light mode, or in its dark one. */
export function chooseSystemTheme(mode: 'light' | 'dark', theme: ThemeId): void {
  systemThemes.set({ ...systemThemes.get(), [mode]: theme });
  writeSetting(mode === 'light' ? SETTINGS.themeLight : SETTINGS.themeDark, theme);
}

/*
  A theme shown and not chosen: the one a finger is held on in the shelves,
  drawn as the whole app for as long as it is held (28 Nov, Kayra), and gone
  when it is let go. Nothing is written down for it.
*/
const previewed = createStore<ThemeId | null>(null);

/** Shows [theme] in place of the one chosen while it is held, or, with null, the one chosen again. */
export function previewTheme(theme: ThemeId | null): void {
  previewed.set(theme);
}

/** Whether a theme is shown just now without being chosen: for what must not be made afresh under the finger holding it. */
export function usePreviewing(): boolean {
  return useSyncExternalStore(previewed.subscribe, () => previewed.get() !== null);
}

/** What the theme in use has to have fetched for it, watched: for whoever does the fetching. */
export function useThemeNeeds(): readonly Need[] {
  const choice = useThemeChoice();
  const pair = useSystemThemes();
  if (choice !== 'system') return needsOf(choice);
  return [...new Set([...needsOf(pair.light), ...needsOf(pair.dark)])];
}

/** What is chosen, which is not always a theme: for the picker. */
export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(currentThemeChoice.subscribe, currentThemeChoice.get);
}

const Scoped = createContext<Theme | null>(null);

/**
 * The theme this part of the screen is drawn in.
 *
 * Usually the one chosen, or the phone's. Inside a `ThemeScope` it is the
 * scope's, and nothing inside can tell the difference, which is the point.
 */
export function useTheme(): Theme {
  const scoped = useContext(Scoped);
  const resolved = useSyncExternalStore(themeInUse.subscribe, themeInUse.get);
  return scoped ?? resolved;
}

/*
  The theme in use, worked out once for everybody from what it is worked out
  from, and watched as one. Asked of each of them by everything drawn in a
  colour, it was four watches and a listener on the phone's light and dark
  for every one of them -- some twenty-five for each row of a list, made and
  let go as rows came and went in a scroll -- and everything drawn again for
  a change of something the theme in use never looks at.
*/
const themeInUse = (() => {
  let held: Theme | null = null;
  const listeners = new Set<() => void>();
  let stop: (() => void) | null = null;
  const work = () =>
    drawnAs(
      resolveTheme(previewed.get() ?? currentThemeChoice.get(), Appearance.getColorScheme(), themeSurroundings.get(), systemThemes.get()),
      plainGlass.get(),
      roundness.get(),
      coverRoundness.get()
    );
  const again = () => {
    const next = work();
    if (next === held) return;
    held = next;
    for (const listener of [...listeners]) listener();
  };
  const watch = () => {
    const off = [
      currentThemeChoice.subscribe(again),
      previewed.subscribe(again),
      themeSurroundings.subscribe(again),
      systemThemes.subscribe(again),
      roundness.subscribe(again),
      coverRoundness.subscribe(again),
      plainGlass.subscribe(again),
    ];
    const scheme = Appearance.addChangeListener(again);
    return () => {
      for (const one of off) one();
      scheme.remove();
    };
  };
  return {
    get: (): Theme => {
      // Watched, it is kept up to date as it changes; unwatched, it is worked out as asked.
      if (stop == null || held == null) held = work();
      return held;
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      if (stop == null) {
        stop = watch();
        held = work();
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && stop != null) {
          stop();
          stop = null;
        }
      };
    },
  };
})();

/** One line of the picker: something to choose, and the themes it would be drawn in, to show a sample of. */
export type ThemeOffer = {
  id: ThemeChoice;
  /** Its name, as a key of the `themes` section. */
  nameKey: Theme['nameKey'] | 'system';
  /** One theme, or for following the phone the two it goes between, light first. */
  samples: readonly Theme[];
};

/**
 * Everything the picker offers, in its groups and its order, and which of
 * them is in use.
 *
 * From the registry and nothing else: a theme added there is offered here,
 * in the group it names, with a sample drawn from its own tokens. Following
 * the phone is put first as the one choice that is not a theme. A theme that
 * cannot be had on this phone is left out; and should it be the one chosen
 * all the same, what is in use is said to be following the phone, because
 * that is how such a theme draws and something ought to be marked.
 *
 * The worked-out themes are sampled as they are at this moment, so the
 * wallpaper's is shown in the wallpaper's colours before it is chosen.
 */
export function useThemeOffers(): {
  chosen: ThemeChoice;
  groups: { group: ThemeGroup; offers: ThemeOffer[] }[];
  system: ThemeOffer;
} {
  const choice = useThemeChoice();
  const system = useColorScheme();
  const around = useSyncExternalStore(themeSurroundings.subscribe, themeSurroundings.get);
  const pair = useSystemThemes();
  const scheme = system === 'light' ? 'light' : 'dark';

  const offered = THEMES.filter((theme) => isOffered(theme, { ...around, scheme }));
  const groups = THEME_GROUPS.map((group) => {
    const offers: ThemeOffer[] = offered
      .filter((theme) => theme.group === group)
      .map((theme) => ({
        id: theme.id,
        nameKey: theme.nameKey,
        samples: [resolveTheme(theme.id, system, around)],
      }));
    return { group, offers };
  }).filter((entry) => entry.offers.length > 0);

  return {
    chosen: choice === 'system' || offered.some((theme) => theme.id === choice) ? choice : 'system',
    groups,
    // Following the phone, as a tile of its own for the first start, which offers it among a few: the pair it goes between, each as it is now.
    system: { id: 'system', nameKey: 'system', samples: [resolveTheme(pair.light, 'light', around), resolveTheme(pair.dark, 'dark', around)] },
  };
}

/** The colours alone, with the corners, which is nearly always what is wanted: `const c = useColours()`. */
export function useColours(): Colours {
  // Every theme handed out is one with its corners: the one in use, and a scope's.
  return useTheme().colours as Colours;
}

/**
 * Holds everything inside it to one theme, whatever is chosen.
 *
 * For what has a look of its own: the tiles game, which is lit like an arcade
 * and would be a different game on white, and a surface coloured from an
 * album cover, where the words have to suit the cover and not the theme.
 *
 * [statusBar] is for a scope that fills the screen. The clock and the battery
 * are drawn over it, in whatever shade suits the theme outside, and have to be
 * told that what is under them now is something else. The last one drawn wins
 * and the one beneath comes back when this goes, so nothing has to undo it.
 */
export function ThemeScope({
  theme,
  statusBar = false,
  children,
}: {
  theme: ThemeId;
  statusBar?: boolean;
  children: ReactNode;
}) {
  const held = drawnAs(themeOf(theme), usePlainGlass(), useRoundness(), useCoverRoundness());
  return (
    <Scoped.Provider value={held}>
      {statusBar ? <StatusBar style={held.base === 'dark' ? 'light' : 'dark'} /> : null}
      {children}
    </Scoped.Provider>
  );
}

/** Everything inside it drawn in the theme around it, with square covers: see `withSquareCovers`. */
export function SquareCovers({ children }: { children: ReactNode }) {
  return <Scoped.Provider value={withSquareCovers(useTheme())}>{children}</Scoped.Provider>;
}

/**
 * A key for a text field that has a hint in it, to be made again with.
 *
 * Android lays a field's hint out once. Given a new hint, or new colours,
 * while it is on screen, it keeps the old layout: the words sit on two lines
 * as if they were still the old ones, until the field is touched. Changing
 * the language did it, and so did changing the theme, since both reach every
 * field that is mounted — the library's search box on its hidden tab among
 * them. A field made afresh measures its own hint, so a field is keyed by
 * everything that would have gone stale: the words and the colours it wears.
 *
 * By the colours and not by the theme's name, because one theme can change
 * its colours as it runs. By the colours the field itself wears, and not the
 * page's: a theme whose page follows the record that is playing would make
 * the field again at every change of track, under the finger typing in it.
 */
export function hintKey(c: Palette, hint: string): string {
  return `${hint}|${c.text}|${c.textFaint}|${c.surface}`;
}

/*
  Hints are written in `textFaint`, the faintest colour meant to be read and
  so held to 4.5:1 by the tests, and not in `textDisabled`, which is for what
  cannot be pressed and came to some two and a half to one on a light page.
  A hint is the only word of instruction an empty box has.
*/

/**
 * A file's styles, made from the colours of whatever theme is in use.
 *
 * A style sheet used to be built once, as the file loaded, with its colours
 * written in. It cannot be now — the colours are not known until something is
 * drawn — so the file says how to build it instead and each component asks
 * for the result:
 *
 *     const useStyles = makeStyles((c) => StyleSheet.create({
 *       screen: { flex: 1, backgroundColor: c.bg },
 *     }));
 *
 *     function Screen() {
 *       const styles = useStyles();
 *
 * Built once for each palette and kept, so asking costs a lookup, every
 * component drawing in one theme is handed the very same sheet, and a style
 * from it is as steady a thing to pass to a memoised row as it ever was.
 */
export function makeStyles<T>(build: (c: Colours) => T): () => T {
  const built = new WeakMap<Colours, T>();
  return function useStyles(): T {
    const colours = useColours();
    let styles = built.get(colours);
    if (!styles) {
      styles = build(colours);
      built.set(colours, styles);
    }
    return styles;
  };
}

/**
 * What a `Pressable` is given so that a finger on it shows:
 *
 *     const pressed = usePressed();
 *     ...
 *     <Pressable android_ripple={pressed} onPress={...}>
 *
 * The theme's `pressed` wash, spread from under the finger by Android itself.
 * Asked for over what the button holds and not under it, which is what lets
 * the app's own `Pressable` keep it to the button's shape, corners and all;
 * the wash is thin enough that what is written under it is not dimmed.
 *
 * The same object for as long as the colours are the same, like a style
 * sheet, so that handing it to a memoised row is no reason to draw it again.
 */
export const usePressed = makeStyles((c) => ({ color: c.pressed, foreground: true }));

/**
 * What a switch is coloured with: the app's `Switch` takes it itself, and
 * only a switch of React Native's own is handed it, `{...switchColours(c, on)}`.
 *
 * In one place because a switch takes its colours as two props of two shapes,
 * and a dozen switches each choosing four tokens is a dozen chances to choose
 * differently.
 */
export function switchColours(c: Palette, on: boolean) {
  return {
    trackColor: { false: c.switchTrack, true: c.accentMuted },
    thumbColor: on ? c.accent : c.switchThumb,
  };
}
