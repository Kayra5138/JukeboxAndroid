import { NativeModule, requireOptionalNativeModule } from 'expo';
import { requireNativeViewManager } from 'expo-modules-core';
import type { ViewProps } from 'react-native';

/** Where a song's sound begins and ends, for the trim card to propose, and how long it is as it was decoded. */
export type SongShape = { durationMs: number; soundFromMs: number | null; soundToMs: number | null };

type End = 'from' | 'to';

declare class TrimModule extends NativeModule<{ onHearing: (told: { heard: boolean }) => void }> {
  /** Every song's trim, by id, in milliseconds of its file: kept for the player and put into its queue. All of them each time. */
  setTrimsAsync(trims: Record<string, { from: number; to: number | null }>): Promise<void>;
  /** Null where the song cannot be decoded. */
  songShapeAsync(trackId: string): Promise<SongShape | null>;
  /**
   * The song made ready to be heard and drawn, one at a time: decoded from
   * its front, so what is further on is silent at first. Everything below is
   * of the song that is open, in milliseconds of its file, and nothing where
   * none is. See `transitions/TrimEar.kt`.
   */
  openAsync(trackId: string, lengthMs: number): Promise<void>;
  shutAsync(): Promise<void>;
  /** A finger on an end, and each place it takes it to: heard from there, or up to there, for as long as it is held. */
  hold(end: End, from: number, to: number): void;
  /** The finger lifted. */
  letGo(): void;
  /** An end heard once where it now is. */
  hear(end: End, from: number, to: number): void;
  /** The ends moved without being heard: what is playing plays on. */
  ends(from: number, to: number): void;
  play(ms: number): void;
  stop(): void;
  /** Where it is being heard, or less than nought. */
  place(): number;
}

/** Null in a build from before songs could be trimmed. */
export const trimNative = requireOptionalNativeModule<TrimModule>('JukeboxTrim');

/**
 * The open song's sound with its ends on it: all of it, or [span]
 * milliseconds with [around] in the middle; less than nought for all.
 * Colours as `processColor` gives them. See `transitions/TrimWaveView.kt`.
 */
export const TrimWave = requireNativeViewManager<
  ViewProps & { from: number; to: number; whole: number; around: number; span: number; colour: number; line: number }
>('JukeboxTrim', 'TrimWaveView');
