import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_HAPTICS, feels, HAPTIC_GROUPS, hapticsFrom, STRONGEST } from '../hapticsPlan.ts';

test('everything is felt under all, and nothing when switched off', () => {
  for (const group of HAPTIC_GROUPS) {
    assert.equal(feels({ ...DEFAULT_HAPTICS, mode: 'all' }, group), true);
    assert.equal(feels({ ...DEFAULT_HAPTICS, mode: 'off' }, group), false);
  }
});

test('the app comes balanced: the essential few, switches and choices and the player, and not the stops or the menus', () => {
  assert.equal(DEFAULT_HAPTICS.mode, 'balanced');
  assert.deepEqual(
    HAPTIC_GROUPS.filter((group) => feels(DEFAULT_HAPTICS, group)),
    ['holds', 'choices', 'results', 'player', 'fun']
  );
});

test('the essential few are holds, results and the game', () => {
  const essential = { ...DEFAULT_HAPTICS, mode: 'essential' as const };
  assert.deepEqual(
    HAPTIC_GROUPS.filter((group) => feels(essential, group)),
    ['holds', 'results', 'fun']
  );
});

test('custom goes by each group', () => {
  const custom = { ...DEFAULT_HAPTICS, mode: 'custom' as const, groups: { ...DEFAULT_HAPTICS.groups, player: false } };
  assert.equal(feels(custom, 'player'), false);
  assert.equal(feels(custom, 'choices'), true);
});

test('a stored setting is read back, and anything wrong in it is as the app comes', () => {
  assert.deepEqual(hapticsFrom(null), DEFAULT_HAPTICS);
  assert.deepEqual(hapticsFrom('not json'), DEFAULT_HAPTICS);
  const read = hapticsFrom(JSON.stringify({ mode: 'custom', groups: { fun: false, holds: 'yes' }, strength: 7 }));
  assert.equal(read.mode, 'custom');
  assert.equal(read.groups.fun, false);
  assert.equal(read.groups.holds, true);
  // As strong as a press goes, and no stronger: twice the recommended, and one kept past it from before comes back to it.
  assert.equal(read.strength, STRONGEST);
  assert.equal(hapticsFrom(JSON.stringify({ strength: 1.5 })).strength, 1.5);
  assert.equal(hapticsFrom(JSON.stringify({ strength: 2.5 })).strength, 2);
  assert.equal(hapticsFrom(JSON.stringify({ mode: 'loud' })).mode, 'balanced');
  // A setting stored before there were menus to feel keeps what it had, and has them off.
  assert.equal(hapticsFrom(JSON.stringify({ mode: 'custom', groups: { holds: true } })).groups.menus, false);
});
