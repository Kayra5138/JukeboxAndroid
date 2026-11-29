import { SETTINGS } from '../db/index';
import { switchSetting } from './switchSetting';

/**
 * Whether the bar along the top of a tab's own page stands clear of the
 * screen's edges, one pane of glass under the clock with all its controls
 * on it, rather than running across the top and up behind it, where the
 * bars are set apart (25–26 Nov, Kayra). Read through `useFloats`
 * (`ui/floatingBars.ts`), never on its own.
 */
export const topFloating = switchSetting(SETTINGS.topFloating, true);

/**
 * Whether the floating top bar is one pane, or two: its first row, the tabs,
 * on one, and the rest -- what to look for, the order, the lines under them
 * -- on another (26 Nov, Kayra). Two unless joined (29 Nov, Kayra); only while it floats.
 */
export const topMerged = switchSetting(SETTINGS.topMerged, false);
