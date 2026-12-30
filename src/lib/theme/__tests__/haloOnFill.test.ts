import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';

/*
  The glow round writing on glass (`lensHalo`) is the page's colour, a dark
  one in a dark theme: right round light words on glass, a smudge round dark
  words on a fill. The chosen one of a tray and the open tab are written in
  the dark of their fill (`onSelected`) in the themes whose chosen one is
  bright, amber or silver, and a dark glow round them was black on black
  (5 Dec, Kayra: "Rainy glass, Obsidian, everywhere"). This keeps the glow off
  them: every style that is a chosen one's words gives it only to the rest.

  And keeps the ink on the fill the fill's own: the Settings tab chose its
  icon's colour for itself, the colour of words when open, and stayed white
  on the amber and the silver of the open tab where the other four turned
  dark (5 Dec, Kayra). Every tab's icon is drawn in the colour the bar hands
  it, which is `onSelected` for the open one.
*/

const SRC = fileURLToPath(new URL('../../../', import.meta.url));
const read = (path: string) => readFileSync(SRC + path, 'utf8');

it('gives the glow round writing on glass to none of the words written on a chosen one’s fill', () => {
  const tray = read('components/Segmented.tsx');
  // The lines that style a label that may be the chosen one's, and glow.
  const labels = tray.split('\n').filter((each) => each.includes('look.chosen') && each.includes('halo'));
  assert.ok(labels.length > 0, 'Segmented draws its labels with the glow somewhere');
  for (const line of labels) assert.ok(line.includes('on ? null : halo'), `Segmented: ${line.trim()}`);
  const tabs = read('components/TabBar.tsx');
  const label = tabs.split('\n').find((line) => line.includes('styles.label, { color: colour }'));
  assert.ok(label?.includes('focused ? null : halo'), `TabBar: ${label?.trim()}`);
});

it('draws every tab’s icon in the colour the bar hands it, never in one of its own', () => {
  const tabs = read('app/(tabs)/_layout.tsx');
  const icons = tabs.split('\n').filter((line) => line.includes('tabBarIcon:'));
  assert.ok(icons.length >= 5, 'every tab has its icon');
  for (const line of icons) {
    assert.ok(/tabBarIcon: \(\{[^}]*\bcolor\b[^}]*\}\)/.test(line), `takes the colour it is handed: ${line.trim()}`);
    assert.ok(!line.includes('focused'), `chooses no colour of its own by whether it is open: ${line.trim()}`);
  }
  // Nor anywhere inside an icon: a colour chosen by whether the tab is open, which the bar has already chosen.
  assert.doesNotMatch(tabs, /focused \? c\./, 'a tab chooses its own colour by whether it is open');
  const bar = read('components/TabBar.tsx');
  assert.match(bar, /const colour = focused \? c\.onSelected : c\.textMuted;/, 'the bar hands the open tab the ink of its fill');
});
