import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { coverGlassColours, coverSkyOf, plainSkyOf } from '../coverGlass.ts';
import { drawable, effectsOf, flattened, withEffects } from '../effects.ts';
import { toLch } from '../colour.ts';
import { hasDrawnSky, withPlainSky } from '../plainSky.ts';
import { THEMES } from '../registry.ts';
import type { CoverHue, Palette } from '../tokens.ts';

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

/** The writing a page's own words are in, and what it is written on there. */
const INK = ['text', 'textSecondary', 'textMuted', 'textFaint', 'accent'] as const satisfies readonly (keyof Palette)[];
const ON = ['bg', 'surface'] as const satisfies readonly (keyof Palette)[];

/** Every level of writing read at 4.5:1 on the page and a card, over every colour the page comes to. */
function reads(colours: Palette, name: string): void {
  for (const drawn of flattened(colours)) {
    for (const ground of ON) {
      for (const ink of INK) {
        const got = contrast(drawn[ink], drawn[ground]);
        assert.ok(got >= 4.5, `${name}: ${ink} on ${ground} over ${drawn.bg} is ${got.toFixed(2)}:1`);
      }
    }
  }
}

/** Families of colour as a cover's are read: grey, faint, wild, and two together round the wheel. */
const COVERS: CoverHue[][] = [
  [],
  [{ hue: 30, chroma: 0.01, weight: 1 }],
  [{ hue: 100, chroma: 0.4, weight: 1 }],
  ...Array.from({ length: 12 }, (_, at) => [
    { hue: at * 30, chroma: 0.15, weight: 0.6 },
    { hue: (at * 30 + 150) % 360, chroma: 0.09, weight: 0.4 },
  ]),
];

describe('the plain background of glass', () => {
  it('is a gradient for every theme with a photograph or a drawn sky, and leaves the rest as they are', () => {
    assert.ok(THEMES.some(hasDrawnSky), 'some theme has a picture');
    for (const theme of THEMES) {
      const plain = withPlainSky(theme);
      if (!hasDrawnSky(theme)) {
        assert.equal(plain, theme, theme.id);
        continue;
      }
      assert.equal(withPlainSky(theme), plain, `${theme.id}: the same each time it is asked for`);
      const effects = effectsOf(plain.colours)!;
      assert.equal(effects.picture, undefined, theme.id);
      assert.equal(effects.pattern, undefined, theme.id);
      for (const layer of effects.backdrop) assert.ok(drawable(layer), `${theme.id}: ${layer}`);
      // The glass, the ink and everything else as they were.
      assert.deepEqual({ ...plain.colours }, { ...theme.colours }, theme.id);
      assert.equal(effects.magnify, effectsOf(theme.colours)!.magnify, theme.id);
    }
  });

  it('is the colours of its picture, measured where it shows them', () => {
    for (const theme of THEMES) {
      const plain = effectsOf(theme.colours)?.picture?.plain;
      if (!plain) continue;
      for (const colour of [...plain.glows, plain.top, plain.foot]) assert.match(colour, /^#[0-9a-f]{6}$/, theme.id);
    }
  });

  it('keeps to the colours a cover is mostly, and not one it has a little of', () => {
    // A red cover with a little green on it: no pool of the plain sky is green.
    const red: CoverHue[] = [
      { hue: 25, chroma: 0.16, weight: 0.7 },
      { hue: 60, chroma: 0.06, weight: 0.2 },
      { hue: 140, chroma: 0.07, weight: 0.1 },
    ];
    for (const day of [true, false]) {
      for (const layer of plainSkyOf(red, day).backdrop.slice(0, -1)) {
        const colour = layer.match(/#[0-9a-f]{6}/i)![0];
        const { h, c } = toLch(colour);
        assert.ok(c < 0.02 || h < 100 || h > 330, `${day ? 'day' : 'night'}: ${colour} (hue ${h.toFixed(0)})`);
      }
    }
  });

  it('can be read on, where a photograph was not held to be', () => {
    for (const theme of THEMES.filter(hasDrawnSky)) reads(withPlainSky(theme).colours, theme.id);
  });

  it('draws the sky of a cover plain: its mesh and nothing over it, and read on', () => {
    for (const day of [true, false]) {
      for (const hues of COVERS) {
        const sky = plainSkyOf(hues, day);
        assert.equal(plainSkyOf(hues, day), sky, 'the same sky each time it is asked for');
        assert.equal(sky.backdrop.length, coverSkyOf(hues, day).backdrop.length);
        for (const layer of sky.backdrop) assert.ok(drawable(layer), layer);
        assert.equal(sky.pattern.beams.length + sky.pattern.ribbons.length, 0);
        assert.notEqual(sky, coverSkyOf(hues, day));
        const palette = coverGlassColours(day);
        reads(withEffects({ ...palette }, { ...effectsOf(palette)!, backdrop: sky.backdrop, pattern: undefined }), `${day ? 'day' : 'night'} ${JSON.stringify(hues)}`);
      }
    }
  });
});
