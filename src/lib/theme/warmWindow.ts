import { requireOptionalNativeModule } from 'expo';
import { useEffect } from 'react';

import { warmthOf } from './effects';
import type { Palette } from './tokens';

/** What is done to the window as a whole (`JukeboxWindowModule.kt`); absent on a build from before it. */
const windowNative = requireOptionalNativeModule<{ warmWindow(gains: [number, number, number] | null): void }>('JukeboxWindow');

/**
 * Keeps the window under the warmth of the theme in use, or takes it off
 * (`Effects.warmth`): called once, at the root, with the theme's colours.
 * By the gains and not the palette, so a theme that works its colours out
 * afresh does not set the filter again each time.
 */
export function useWarmWindow(c: Palette): void {
  const gains = warmthOf(c);
  const key = gains ? gains.map((g) => g.toFixed(4)).join(' ') : '';
  useEffect(() => {
    windowNative?.warmWindow(key ? (key.split(' ').map(Number) as [number, number, number]) : null);
  }, [key]);
}
