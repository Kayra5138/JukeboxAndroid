import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { effectsOf } from '../effects.ts';
import { radiiAt, ROUND, ROUNDNESS } from '../measures.ts';
import { THEMES } from '../registry.ts';
import { withRoundness } from '../rounded.ts';
import type { Colours } from '../tokens.ts';

describe('withRoundness', () => {
  it('keeps every theme’s effects, glass and all', () => {
    for (const theme of THEMES) {
      for (const level of ROUNDNESS) {
        assert.equal(effectsOf(withRoundness(theme, level).colours), effectsOf(theme.colours), `${theme.id} at ${level}`);
      }
    }
  });

  it('gives the corners of the step, and the same theme each time it is asked', () => {
    const theme = THEMES[0];
    const sharp = withRoundness(theme, 'sharp');
    assert.deepEqual((sharp.colours as Colours).radius, radiiAt('sharp'));
    assert.equal(withRoundness(theme, 'sharp'), sharp);
    assert.notEqual(withRoundness(theme, 'round'), sharp);
  });
});

describe('radiiAt', () => {
  it('is the corners as they were at the middle step', () => {
    assert.deepEqual(radiiAt('normal'), { check: 5, control: 10, card: 14, cover: 6, pill: ROUND });
  });

  it('squares everything, pills too, at the first step', () => {
    assert.deepEqual(radiiAt('sharp'), { check: 0, control: 0, card: 0, cover: 0, pill: 0 });
  });
});
