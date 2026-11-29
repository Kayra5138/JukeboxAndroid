import { requireNativeViewManager } from 'expo-modules-core';
import type { ViewProps } from 'react-native';

/**
 * What it holds, fading out by itself into whatever is behind it, rather than
 * into a colour laid over it, which is a box of that colour wherever what is
 * behind is a picture (`FadeView.kt`). [from] of it is seen at [start] of its
 * height, or of its width left to right where it is [across], easing to [to]
 * at [till], [from] before and [to] after: a record's reflection fading down
 * from the sleeve (`CoverFlow`), the songs on the bar of what is playing out
 * at its end (`TrackStrip`).
 */
export const Faded = requireNativeViewManager<
  ViewProps & { from: number; to: number; start?: number; till?: number; across?: boolean }
>('JukeboxAudio', 'FadeView');
