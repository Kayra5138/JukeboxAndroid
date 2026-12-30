import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { effectsOf, flattened } from '../effects.ts';
import { themeOf } from '../registry.ts';
import { warmed, warmthGains } from '../warmth.ts';

describe('a theme lit warm', () => {
  it('leaves daylight as it is, and takes more blue than green out as it warms, red never', () => {
    assert.deepEqual(warmthGains(6500), [1, 1, 1]);
    const [r, g, b] = warmthGains(3000);
    assert.equal(r, 1);
    assert.ok(b < g && g < 1, `${g} ${b}`);
    assert.ok(warmthGains(2000)[2] < b);
  });

  it('keeps a colour\'s alpha as it was', () => {
    assert.equal(warmed('#ffffff80', [1, 0.5, 0]), '#ff800080');
  });

  it('is Sepia, read in the tests as the window draws it', () => {
    const { colours } = themeOf('sepia');
    assert.equal(effectsOf(colours)?.warmth, 3000);
    for (const flat of flattened(colours)) assert.equal(flat.text, warmed(colours.text, warmthGains(3000)));
  });
});
