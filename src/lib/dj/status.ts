import { useSyncExternalStore } from 'react';
import { createStore } from '../ui/store';
import { djNative, type DjOutput, type DjStatus, type Side } from './native';

/**
 * How often where the decks are is read: often enough that the beat counter
 * lights on the beat to the eye, each reading a call that crosses to Kotlin
 * and back without waiting.
 */
const READ_MS = 50;

/** Where the crossfader is: the tempo between the whole songs is that of the deck it favours. */
export const across = createStore(0.5);

/**
 * The deck whose tempo is the screen's: the only one playing, or with both
 * or neither, the one the crossfader favours; and where that one's beat is
 * not known, the other.
 */
export function useLeadSide(): Side {
  const towards: Side = useSyncExternalStore(across.subscribe, across.get) < 0.5 ? 0 : 1;
  const playing = [useDeck(0, (one) => one?.playing ?? false), useDeck(1, (one) => one?.playing ?? false)] as const;
  const known = [useDeck(0, (one) => (one?.bpm ?? 0) > 0), useDeck(1, (one) => (one?.bpm ?? 0) > 0)] as const;
  const lead: Side = playing[0] !== playing[1] ? (playing[0] ? 0 : 1) : towards;
  return known[lead] || !known[1 - lead] ? lead : lead === 0 ? 1 : 0;
}

type Recording = { recording: boolean; seconds: number };
type Reading = { decks: readonly [DjStatus | null, DjStatus | null]; output: DjOutput | null; recording: Recording | null };

const reading = createStore<Reading>({ decks: [null, null], output: null, recording: null });

/**
 * Where the decks are, read for as long as the DJ screen is open: started
 * by it, stopped by what this answers. Each part of the screen takes what it
 * shows from it ([useDeck]), so that a reading draws again only the parts
 * whose value it changed, and not the screen.
 */
export function watchDecks(): () => void {
  const timer = setInterval(() => {
    reading.set({
      decks: [djNative?.djStatus(0) ?? null, djNative?.djStatus(1) ?? null],
      output: djNative?.djOutput() ?? null,
      recording: djNative?.djRecording?.() ?? null,
    });
  }, READ_MS);
  return () => clearInterval(timer);
}

/** One value of deck [side] as last read, by [pick], which should give a number, a word or a yes or no, so that an unchanged one is the same. */
export function useDeck<T extends string | number | boolean | null>(side: Side, pick: (deck: DjStatus | null) => T): T {
  return useSyncExternalStore(reading.subscribe, () => pick(reading.get().decks[side]));
}

/** One value of the mix being recorded, by [pick] as [useDeck]'s. */
export function useRecording<T extends string | number | boolean | null>(pick: (recording: Recording | null) => T): T {
  return useSyncExternalStore(reading.subscribe, () => pick(reading.get().recording));
}

/** One value of how the sound reaches the speaker, by [pick] as [useDeck]'s. */
export function useOutput<T extends string | number | boolean | null>(pick: (output: DjOutput | null) => T): T {
  return useSyncExternalStore(reading.subscribe, () => pick(reading.get().output));
}
