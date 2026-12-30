import { requireNativeViewManager } from 'expo-modules-core';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

/**
 * A part of a long page, in place of a `View`: kept standing and laid out,
 * and left out of the drawing while it is more than a window's height off
 * the screen (see `FarView.kt`). For something of many views that stays up
 * while the page is scrolled past it, as the library's shelves do; the rows
 * of a list, which come and go, have no need of it.
 *
 * Nothing in it may reach past its edges: `Culling.kt` takes it as keeping
 * to them.
 */
export function Far({ style, children }: { style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  return (
    <NativeFar style={style} collapsable={false}>
      {children}
    </NativeFar>
  );
}

const NativeFar = requireNativeViewManager<{ style?: StyleProp<ViewStyle>; collapsable?: boolean; children?: ReactNode }>('JukeboxAudio', 'FarView');
