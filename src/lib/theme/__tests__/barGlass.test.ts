import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

/*
  Every bar and every pane over the pages has its back from one place,
  `BarGlass` (`Frosted.tsx`): the blur, the lens, the veil it is held still
  under, the wash, the frame's colour. Each bar once chose its own, and they
  parted whenever the app was set otherwise: sideways with the decoration held
  still the tabs were blue glass and the panel of what is playing beside them
  white (26 Nov, Kayra). This keeps any of them from choosing again: the frame's
  colour as a fill, or a blur of its own, is `BarGlass`'s alone, but for the
  cards that are read through rather than glanced past (`CardGlass`, the
  notice along the foot, the player's card of settings).
*/

const SRC = fileURLToPath(new URL('../../../', import.meta.url));

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : files(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

/** Where a back may be drawn other than by `BarGlass`: the building block itself, and the cards. */
const OWN_BACKS = new Set([
  'components/Frosted.tsx',
  'components/CardGlass.tsx',
  'components/Snack.tsx',
  'components/TabbedCard.tsx',
  // The tips, a sentence each to be read: a card in the bars' wash, dense enough to read over anything.
  'components/welcome/LibraryWelcome.tsx',
  'components/welcome/TipCard.tsx',
]);

const DRAWS_A_BACK: readonly [RegExp, string][] = [
  [/backgroundColor:\s*c\.bar\b/, 'the frame\'s colour as a fill'],
  [/<Frost\b/, 'a blur of its own'],
  [/\bbarWashOf\(/, 'the bar\'s wash as a fill'],
];

describe('the backs of bars and panes', () => {
  it('are drawn by BarGlass and nothing else', () => {
    const wrong: string[] = [];
    for (const path of files(SRC)) {
      const name = relative(SRC, path);
      if (OWN_BACKS.has(name) || name.startsWith('lib/theme/')) continue;
      const lines = readFileSync(path, 'utf8').split('\n');
      lines.forEach((line, at) => {
        for (const [pattern, what] of DRAWS_A_BACK) if (pattern.test(line)) wrong.push(`${name}:${at + 1} ${what}`);
      });
    }
    assert.deepEqual(wrong, [], 'use BarGlass for the back of a bar or a pane');
  });
});
