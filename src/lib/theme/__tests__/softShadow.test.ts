import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { drawable } from '../effects.ts';
import { softened } from '../softShadow.ts';

describe('a theme’s inset shadows as they are drawn', () => {
  it('leaves a sharp shadow as it is, and the sheen with it', () => {
    const sheen = 'linear-gradient(180deg, #ffffff1a 0px, #ffffff00 56px)';
    assert.deepEqual(softened(sheen, 'inset 0 1px 0 0 #ffffffff'), { sheen, shadow: 'inset 0 1px 0 0 #ffffffff' });
    assert.deepEqual(softened(null, null), { sheen: null, shadow: null });
  });

  it('draws a blurred one as light from each edge it reaches, over the sheen, with no blur left', () => {
    const drawn = softened('linear-gradient(180deg, #ffffff1a 0px, #ffffff00 56px)', 'inset 0 1px 0 0 #ffffffff, inset 0 0 14px 0 #ffffff59');
    assert.equal(drawn.shadow, 'inset 0 1px 0 0 #ffffffff');
    const layers = drawn.sheen!.split(/,\s*(?=linear)/);
    // All four edges, then the sheen last, under them.
    assert.equal(layers.length, 5);
    assert.ok(layers[4]!.startsWith('linear-gradient(180deg, #ffffff1a'));
    for (const layer of layers) assert.ok(drawable(layer), layer);
  });

  it('brings the light in from one edge only, where the shadow is offset to it', () => {
    // Sundown's neon along the foot: offset up by as much as it is drawn in.
    const drawn = softened(null, 'inset 0 -10px 18px -10px #ff2f8c33');
    const layers = drawn.sheen!.split(/,\s*(?=linear)/);
    assert.equal(drawn.shadow, null);
    assert.ok(layers.some((layer) => layer.startsWith('linear-gradient(0deg')), 'from the foot');
    assert.ok(!layers.some((layer) => layer.startsWith('linear-gradient(180deg')), 'not from the top');
    for (const layer of layers) assert.ok(drawable(layer), layer);
  });

  it('is the same answer for the same question', () => {
    assert.equal(softened(null, 'inset 0 0 8px 0 #12345678'), softened(null, 'inset 0 0 8px 0 #12345678'));
  });
});
