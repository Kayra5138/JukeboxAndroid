import { useSyncExternalStore } from 'react';
import { readSetting, SETTINGS, writeSetting } from '../db/index';
import { createStore } from '../ui/store';

/** Every tempo put right, by track id: kept as one setting, there being few of them. */
function all(): Record<string, number> {
  try {
    const read: unknown = JSON.parse(readSetting(SETTINGS.djBpm) ?? '{}');
    return read && typeof read === 'object' ? (read as Record<string, number>) : {};
  } catch {
    return {};
  }
}

let said: ReturnType<typeof createStore<Readonly<Record<string, number>>>> | null = null;
const saidStore = () => (said ??= createStore<Readonly<Record<string, number>>>(all()));

/** Every tempo put right, by track id, as it changes: for a list of songs, each of which would otherwise read the setting again. */
export function useSavedBpms(): Readonly<Record<string, number>> {
  return useSyncExternalStore(saidStore().subscribe, saidStore().get);
}

/** The tempo the song was put right to on the DJ screen, or null where it never was: what it is found to be stands then. */
export function savedBpm(trackId: string): number | null {
  const bpm = all()[trackId];
  return typeof bpm === 'number' && bpm > 0 ? bpm : null;
}

/** The song's tempo put right, so that it comes on a deck right the next time. */
export function saveBpm(trackId: string, bpm: number): void {
  const next = { ...all(), [trackId]: bpm };
  writeSetting(SETTINGS.djBpm, JSON.stringify(next));
  saidStore().set(next);
}

/** How far the tempo faders reach either way, in per cent (8 Dec, Kayra). */
export const RANGES = [8, 16, 50] as const;
export type Range = (typeof RANGES)[number];

export function savedRange(): Range {
  const read = Number(readSetting(SETTINGS.djRange));
  return RANGES.find((range) => range === read) ?? 8;
}

export function saveRange(range: Range): void {
  writeSetting(SETTINGS.djRange, String(range));
}

/** Whether the decks keep their pitch at another tempo: on until it is switched off. */
export function savedKeyLock(): boolean {
  return readSetting(SETTINGS.djKeyLock) !== '0';
}

export function saveKeyLock(on: boolean): void {
  writeSetting(SETTINGS.djKeyLock, on ? '1' : '0');
}

/** Every first beat put right, by track id. */
function grids(): Record<string, number> {
  try {
    const read: unknown = JSON.parse(readSetting(SETTINGS.djGrid) ?? '{}');
    return read && typeof read === 'object' ? (read as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/** Where the song's first beat was put on the DJ screen, in milliseconds, or null where it never was. */
export function savedFirstBeat(trackId: string): number | null {
  const ms = grids()[trackId];
  return typeof ms === 'number' && ms >= 0 ? ms : null;
}

/** The song's first beat put right, so that its grid comes right the next time. */
export function saveFirstBeat(trackId: string, ms: number): void {
  writeSetting(SETTINGS.djGrid, JSON.stringify({ ...grids(), [trackId]: ms }));
}

/** Whether the tempo goes from deck A's to B's with the crossfader: off until it is switched on. */
export function savedBlend(): boolean {
  return readSetting(SETTINGS.djBlend) === '1';
}

export function saveBlend(on: boolean): void {
  writeSetting(SETTINGS.djBlend, on ? '1' : '0');
}

/** A song's four hot cues, in milliseconds, null where one is not set. */
export type Cues = readonly [number | null, number | null, number | null, number | null];
export const NO_CUES: Cues = [null, null, null, null];

function allCues(): Record<string, Cues> {
  try {
    const read: unknown = JSON.parse(readSetting(SETTINGS.djCues) ?? '{}');
    return read && typeof read === 'object' ? (read as Record<string, Cues>) : {};
  } catch {
    return {};
  }
}

/** The song's hot cues as they were left on the DJ screen. */
export function savedCues(trackId: string): Cues {
  const cues = allCues()[trackId];
  return Array.isArray(cues) && cues.length === 4 ? cues : NO_CUES;
}

/** The song's hot cues kept, so that they are there the next time it is on a deck. */
export function saveCues(trackId: string, cues: Cues): void {
  writeSetting(SETTINGS.djCues, JSON.stringify({ ...allCues(), [trackId]: cues }));
}

/** Whether loops and hot cues are put on the beat: on until it is switched off. */
export function savedQuantize(): boolean {
  return readSetting(SETTINGS.djQuantize) !== '0';
}

export function saveQuantize(on: boolean): void {
  writeSetting(SETTINGS.djQuantize, on ? '1' : '0');
}
