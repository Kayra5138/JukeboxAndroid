/*
  Choosing by sliding a finger along a row (4 Dec, Kayra): a tray of
  choices (`Segmented`) and the bar of tabs. The finger's way along it is
  followed from choice to choice and the one under it chosen as it is
  lifted; a flick goes one on, the way it was flicked.
*/

import { SETTINGS } from '../db/index';
import { choiceSetting } from './choiceSetting';

/**
 * What a finger sliding along the tab bar or a row of choices on a bar
 * (`Segmented`) does on the way (4 Dec, Kayra): nothing until it is let go,
 * and then the one under it is taken (`off`); each one taken once the
 * finger has stopped on it a moment (`pause`); or each taken as the finger
 * comes to it (`live`). A way of using the bars somebody may choose, as a
 * theme is, under Motion; off unless chosen. What is taken on the way is
 * drawn as it is taken. Turned on when it was one switch, it is `live`.
 */
export type TabSlide = 'off' | 'pause' | 'live';
export const TAB_SLIDES: readonly TabSlide[] = ['off', 'pause', 'live'];
export const tabSlide = choiceSetting<TabSlide>(SETTINGS.liveTabs, TAB_SLIDES, 'off', { true: 'live', false: 'off' });

/** How long a finger stops on a tab or a choice before it is taken, under `pause`. */
export const PAUSE_TO_TAKE_MS = 180;

/** How far a finger goes along a row before it is taken to be sliding over its choices, and how far across before it is not. */
export const SLIDE_AFTER = 8;
export const ACROSS_BEFORE = 16;
/** How long a finger is held on a row that scrolls before sliding along it chooses rather than scrolls. */
export const HOLD_TO_SLIDE_MS = 280;
/** How fast a finger let go is a flick, in points a second: one choice on that way, wherever it was let go. */
export const FLICK = 350;

/**
 * What a finger sliding along a row of choices has been over (`Segmented`
 * `slides`, the tab bar):
 * the choice it is on, the one it came down on, and where in the row what
 * scrolls stands and how far it has been scrolled, to tell a place under the
 * finger as the choices' places are measured. Kept outside the drawing,
 * since the finger's moves are answered as they come.
 */
export class SlideAlong<Value> {
  private on: Value | null = null;
  private from: Value | null = null;
  private scrollLeft = 0;
  private scrolled = 0;
  private waiting: ReturnType<typeof setTimeout> | null = null;

  /** [then] once the finger has stayed [ms], called off by the next move or by its being let go: see `pause`. */
  after(ms: number, then: () => void): void {
    this.stopWaiting();
    this.waiting = setTimeout(() => {
      this.waiting = null;
      then();
    }, ms);
  }

  stopWaiting(): void {
    if (this.waiting != null) clearTimeout(this.waiting);
    this.waiting = null;
  }

  begin(at: Value | null): void {
    this.on = at;
    this.from = at;
  }

  hover(at: Value): void {
    this.on = at;
  }

  hovering(): Value | null {
    return this.on;
  }

  startedOn(): Value | null {
    return this.from;
  }

  scrollIsAt(left: number): void {
    this.scrollLeft = left;
  }

  scrolledTo(offset: number): void {
    this.scrolled = offset;
  }

  /** A place along the row as a place along what scrolls in it. */
  inScroll(x: number): number {
    return x - this.scrollLeft + this.scrolled;
  }
}
