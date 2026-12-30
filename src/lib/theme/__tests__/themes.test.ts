import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LANGUAGES } from '../../i18n/languages.ts';
import {
  isOffered,
  needsOf,
  NOTHING_AROUND,
  resolveTheme,
  SYSTEM_DARK,
  SYSTEM_LIGHT,
  systemThemes,
  systemThemesFrom,
  THEME_GROUPS,
  themeChoiceFrom,
  themeOf,
  THEMES,
} from '../registry.ts';
import { outlined, outlinedClip, outlinedControl, outlineWidth, OUTLINE_WIDTH } from '../edges.ts';
import { softened } from '../softShadow.ts';
import { barWashOf, castable, drawable, effectsOf, flattened, glassTintOf, groundsOf, laid, page, scene, withEffects } from '../effects.ts';
import { auroraColours } from '../themes/aurora.ts';
import { auroraLightColours } from '../themes/auroraLight.ts';
import { coverGlassColours, coverSkyOf, huesFor, patternOf } from '../coverGlass.ts';
import type { CoverHue, Palette, Theme } from '../tokens.ts';

/** How bright a colour is to the eye, from nought to one, as WCAG reckons it. */
function luminance(hex: string): number {
  const channel = (at: number) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high! + 0.05) / (low! + 0.05);
}

/** What text is written on. */
const GROUNDS = ['bg', 'bar', 'surface'] as const satisfies readonly (keyof Palette)[];

/** Everything meant to be read at an ordinary size. */
const READ = [
  'text',
  'textSecondary',
  'textMuted',
  'textFaint',
  'accent',
  'danger',
  'success',
  'warning',
] as const satisfies readonly (keyof Palette)[];

/**
 * The levels the original dark theme has always drawn fainter than the
 * guideline, kept as they were; see `themes/dark.ts`. They are still held to
 * the figure for large text, so that they cannot drift further.
 */
const QUIET_IN_DARK: readonly (keyof Palette)[] = ['textMuted', 'textFaint'];

/**
 * How far apart a theme's text and its grounds have to be: WCAG's AA for a
 * theme that is a look, and its AAA for the one that is there for being read.
 */
function wanted(theme: Theme, token: keyof Palette): number {
  if (theme.id === 'contrast') return 7;
  /*
    By palette and not by name: the themes that are `dark` until they have
    been worked out are `dark`'s very colours, and are allowed what it is.
    Nothing drawn anew is.
  */
  if (theme.colours === themeOf('dark').colours && QUIET_IN_DARK.includes(token)) return 3;
  return 4.5;
}

/**
 * Every theme as the flat colours it comes to: itself, for most, and for one
 * of glass once over each colour its page can be. What is measured below is
 * measured on these, since ink on a card of glass is ink on the card and the
 * page together.
 */
function asDrawn(): { name: string; theme: Theme; colours: Palette }[] {
  return THEMES.flatMap((theme: Theme) =>
    flattened(theme.colours).map((colours) => ({
      name: colours === theme.colours ? theme.id : `${theme.id} over ${colours.bg}`,
      theme,
      colours,
    }))
  );
}


/** Families of colour as a cover's are read (`CoverHues.kt`): each [hue, chroma], shares even. */
function family(...hues: [number, number][]): CoverHue[] {
  return hues.map(([hue, chroma]) => ({ hue, chroma, weight: 1 / hues.length }));
}

/** Covers for Cover glass to be read over: grey, faint, wild, one colour round the wheel, and two together. */
const COVER_HUES: CoverHue[][] = [
  [],
  family([30, 0.01]),
  family([100, 0.4]),
  family([25, 0.04], [200, 0.02]),
  ...Array.from({ length: 12 }, (_, at) => family([at * 30, 0.15], [(at * 30 + 60) % 360, 0.09], [(at * 30 + 180) % 360, 0.05])),
];


/** The gradients a background laid of several is made of, as it is written: one after another, separated by commas. */
const layersOf = (gradients: string | null | undefined): string[] => gradients?.split(/,\s*(?=linear|radial)/) ?? [];

describe('the themes', () => {
  it('have an id each, and none of them is the word for following the phone', () => {
    const ids = THEMES.map((theme) => theme.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(!(ids as string[]).includes('system'));
  });

  it('are written as six- or eight-digit colours, so that they can be measured', () => {
    for (const theme of THEMES) {
      for (const [token, value] of Object.entries(theme.colours)) {
        assert.match(value, /^#[0-9a-f]{6}([0-9a-f]{2})?$/, `${theme.id}.${token}`);
      }
    }
  });

  it('can be read: 4.5:1 for everything meant to be', () => {
    for (const { name, theme, colours } of asDrawn()) {
      for (const ground of GROUNDS) {
        for (const token of READ) {
          const least = wanted(theme, token);
          const got = contrast(colours[token], colours[ground]);
          assert.ok(got >= least, `${name}: ${token} on ${ground} is ${got.toFixed(2)}:1, wanted ${least}:1`);
        }
      }
    }
  });

  it('can be read on a chip as well, for the words that go on one', () => {
    for (const { name, theme, colours } of asDrawn()) {
      for (const token of ['text', 'textSecondary', 'accent'] as const) {
        const got = contrast(colours[token], colours.surfaceRaised);
        assert.ok(got >= wanted(theme, token), `${name}: ${token} on surfaceRaised is ${got.toFixed(2)}:1`);
      }
    }
  });

  it('has nothing faint in the one for being read: 7:1 on a chip too, and its fills written on at 7:1', () => {
    const { colours } = themeOf('contrast');
    for (const token of READ) {
      const got = contrast(colours[token], colours.surfaceRaised);
      assert.ok(got >= 7, `${token} on surfaceRaised is ${got.toFixed(2)}:1`);
    }
    assert.ok(contrast(colours.onPrimary, colours.primary) >= 7);
    assert.ok(contrast(colours.onAccent, colours.accent) >= 7);
    assert.ok(contrast(colours.text, colours.accentSoft) >= 7);
    assert.ok(contrast(colours.danger, colours.dangerSoft) >= 7);
    assert.ok(contrast(colours.success, colours.successSoft) >= 7);
    // What is "not for reading" elsewhere can still be read here.
    for (const ground of [...GROUNDS, 'surfaceRaised'] as const) {
      assert.ok(contrast(colours.textDisabled, colours[ground]) >= 4.5, `textDisabled on ${ground}`);
    }
  });

  it('draws lines that can be seen in the one for being read: 3:1 against every surface', () => {
    const { colours } = themeOf('contrast');
    for (const ground of [...GROUNDS, 'surfaceRaised'] as const) {
      for (const line of ['border', 'borderStrong'] as const) {
        const got = contrast(colours[line], colours[ground]);
        assert.ok(got >= 3, `${line} on ${ground} is ${got.toFixed(2)}:1`);
      }
    }
  });

  it('tells good from bad from doubtful by lightness as well as hue, in the one for being read', () => {
    const { colours } = themeOf('contrast');
    const light = [colours.success, colours.warning, colours.danger].map((c) => contrast(c, '#000000'));
    assert.ok(light[0]! - light[1]! >= 2 && light[1]! - light[2]! >= 2, light.join(' > '));
  });

  it('is true black on every surface in the one for being read, and still written on at 7:1', () => {
    const { colours } = themeOf('contrast');
    for (const ground of GROUNDS) assert.equal(colours[ground], '#000000', ground);
    for (const token of READ) {
      const got = contrast(colours[token], colours.surface);
      assert.ok(got >= 7, `${token} on surface is ${got.toFixed(2)}:1`);
    }
    // The held-back accent is a fill that words go on as well: a chip that is on.
    assert.ok(contrast(colours.text, colours.accentMuted) >= 7, 'text on accentMuted');
  });

  it('is black where a pixel should be off, in the one for that', () => {
    const { colours } = themeOf('black');
    assert.equal(colours.bg, '#000000');
    assert.equal(colours.bar, '#000000');
  });

  it('can be read on its own fills', () => {
    for (const { name, colours } of asDrawn()) {
      assert.ok(contrast(colours.onPrimary, colours.primary) >= 4.5, `${name}: onPrimary`);
      assert.ok(contrast(colours.onAccent, colours.accent) >= 4.5, `${name}: onAccent`);
      assert.ok(contrast(colours.text, colours.accentSoft) >= 4.5, `${name}: text on accentSoft`);
      assert.ok(contrast(colours.danger, colours.dangerSoft) >= 4.5, `${name}: danger on dangerSoft`);
      assert.ok(contrast(colours.success, colours.successSoft) >= 4.5, `${name}: success on successSoft`);
      assert.ok(contrast(colours.onSelected, colours.selected) >= 4.5, `${name}: onSelected`);
    }
  });

  it('keep the order screens lean on: each level of text quieter than the last', () => {
    for (const { name, colours } of asDrawn()) {
      const levels = [
        colours.text,
        colours.textSecondary,
        colours.textMuted,
        colours.textFaint,
        colours.textDisabled,
      ].map((level) => contrast(level, colours.bg));
      assert.deepEqual([...levels].sort((a, b) => b - a), levels, name);
    }
  });

  it('are each in a group the picker shows, on the base their page is', () => {
    for (const theme of THEMES) {
      assert.ok((THEME_GROUPS as readonly string[]).includes(theme.group), theme.id);
      const lightPage = luminance(theme.colours.bg) > 0.5;
      assert.equal(theme.base, lightPage ? 'light' : 'dark', theme.id);
      // A shelf that says light or dark holds only themes that are, flat or glass as it says.
      if (theme.group !== 'special') {
        assert.equal(theme.group.endsWith('Light') ? 'light' : 'dark', theme.base, theme.id);
        // Glass is a veil; a flat theme may have effects (its depth, `withDepth`), and never one.
        assert.equal(theme.group.startsWith('glass'), (effectsOf(theme.colours)?.veil ?? 0) > 0, theme.id);
      }
    }
  });

  it('have a name in every language', () => {
    for (const theme of THEMES) {
      for (const language of LANGUAGES) {
        assert.ok(language.strings.themes[theme.nameKey], `${theme.id} in ${language.id}`);
      }
    }
  });
});

/** A colour laid over another at the strength its last two digits say, as one flat colour. */
function over(wash: string, ground: string): string {
  const alpha = wash.length === 9 ? parseInt(wash.slice(7, 9), 16) / 255 : 1;
  const channel = (at: number) =>
    Math.round(parseInt(wash.slice(at, at + 2), 16) * alpha + parseInt(ground.slice(at, at + 2), 16) * (1 - alpha))
      .toString(16)
      .padStart(2, '0');
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

/** Every theme as it is drawn, the worked-out ones both before and after they are worked out. */
function drawn(): { name: string; theme: Theme }[] {
  const around = { cover: ['#2a0a0a', '#a02828', '#e06060'], system: SOME_PALETTE, custom: null };
  return [
    ...THEMES.map((theme) => ({ name: theme.id, theme: theme as Theme })),
    { name: 'cover, playing', theme: resolveTheme('cover', 'dark', around) },
    { name: 'aurora, playing', theme: resolveTheme('aurora', 'dark', around) },
    { name: 'material, by night', theme: resolveTheme('material', 'dark', around) },
    { name: 'material, by day', theme: resolveTheme('material', 'light', around) },
  ];
}

describe('the player that wears the cover of what is playing', () => {
  /*
    Covers chosen to be the worst a page could be washed over: white and black,
    a mid grey, and the six colours a screen can show at their strongest. A
    real cover is out of focus as well, which only ever evens it towards these.
  */
  const COVERS = ['#ffffff', '#000000', '#7f7f7f', '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#00ffff', '#ff00ff'];

  it('can be read over a cover of any colour: every level of its writing at 4.5:1, the accent too', () => {
    for (const theme of THEMES) {
      const wash = effectsOf(theme.colours)?.coverWash;
      if (!wash) continue;
      const page = theme.colours.bg.slice(0, 7);
      for (const cover of COVERS) {
        // The page laid over the cover at the strength the theme washes it with.
        const under = over(`${page}${Math.round(wash * 255).toString(16).padStart(2, '0')}`, cover);
        for (const token of ['text', 'textSecondary', 'textMuted', 'textFaint', 'accent'] as const) {
          const got = contrast(theme.colours[token], under);
          assert.ok(got >= 4.5, `${theme.id}: ${token} over ${cover} is ${got.toFixed(2)}:1`);
        }
      }
    }
  });
});

describe('the edge round a surface', () => {
  it('is a token of every theme, as what is chosen and what is written on that are', () => {
    for (const { name, theme } of drawn()) {
      for (const token of ['outline', 'selected', 'onSelected'] as const) {
        assert.match(theme.colours[token] ?? '', /^#[0-9a-f]{6}([0-9a-f]{2})?$/, `${name}.${token}`);
      }
    }
  });

  it('is not there at all in a theme that is a look: no line, no width, and a style left as it was', () => {
    for (const { name, theme } of drawn()) {
      if (theme.id === 'contrast' || effectsOf(theme.colours)) continue;
      assert.match(theme.colours.outline, /^#[0-9a-f]{6}00$/, name);
      assert.equal(outlineWidth(theme.colours), 0, name);
      // Not a border of no width: no border. Nothing for a layout to round differently.
      assert.deepEqual(outlined(theme.colours), {}, name);
      assert.deepEqual(outlined(theme.colours, theme.colours.accent), {}, name);
      assert.deepEqual({ padding: 4, ...outlined(theme.colours) }, { padding: 4 }, name);
      // A view that cuts its contents to its shape is told of a border of no
      // width rather than of none, on every side too: told nothing, Android
      // keeps cutting to the shape it had under the last theme that drew one,
      // and a side given in glass and then not is kept as not a number.
      assert.deepEqual(
        outlinedClip(theme.colours),
        { borderWidth: 0, borderTopWidth: 0, borderRightWidth: 0, borderBottomWidth: 0, borderLeftWidth: 0, borderColor: 'transparent' },
        name
      );
    }
  });

  it('leaves what is chosen looking as it did in a theme that is a look: a chip, with the words on it', () => {
    for (const { name, theme } of drawn()) {
      if (theme.id === 'contrast' || effectsOf(theme.colours)) continue;
      assert.equal(theme.colours.selected, theme.colours.surfaceRaised, name);
      assert.equal(theme.colours.onSelected, theme.colours.text, name);
    }
  });

  it('is a line that can be seen in the one for being read: 3:1 against the page and every surface', () => {
    const { colours } = themeOf('contrast');
    assert.equal(outlineWidth(colours), OUTLINE_WIDTH);
    assert.ok(OUTLINE_WIDTH >= 1);
    const sides = { borderTopWidth: OUTLINE_WIDTH, borderRightWidth: OUTLINE_WIDTH, borderBottomWidth: OUTLINE_WIDTH, borderLeftWidth: OUTLINE_WIDTH };
    assert.deepEqual(outlined(colours), { borderWidth: OUTLINE_WIDTH, borderColor: colours.outline, ...sides });
    assert.deepEqual(outlined(colours, colours.accent), { borderWidth: OUTLINE_WIDTH, borderColor: colours.accent, ...sides });
    assert.deepEqual(outlinedClip(colours), outlined(colours));
    /*
      Each side said in every theme, so that turned from a theme that says
      them to one that would not, nothing is left with a side that is no
      number, which React Native 0.86 does not draw at all (29 Nov, Kayra).
    */
    for (const theme of THEMES) {
      const edge = outlinedClip(theme.colours);
      for (const side of ['borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'] as const) {
        assert.equal(typeof edge[side], 'number', `${theme.id}: ${side}`);
      }
    }
    for (const ground of [...GROUNDS, 'surfaceRaised', 'scrim'] as const) {
      // The scrim is nearly black over whatever is behind; over the page is the case that matters.
      const under = ground === 'scrim' ? over(colours.scrim, colours.bg) : colours[ground];
      const got = contrast(colours.outline, under);
      assert.ok(got >= 3, `outline on ${ground} is ${got.toFixed(2)}:1`);
    }
  });

  it('tells the chosen from the rest by 3:1 in the one for being read, and can be read on both', () => {
    const { colours } = themeOf('contrast');
    // A segment that is on, against one that is not and against what both sit on.
    for (const rest of ['bg', 'bar', 'surface', 'surfaceRaised'] as const) {
      const got = contrast(colours.selected, colours[rest]);
      assert.ok(got >= 3, `selected against ${rest} is ${got.toFixed(2)}:1`);
    }
    assert.ok(contrast(colours.onSelected, colours.selected) >= 7, 'onSelected on selected');
    // A chip filled with the button's colour when chosen, as the settings draw theirs.
    assert.ok(contrast(colours.primary, colours.surfaceRaised) >= 3, 'primary against a chip');
    // A chip that is on in the held-back accent is ringed in the accent: the ring against the chip and the card.
    for (const under of ['accentMuted', 'surface', 'surfaceRaised'] as const) {
      assert.ok(contrast(colours.accent, colours[under]) >= 3, `accent ring on ${under}`);
    }
  });

  it('shows a finger on something in the one for being read: 3:1 against what it is laid over', () => {
    const { colours } = themeOf('contrast');
    for (const ground of GROUNDS) {
      const got = contrast(over(colours.pressed, colours[ground]), colours[ground]);
      assert.ok(got >= 3, `pressed over ${ground} is ${got.toFixed(2)}:1`);
    }
  });

  it('shows how far a bar has got in the one for being read: the fill 3:1 against its track, the track against the page', () => {
    const { colours } = themeOf('contrast');
    assert.ok(contrast(colours.text, colours.borderStrong) >= 3, 'the fill on the track');
    assert.ok(contrast(colours.accent, colours.borderStrong) >= 3, 'a slider, filled in the accent');
    for (const ground of GROUNDS) assert.ok(contrast(colours.borderStrong, colours[ground]) >= 3, ground);
  });

  it('shows a switch against the page in the one for being read, and its thumb against its track', () => {
    const { colours } = themeOf('contrast');
    assert.ok(contrast(colours.switchTrack, colours.surface) >= 3, 'the track, off');
    assert.ok(contrast(colours.switchThumb, colours.switchTrack) >= 3, 'the thumb, off');
    assert.ok(contrast(colours.accent, colours.accentMuted) >= 3, 'the thumb, on');
  });
});

describe('which theme is drawn', () => {
  it('is the one chosen, whatever the phone says', () => {
    assert.equal(resolveTheme('light', 'dark').id, 'light');
    assert.equal(resolveTheme('dark', 'light').id, 'dark');
  });

  it('follows the phone when told to, and is dark when the phone does not say', () => {
    assert.equal(resolveTheme('system', 'light').id, SYSTEM_LIGHT);
    assert.equal(resolveTheme('system', 'dark').id, SYSTEM_DARK);
    assert.equal(resolveTheme('system', null).id, SYSTEM_DARK);
    assert.equal(resolveTheme('system', undefined).id, SYSTEM_DARK);
  });

  it('follows the phone for a setting that is absent or names no theme', () => {
    assert.equal(themeChoiceFrom(null), 'glass');
    assert.equal(themeChoiceFrom('system'), 'system');
    assert.equal(themeChoiceFrom('solarised'), 'glass');
    assert.equal(themeChoiceFrom('sepia'), 'sepia');
    assert.equal(themeChoiceFrom('light'), 'light');
  });

  it('answers the base the status bar needs', () => {
    assert.equal(themeOf('light').base, 'light');
    assert.equal(themeOf('dark').base, 'dark');
  });
});

/** A phone's palette of plain greys and blues, enough to tell which way up a theme came out. */
const ramp = (tint: string) => [
  '#ffffff', '#fefbff', '#f1f0f7', `#e2e2e${tint}`, '#c6c6d0', '#aaabb4', '#90909a',
  '#76777f', '#5d5e67', '#45464f', '#2f3038', '#1a1b23', '#000000',
];
const SOME_PALETTE = { accent1: ramp('9'), accent2: ramp('9'), neutral1: ramp('9'), neutral2: ramp('9') };

describe('the pair following the phone goes between', () => {
  it('is the plain light and the plain dark until somebody says otherwise, or says something that is no theme', () => {
    assert.deepEqual(systemThemesFrom(null, null), { light: SYSTEM_LIGHT, dark: SYSTEM_DARK });
    assert.deepEqual(systemThemesFrom('solarised', 'system'), { light: SYSTEM_LIGHT, dark: SYSTEM_DARK });
    assert.deepEqual(systemThemesFrom('sepia', 'plum'), { light: 'sepia', dark: 'plum' });
  });

  it('is what following the phone draws, each side in its own mode, and no business of a theme chosen by name', () => {
    const pair = { light: 'sepia', dark: 'plum' } as const;
    assert.equal(resolveTheme('system', 'light', NOTHING_AROUND, pair).id, 'sepia');
    assert.equal(resolveTheme('system', 'dark', NOTHING_AROUND, pair).id, 'plum');
    assert.equal(resolveTheme('system', null, NOTHING_AROUND, pair).id, 'plum');
    assert.equal(resolveTheme('forest', 'light', NOTHING_AROUND, pair).id, 'forest');
  });

  it('may have any theme on either side, a worked-out one among them, which is then worked out', () => {
    const around = { cover: ['#2a0a0a', '#a02828', '#e06060'], system: null, custom: null };
    const made = resolveTheme('system', 'dark', around, { light: 'light', dark: 'cover' });
    assert.equal(made.id, 'cover');
    assert.notEqual(made.colours.accent, themeOf('dark').colours.accent);
  });

  it('has fetched for it whatever either side needs, whichever the phone is on', () => {
    const before = systemThemes.get();
    systemThemes.set({ light: 'material', dark: 'cover' });
    assert.deepEqual([...needsOf('system')].sort(), ['cover', 'system']);
    assert.equal(resolveTheme('system', 'dark').id, 'cover');
    systemThemes.set(before);
    assert.deepEqual(needsOf('system'), []);
  });
});

describe('a theme that is worked out', () => {
  it('is what it falls back to when nothing is known', () => {
    assert.equal(resolveTheme('cover', 'dark').colours, themeOf('dark').colours);
    assert.equal(resolveTheme('material', 'dark').colours, themeOf('dark').colours);
    assert.equal(resolveTheme('material', 'light').colours, themeOf('light').colours);
    assert.equal(resolveTheme('material', 'light').base, 'light');
  });

  it('takes its accent from the cover, and a little of its colour into its neutrals, the writing left as it was', () => {
    // Only the accent moving left most of the theme plain (8 Dec, Kayra): the neutrals take a little of the cover too.
    const made = resolveTheme('cover', 'dark', { cover: ['#2a0a0a', '#a02828', '#e06060'], system: null, custom: null });
    const plain = themeOf('dark').colours;
    assert.notEqual(made.colours.accent, plain.accent);
    for (const token of ['bg', 'bar', 'surface', 'surfaceRaised', 'border', 'selected'] as const) {
      assert.notEqual(made.colours[token], plain[token], token);
      // Its own lightness kept, so that nothing on it reads any less.
      assert.ok(Math.abs(luminance(made.colours[token].slice(0, 7)) - luminance(plain[token].slice(0, 7))) < 0.012, token);
    }
    for (const token of ['text', 'textSecondary', 'textMuted', 'textFaint', 'textDisabled', 'primary', 'danger'] as const) {
      assert.equal(made.colours[token], plain[token], token);
    }
    assert.equal(made.id, 'cover');
    assert.equal(made.base, 'dark');
  });

  it('can be read whatever colour the cover is, by night and by day', () => {
    const covers = ['#c0392b', '#e67e22', '#f1c40f', '#27ae60', '#16a085', '#2980b9', '#8e44ad', '#d81b60', '#5d4037', '#1a237e', '#ffeb3b', '#00e5ff'];
    for (const [id, scheme] of [['cover', 'dark'], ['coverLight', 'light']] as const) {
      for (const colour of covers) {
        const made = resolveTheme(id, scheme, { cover: [colour, colour, colour], system: null, custom: null }).colours;
        const plain = themeOf(scheme).colours;
        // Every level of writing as readable on each surface as on the plain theme's, the cover's colour notwithstanding.
        for (const ground of ['bg', 'bar', 'surface', 'surfaceRaised'] as const) {
          for (const token of ['text', 'textSecondary', 'textMuted', 'textFaint'] as const) {
            const got = contrast(made[token], made[ground]);
            const was = contrast(plain[token], plain[ground]);
            assert.ok(got >= was * 0.985, `${id} under ${colour}: ${token} on ${ground} is ${got.toFixed(2)}:1, was ${was.toFixed(2)}:1`);
          }
        }
        assert.ok(contrast(made.onSelected, made.selected) >= 4.5, `${id} under ${colour}: onSelected`);
      }
    }
  });

  it('follows the phone both ways up when made from the phone’s palette', () => {
    const around = { cover: null, system: SOME_PALETTE, custom: null };
    const day = resolveTheme('material', 'light', around);
    const night = resolveTheme('material', 'dark', around);
    assert.equal(day.base, 'light');
    assert.equal(night.base, 'dark');
    assert.ok(luminance(day.colours.bg) > 0.5);
    assert.ok(luminance(night.colours.bg) < 0.1);
  });

  it('is the very same object for the same surroundings, so that nothing is redrawn for nothing', () => {
    const around = { cover: ['#2a0a0a', '#a02828', '#e06060'], system: SOME_PALETTE, custom: null };
    assert.equal(resolveTheme('cover', 'dark', around), resolveTheme('cover', 'dark', { ...around }));
    assert.equal(resolveTheme('material', 'dark', around), resolveTheme('material', 'dark', { ...around }));
    // A change in what a theme never looks at is no change to it.
    assert.equal(
      resolveTheme('material', 'dark', around),
      resolveTheme('material', 'dark', { ...around, cover: ['#000000'] })
    );
    assert.notEqual(
      resolveTheme('cover', 'dark', around),
      resolveTheme('cover', 'dark', { ...around, cover: ['#0a0a2a', '#2828a0', '#6060e0'] })
    );
  });

  it('says what it needs fetched, and a written-down theme needs nothing', () => {
    assert.deepEqual(needsOf('cover'), ['cover']);
    assert.deepEqual(needsOf('material'), ['system']);
    assert.deepEqual(needsOf('system'), []);
    assert.deepEqual(needsOf('sepia'), []);
  });

  it('is offered only where it can be had', () => {
    assert.equal(isOffered(themeOf('material'), NOTHING_AROUND), false);
    assert.equal(isOffered(themeOf('material'), { ...NOTHING_AROUND, system: SOME_PALETTE }), true);
    assert.equal(isOffered(themeOf('cover'), NOTHING_AROUND), true);
    assert.equal(isOffered(themeOf('forest'), NOTHING_AROUND), true);
  });
});

describe('a theme of glass', () => {
  const glassy = THEMES.filter((theme: Theme) => effectsOf(theme.colours));

  it('is more than one, and none of the plain themes is one by accident', () => {
    assert.ok(glassy.length >= 3);
    // Light and Dark have a depth of their own since 8 Dec (`withDepth`), which is effects without a veil, not glass.
    for (const id of ['contrast', 'custom'] as const) assert.equal(effectsOf(themeOf(id).colours), null, id);
    for (const id of ['light', 'dark'] as const) assert.equal(effectsOf(themeOf(id).colours)?.veil, 0, id);
  });

  it('writes every gradient in a way that will be drawn, since one that cannot is dropped without a word', () => {
    for (const theme of glassy) {
      const effects = effectsOf(theme.colours)!;
      assert.ok(effects.backdrop.length > 0, theme.id);
      for (const layer of effects.backdrop) assert.ok(drawable(layer), `${theme.id}: ${layer}`);
      // A sheen may be several gradients laid one over another (Obsidian's glints): each of them drawable.
      for (const layer of layersOf(effects.sheen)) assert.ok(drawable(layer), `${theme.id}: ${layer}`);
      if (effects.magnify) {
        for (const layer of layersOf(effects.magnify.sheen)) assert.ok(drawable(layer), `${theme.id}: ${layer}`);
        for (const layer of layersOf(effects.magnify.rim)) assert.ok(drawable(layer), `${theme.id}: ${layer}`);
        assert.ok(castable(effects.magnify.shadow), `${theme.id}: ${effects.magnify.shadow}`);
        for (const part of effects.magnify.shadow.split(',')) assert.match(part.trim(), /^inset /, theme.id);
      }
      if (effects.shadow) assert.ok(castable(effects.shadow), `${theme.id}: ${effects.shadow}`);
      // Never cast outwards: whatever cuts round a surface would cut the shadow off square.
      for (const part of effects.shadow?.split(',') ?? []) assert.match(part.trim(), /^inset /, theme.id);
      // And the same of a control's finish, where a theme gives one.
      const control = effects.control;
      for (const layer of layersOf(control?.sheen)) assert.ok(drawable(layer), `${theme.id}: ${layer}`);
      if (control?.shadow) assert.ok(castable(control.shadow), `${theme.id}: ${control.shadow}`);
      for (const part of control?.shadow?.split(',') ?? []) assert.match(part.trim(), /^inset /, theme.id);
    }
    assert.ok(!drawable('conic-gradient(#000000, #ffffff)'));
    assert.ok(!drawable('linear-gradient(180deg, red, #ffffff)'));
    assert.ok(!drawable('linear-gradient(180deg, rgba(0,0,0,1) 0%, #ffffff 100%)'));
    assert.ok(!drawable('linear-gradient(180deg, #fff 0%, #ffffff 100%)'));
    // A distance without its unit, a direction it does not know, a circle put nowhere.
    assert.ok(!drawable('linear-gradient(180deg, #ffffff 0, #000000 56)'));
    assert.ok(!drawable('linear-gradient(sideways, #ffffff 0%, #000000 100%)'));
    assert.ok(!drawable('radial-gradient(circle at, #ffffff 0%, #000000 100%)'));
    // One length without its unit, and every shadow in the list is lost.
    assert.ok(!castable('0 6 18 0 #00000033'));
    assert.ok(!castable('0 6px 18px 0 #00000033, inset 0 1 0 0 #ffffff'));
    assert.ok(castable('0 6px 18px 0 #00000033, inset 0 1px 0 0 #ffffffe6'));
  });

  it('begins its page at the colour the bar over a pushed screen is', () => {
    for (const theme of glassy) {
      const { backdrop } = effectsOf(theme.colours)!;
      // The last layer is the one at the back, and the one that covers the page.
      const back = backdrop[backdrop.length - 1]!;
      const picture = effectsOf(theme.colours)!.picture;
      // Shown as it is, with nothing over it: there is no wash to begin at `bg`, and the page is not measured over it.
      if (picture?.readOver === false) continue;
      assert.match(back, /^linear-gradient\(180deg, /, theme.id);
      if (picture) {
        // Over a picture the back layer is a wash, and the top of the picture through it is the page's colour.
        const wash = /^linear-gradient\(180deg, (#[0-9a-f]{8}) 0%/.exec(back)?.[1];
        assert.ok(wash, `${theme.id}: ${back}`);
        assert.ok(contrast(laid(wash, picture.top), theme.colours.bg) < 1.03, `${theme.id}: ${laid(wash, picture.top)}`);
      } else {
        assert.ok(back.startsWith(`linear-gradient(180deg, ${theme.colours.bg} 0%`), `${theme.id}: ${back}`);
      }
    }
  });

  it('keeps a solid colour for its page, for what has to hide what is under it', () => {
    for (const theme of glassy) assert.match(theme.colours.bg, /^#[0-9a-f]{6}$/, theme.id);
  });

  it('draws its page as the backdrop over that colour, and a tab as nothing over the page the tabs share', () => {
    for (const theme of glassy) {
      const made = page(theme.colours);
      assert.equal(made.backgroundColor, theme.colours.bg);
      assert.equal(made.experimental_backgroundImage, effectsOf(theme.colours)!.backdrop.join(', '));
      assert.equal(page(theme.colours), made, 'the same style each time it is asked for');
      assert.deepEqual(scene(theme.colours), { backgroundColor: 'transparent' });
    }
  });

  it('draws a page of one colour everywhere else, tab or not, and nothing more', () => {
    for (const theme of THEMES) {
      if (effectsOf(theme.colours)) continue;
      assert.deepEqual(page(theme.colours), { backgroundColor: theme.colours.bg }, theme.id);
      assert.equal(scene(theme.colours), page(theme.colours), theme.id);
    }
  });

  it('has a grain, where it has one, of some and not all of its picture', () => {
    for (const theme of glassy) {
      const grain = effectsOf(theme.colours)!.grain;
      if (grain != null) assert.ok(grain > 0 && grain <= 1, theme.id);
    }
    assert.ok(effectsOf(themeOf('frost').colours)!.grain, 'Frosted glass is grained');
  });

  it('bends what is under its glass, where it does, without turning it inside out', () => {
    for (const theme of glassy) {
      const magnify = effectsOf(theme.colours)!.magnify;
      if (!magnify) continue;
      const { lens } = magnify;
      // At the ends of a pane the rim's magnifying and the sideways one are both sideways: together under the whole way.
      assert.ok(1 - lens.zoom - lens.strength - lens.across > 0.05, theme.id);
      for (const share of [lens.strength, lens.across, lens.fish, lens.zoom]) assert.ok(share >= 0 && share < 1, theme.id);
      assert.ok(lens.blur >= 0, theme.id);
      assert.match(magnify.veil, /^#[0-9a-f]{8}$/, theme.id);
      assert.match(magnify.edge, /^#[0-9a-f]{6}([0-9a-f]{2})?$/, theme.id);
      assert.ok(magnify.halo.strength > 0 && magnify.halo.strength <= 1 && magnify.halo.radius > 0, theme.id);
    }
    assert.ok(effectsOf(themeOf('aero').colours)!.magnify, 'Aero has glass-magnify');
  });

  it('gives a control the finish of its own the theme has for one, and that of a surface where it has none', () => {
    for (const theme of glassy) {
      const { colours } = theme;
      const effects = effectsOf(colours)!;
      const edge = outlinedControl(colours);
      assert.equal(edge.borderWidth, OUTLINE_WIDTH, theme.id);
      assert.equal(edge.borderColor, colours.outline, theme.id);
      const finish = effects.control ?? effects;
      // As drawn: the blurred shadows as light from the edges over the sheen (`softened`).
      const drawn = softened(finish.sheen, finish.shadow);
      assert.equal(edge.experimental_backgroundImage, drawn.sheen ?? undefined, theme.id);
      assert.equal(edge.boxShadow, drawn.shadow ?? undefined, theme.id);
      assert.deepEqual(outlinedControl(colours, 'transparent'), { borderWidth: OUTLINE_WIDTH, borderColor: 'transparent' }, theme.id);
    }
    assert.ok(effectsOf(themeOf('aero').colours)!.control, 'Aero makes its buttons beads');
    // Play in a colour of its own: an opaque fill, and its sign seen on it at 3:1, as anything drawn and not read is.
    for (const theme of glassy) {
      const go = effectsOf(theme.colours)!.control?.go;
      if (!go) continue;
      assert.match(go.fill, /^#[0-9a-f]{6}$/, theme.id);
      assert.ok(contrast(go.ink, go.fill) >= 3, `${theme.id}: ${contrast(go.ink, go.fill).toFixed(2)}:1`);
      // And told from the page and a card it lies on.
      for (const flat of flattened(theme.colours)) {
        assert.ok(contrast(go.fill, flat.bg) >= 1.3 || contrast(go.fill, flat.surface) >= 1.3, `${theme.id} over ${flat.bg}`);
      }
    }
    for (const theme of THEMES) {
      if (!effectsOf(theme.colours)) assert.deepEqual(outlinedControl(theme.colours), outlined(theme.colours), theme.id);
    }
  });

  it('gives every surface its rim, and its sheen and what it casts with it', () => {
    for (const theme of glassy) {
      const { colours } = theme;
      const effects = effectsOf(colours)!;
      const edge = outlined(colours);
      assert.equal(edge.borderWidth, OUTLINE_WIDTH, theme.id);
      assert.equal(edge.borderColor, colours.outline, theme.id);
      const drawn = softened(effects.sheen, effects.shadow);
      assert.equal(edge.experimental_backgroundImage, drawn.sheen ?? undefined, theme.id);
      assert.equal(edge.boxShadow, drawn.shadow ?? undefined, theme.id);
      // Nothing it draws is blurred as it is drawn, and every gradient made for the light will be drawn.
      for (const part of drawn.shadow?.split(',') ?? []) assert.match(part.trim(), /^inset \S+ \S+ 0 /, theme.id);
      for (const layer of drawn.sheen?.split(/,\s*(?=linear|radial)/) ?? []) assert.ok(drawable(layer), `${theme.id}: ${layer}`);
      assert.deepEqual(outlinedClip(colours), edge, theme.id);
      // Something that is its own colour keeps it for its edge, and is still glass.
      assert.equal(outlined(colours, colours.primary).borderColor, colours.primary, theme.id);
      // Room kept for an edge, in no colour, is not a surface: it is given no light and casts nothing.
      assert.deepEqual(outlined(colours, 'transparent'), { borderWidth: OUTLINE_WIDTH, borderColor: 'transparent' }, theme.id);
    }
  });

  it('is measured over every colour its page passes through, and over itself alone when it has no page', () => {
    // Glass only: a flat theme's depth may be a page of one colour with nothing over it (Black).
    for (const theme of glassy.filter((one: Theme) => effectsOf(one.colours)!.veil > 0)) {
      const grounds = groundsOf(theme.colours);
      assert.ok(grounds.length >= 2, theme.id);
      // Under a wash over a picture the page is never `bg` itself, only near it.
      const picture = effectsOf(theme.colours)!.picture;
      if (!picture) assert.ok(grounds.includes(theme.colours.bg), theme.id);
      for (const ground of grounds) assert.match(ground, /^#[0-9a-f]{6}$/, theme.id);
    }
    // A theme with no page of its own: High contrast (Dark has its depth, a page from one colour to another).
    const plain = themeOf('contrast').colours;
    assert.deepEqual(groundsOf(plain), [plain.bg]);
    assert.deepEqual(flattened(plain), [plain]);
  });

  it('can be read over a sky made from any cover: grey, faintly or wildly coloured, or every colour there is', () => {
    for (const cover of COVER_HUES) {
      const made = auroraColours(cover);
      assert.ok(effectsOf(made), JSON.stringify(cover));
      assert.ok(luminance(made.bg) < 0.05, `${JSON.stringify(cover)}: the page is ${made.bg}`);
      for (const layer of effectsOf(made)!.backdrop) assert.ok(drawable(layer), layer);
      for (const colours of flattened(made)) {
        for (const ground of [...GROUNDS, 'surfaceRaised'] as const) {
          for (const token of ['text', 'textSecondary', 'accent'] as const) {
            const got = contrast(colours[token], colours[ground]);
            assert.ok(got >= 4.5, `${JSON.stringify(cover)}: ${token} on ${ground} over ${colours.bg} is ${got.toFixed(2)}:1`);
          }
        }
        for (const ground of GROUNDS) {
          for (const token of READ) {
            const got = contrast(colours[token], colours[ground]);
            assert.ok(got >= 4.5, `${JSON.stringify(cover)}: ${token} on ${ground} over ${colours.bg} is ${got.toFixed(2)}:1`);
          }
        }
        assert.ok(contrast(colours.onAccent, colours.accent) >= 4.5, JSON.stringify(cover));
        assert.ok(contrast(colours.onPrimary, colours.primary) >= 4.5, JSON.stringify(cover));
      }
    }
  });

  it('washes a bar that a list scrolls under enough to read it over anything at all, and no more than that', () => {
    const palettes = [
      // Glass only: a flat theme's bars are its own colour, washed with nothing.
      ...glassy.filter((theme: Theme) => effectsOf(theme.colours)!.veil > 0).map((theme: Theme) => theme.colours),
      auroraColours([]),
      auroraColours(family([100, 0.3])),
      auroraColours(family([210, 0.15], [270, 0.12])),
    ];
    for (const colours of palettes) {
      const wash = barWashOf(colours);
      assert.equal(barWashOf(colours), wash, 'the same colour each time it is asked for');
      // The page's own colour, or the theme's tint for its glass, with something of what is under it let through.
      assert.ok(wash.startsWith(glassTintOf(colours)), `${colours.bg}: ${wash}`);
      const alpha = parseInt(wash.slice(7, 9), 16) / 255;
      assert.ok(alpha >= 0.59 && alpha <= 0.9, `${colours.bg}: ${alpha.toFixed(2)}`);
      for (const under of ['#000000', '#ffffff', '#808080', colours.accent.slice(0, 7)]) {
        const ground = laid(wash, under);
        for (const token of ['text', 'textMuted', 'textFaint'] as const) {
          const got = contrast(colours[token], ground);
          assert.ok(got >= 4.5, `${colours.bg}: ${token} on the bar over ${under} is ${got.toFixed(2)}:1`);
        }
      }
    }
  });

  it('can be read by day as well, over a pale sky made from any cover', () => {
    for (const cover of COVER_HUES) {
      const made = auroraLightColours(cover);
      assert.ok(luminance(made.bg) > 0.7, `${JSON.stringify(cover)}: the page is ${made.bg}`);
      for (const layer of effectsOf(made)!.backdrop) assert.ok(drawable(layer), layer);
      for (const colours of flattened(made)) {
        for (const ground of [...GROUNDS, 'surfaceRaised'] as const) {
          for (const token of ['text', 'textSecondary', 'accent'] as const) {
            const got = contrast(colours[token], colours[ground]);
            assert.ok(got >= 4.5, `${JSON.stringify(cover)}: ${token} on ${ground} over ${colours.bg} is ${got.toFixed(2)}:1`);
          }
        }
        for (const ground of GROUNDS) {
          for (const token of READ) {
            const got = contrast(colours[token], colours[ground]);
            assert.ok(got >= 4.5, `${JSON.stringify(cover)}: ${token} on ${ground} over ${colours.bg} is ${got.toFixed(2)}:1`);
          }
        }
        assert.ok(contrast(colours.onAccent, colours.accent) >= 4.5, JSON.stringify(cover));
        assert.ok(contrast(colours.onPrimary, colours.primary) >= 4.5, JSON.stringify(cover));
      }
    }
  });

  it('draws beams and ribbons over the sky, the same for an album every time and another for another album, and reads over them', () => {
    const red = family([25, 0.15], [200, 0.06]);
    for (const day of [false, true]) {
      const pattern = patternOf(red, day);
      assert.deepEqual(patternOf(red, day), pattern, 'the same cover, the same shapes');
      assert.notDeepEqual(patternOf(family([140, 0.1]), day), pattern, 'another cover, other shapes');
      assert.ok(pattern.beams.length >= 2 && pattern.beams.length <= 3);
      assert.ok(pattern.ribbons.length >= 2 && pattern.ribbons.length <= 3);
      for (const ribbon of pattern.ribbons) {
        // Across the lower half of the screen, which the sky is.
        assert.ok(ribbon.at - Math.abs(ribbon.rise) - ribbon.swell > 0.4, JSON.stringify(ribbon));
        assert.ok(ribbon.at + ribbon.swell + ribbon.depth < 1, JSON.stringify(ribbon));
      }
      // Every colour of them is a ground the page is measured over.
      const made = (day ? auroraLightColours : auroraColours)(red);
      const grounds = groundsOf(made);
      const sky = groundsOf(withEffects({ ...made }, { ...effectsOf(made)!, pattern: undefined }));
      for (const ground of sky) assert.ok(grounds.includes(ground), 'the sky where nothing falls on it');
      const shapes = [...pattern.beams.map((beam) => beam.colour), ...pattern.ribbons.flatMap((ribbon) => [ribbon.from, ribbon.to])];
      for (const colour of shapes) assert.ok(sky.every((ground) => grounds.includes(laid(colour, ground))), colour);
    }
  });

  it('is the same theme whatever plays, the sky alone the cover\'s, and keeps the last record\'s sky with nothing playing', () => {
    const red = family([25, 0.15], [200, 0.06]);
    const blue = family([250, 0.12]);
    const around = (coverHues: CoverHue[] | null) => ({ cover: null, coverHues, system: null, custom: null });
    // The theme does not change with the record: a new song draws nothing again but the sky.
    const playing = resolveTheme('aurora', 'dark', around(red));
    assert.equal(resolveTheme('aurora', 'dark', around(blue)), playing);
    assert.equal(resolveTheme('aurora', 'dark', around(null)), playing);
    assert.equal(effectsOf(playing.colours)?.coverSky, 'night');
    assert.equal(effectsOf(resolveTheme('auroraLight', 'light', around(red)).colours)?.coverSky, 'day');
    // The sky is the cover's: the same cover the very same sky, another another.
    assert.equal(coverSkyOf(red, false), coverSkyOf(red, false));
    assert.notDeepEqual(coverSkyOf(blue, false).backdrop, coverSkyOf(red, false).backdrop);
    // Nothing playing: the last record's sky, not a sky of its own.
    assert.equal(huesFor(red), red);
    assert.equal(huesFor(null), red);
    // A wholly grey cover is a grey sky, not the last record's.
    assert.equal(huesFor([]).length, 0);
    assert.notDeepEqual(coverSkyOf([], false).backdrop, coverSkyOf(red, false).backdrop);
    // Every sky meets a screen pushed over it at the page's own colour.
    for (const hues of [red, blue, []]) {
      for (const day of [false, true]) {
        const back = coverSkyOf(hues, day).backdrop.at(-1)!;
        assert.ok(back.includes(coverGlassColours(day).bg), back);
      }
    }
  });
});

/** A colour by hue, saturation and lightness, for making covers up. */
function hsl(h: number, s: number, l: number): string {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const part = (n: number) => {
    const k = (n + h / 30) % 12;
    const value = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, '0');
  };
  return `#${part(0)}${part(8)}${part(4)}`;
}
