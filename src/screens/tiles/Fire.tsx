import type { StyleProp, ViewStyle } from 'react-native';
import { requireNativeViewManager } from 'expo-modules-core';

/**
 * The fire of a long combo, by the combo's step: along its bar, or one
 * [tongue] of it for a key struck, which is a still picture that whoever holds
 * it moves. Drawn by the phone as one body: see `FireView.kt`.
 */
export const Fire = requireNativeViewManager<{
  step: number;
  burning?: boolean;
  tongue?: boolean;
  /** Which of several this is, so that no two look alike. */
  seed?: number;
  style?: StyleProp<ViewStyle>;
}>('JukeboxWindow', 'FireView');
