import assert from 'node:assert/strict';
import { it } from 'node:test';

import { effectsOf } from '../effects.ts';
import { THEMES } from '../registry.ts';

/*
  A flat theme's chosen one is two shades of its colour (`withDepth`): its
  right end once faded to nothing and into the tray under it, its left edge
  seen and its right not (8 Dec, Kayra). Never to nothing, and ringed.
*/
it('ends a flat theme’s chosen one in a shade that is seen, and rings it', () => {
  for (const theme of THEMES) {
    const effects = effectsOf(theme.colours);
    if (!effects || effects.veil > 0 || !effects.control?.markFill) continue;
    const stops = effects.control.markFill.match(/#[0-9a-f]{8}/g) ?? [];
    assert.ok(stops.length >= 2, theme.id);
    for (const stop of stops) assert.ok(parseInt(stop.slice(7), 16) > 8, `${theme.id}: ${stop}`);
    assert.match(effects.control.mark ?? '', /^inset 0 0 0 1px #[0-9a-f]{8}$/, theme.id);
  }
});
