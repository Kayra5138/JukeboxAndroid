/*
  Which bars float, worked out from each bar's switch and which way up the
  phone is: see `floatingBars.ts`. Nothing here knows about React or the
  database, so it can be tested.
*/

/** Which bars float, and how the floating ones are joined. */
export type Floats = {
  top: boolean;
  tabs: boolean;
  mini: boolean;
  /** The floating top bar one pane, its tabs with the rest. */
  topMerged: boolean;
  /** The floating tabs and bar of what is playing one pane. */
  bottomMerged: boolean;
};

/**
 * The bars as they are. The tabs floating, the bar of what is playing
 * floats with them, the two one pane or two over one another. Sideways all
 * float or none does: one floating is all of them floating.
 */
export function floatsFrom(set: Floats, landscape: boolean): Floats {
  const upright = { ...set, mini: set.mini || set.tabs };
  if (!landscape) return upright;
  const any = upright.top || upright.tabs || upright.mini;
  return { ...upright, top: any, tabs: any, mini: any };
}

/** Whether all three bars float, as set: what the one switch for them shows. */
export function allFloat(set: Pick<Floats, 'top' | 'tabs' | 'mini'>): boolean {
  return set.top && set.tabs && set.mini;
}
