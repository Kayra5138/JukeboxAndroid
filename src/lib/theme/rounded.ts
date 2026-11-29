import { effectsOf, withEffects } from './effects.ts';
import { radiiAt, type Roundness } from './measures.ts';
import type { Colours, Theme } from './tokens.ts';

/*
  A theme with its corners, made once for each theme and step and kept, so
  that it is the same object until either changes: what is drawn with it is
  remembered by it (`makeStyles`).
*/
const rounded = new WeakMap<Theme, Map<string, Theme>>();

/** [theme] drawn with the corners of the step of roundness [level] (`Colours.radius`), and its covers' of [covers] (the same step, left out). */
export function withRoundness(theme: Theme, level: Roundness, covers: Roundness = level): Theme {
  let steps = rounded.get(theme);
  if (!steps) {
    steps = new Map();
    rounded.set(theme, steps);
  }
  const key = `${level}/${covers}`;
  let made = steps.get(key);
  if (!made) {
    const colours: Colours = { ...theme.colours, radius: radiiAt(level, covers) };
    /*
      Its effects go with it: they are kept beside a palette and not in it
      (`withEffects`), and a copy without them was every theme of glass drawn
      flat (24 Nov, Kayra).
    */
    const effects = effectsOf(theme.colours);
    if (effects) withEffects(colours, effects);
    made = { ...theme, colours };
    steps.set(key, made);
  }
  return made;
}

const squared = new WeakMap<Theme, Theme>();

/**
 * [theme] with its covers square: for covers drawn so small and so many that
 * rounding each is more than the phone can draw in a frame (the walls of 13
 * and 21, 24 Nov, Kayra: a corner of three points was a third of the frames
 * missed while scrolling, for a corner hardly seen). The rest of its corners
 * are as they were.
 */
export function withSquareCovers(theme: Theme): Theme {
  let made = squared.get(theme);
  if (!made) {
    const colours: Colours = { ...theme.colours, radius: { ...(theme.colours as Colours).radius, cover: 0 } };
    const effects = effectsOf(theme.colours);
    if (effects) withEffects(colours, effects);
    made = { ...theme, colours };
    squared.set(theme, made);
  }
  return made;
}
