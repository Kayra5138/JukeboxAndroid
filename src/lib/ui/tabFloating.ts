import { SETTINGS } from '../db/index';
import { switchSetting } from './switchSetting';

/**
 * Whether the tabs at the foot of the screen stand clear of its edges, a
 * capsule over the page, rather than a strip across it: Settings → Look,
 * beside the theme, with the top bar's and the bar of what is playing's
 * (26 Nov, Kayra), where the bars are set apart. Read through `useFloats`
 * (`ui/floatingBars.ts`), never on its own.
 */
export const tabFloating = switchSetting(SETTINGS.tabFloating, true);

/**
 * Whether the floating tabs and the bar of what is playing are one pane, or
 * a capsule each, one over the other (26 Nov, Kayra). A capsule each unless
 * joined (29 Nov, Kayra); only while the tabs float.
 */
export const bottomMerged = switchSetting(SETTINGS.bottomMerged, false);
