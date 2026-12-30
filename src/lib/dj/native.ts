import { NativeModule, requireOptionalNativeModule } from 'expo';
import { requireNativeViewManager } from 'expo-modules-core';
import type { ViewProps } from 'react-native';

/** Where a deck of the DJ screen is. */
export type DjStatus = {
  atMs: number;
  durationMs: number;
  decoded: boolean;
  playing: boolean;
  /** As a share of the song's own speed: 1 playing, 0 stopped, below 0 backwards. */
  speed: number;
  /** The speed the motor turns the record at, as a share of its own. */
  tempo: number;
  /** The song's own tempo, and its tempo as it plays now; 0 until it is known, or where none was found. */
  bpm: number;
  playingBpm: number;
  /** Which beat of four it is on, counted from the song's first beat; -1 where the beat is not known. */
  beat: number;
  /** Whether it keeps to the other deck's tempo. */
  synced: boolean;
  /** A bend button held: -1 back, 1 on, 0 neither. */
  bend: number;
  /** The song's key, 0 to 11 major from C and 12 to 23 minor, -1 until heard (`lib/dj/keys.ts`). */
  key: number;
  /** Its loop, where it has one: played on past its end, the deck goes back to its start. */
  looping: boolean;
  loopStartMs: number;
  loopEndMs: number;
};

/** The effects a deck's pad plays (8 Dec, Kayra's list): brake and reverse are the record's, the rest the sound's. */
export type FxKind = 'echo' | 'pingpong' | 'flanger' | 'phaser' | 'reverb' | 'slicer' | 'brake' | 'reverse';

/** How the DJ screen's sound is reaching the speaker. */
export type DjOutput = {
  /** What waits in front of the speaker, in milliseconds: most of the delay between a finger and the sound. */
  bufferMs: number;
  underruns: number;
  /** Whether the system gave the output its fast, low-latency path. */
  fast: boolean;
};

/** A deck: 0 is A, on the left, and 1 is B. */
export type Side = 0 | 1;

/** A deck's knobs on the mixer: a shelf under 250 Hz, a bell round 1.2 kHz, and one knob of low-pass to the left and high-pass to the right. */
export type EqKnob = 'bass' | 'mid' | 'filter';

declare class DjModule extends NativeModule {
  /** The two decks and their one output, opened with the screen and let go of with it; the screen is held on its side meanwhile. See `dj/Mixer.kt`. */
  djOpen(): void;
  /** The mix kept from now: everything heard, encoded as it plays (`dj/MixRecorder.kt`). */
  djRecordStart(): void;
  /** The mix stopped and put in Music/DJ mixes; its file's name, or null where nothing was kept. */
  djRecordStopAsync(): Promise<string | null>;
  djRecording(): { recording: boolean; seconds: number };
  djClose(): void;
  /** A song on a deck; resolves with its length in milliseconds once a second of it is decoded. */
  djLoadAsync(side: Side, trackId: string): Promise<number>;
  /** Played while it keeps to the other deck, it starts in step with it. */
  djPlay(side: Side, on: boolean): void;
  /** Both decks played or stopped at once, in the same burst; one kept to the other starts in step with it. */
  djPlayBoth(on: boolean): void;
  /**
   * Kept to the other deck's tempo (or half or twice it, the nearer), and
   * put in step with its beat as it is switched on; false, and not synced,
   * where that is past the reach of the tempo fader.
   */
  djSync(side: Side, on: boolean): boolean;
  /** A knob of the deck on the mixer, 0 to 1 with the middle where it does nothing. */
  djEq(side: Side, knob: EqKnob, value: number): void;
  /** The speed the motor turns the record at, as a share of its own: 1 is as recorded. */
  djTempo(side: Side, tempo: number): void;
  /** The song's tempo put right: read at half its speed or twice it, or tapped; kept over what is found. */
  djSetBpm(side: Side, bpm: number): void;
  /** The deck played at so many beats a minute, as far as its tempo fader goes; one kept to it follows. */
  djPlayAt(side: Side, bpm: number): void;
  /** A loop of so many beats from the beat nearest where the deck is (two seconds where the beat is not known): the Loop button. */
  djLoopHere(side: Side, beats: number): void;
  /** A loop between two places in the song, its ends put on the nearest beats, played from its start: drawn on the whole song. */
  djLoopBetween(side: Side, startMs: number, endMs: number): void;
  djLoopOff(side: Side): void;
  /** The effect the deck's pad plays. */
  djFx(side: Side, kind: FxKind): void;
  /** A finger on the deck's pad, or off it, and where: across and up, each 0 to 1. */
  djPad(side: Side, on: boolean, x: number, y: number): void;
  /** How far both decks' tempo faders reach either way, as a share: 0.08, 0.16 or 0.5; tempos past it are brought inside. */
  djRange(range: number): void;
  /** Whether a deck played faster or slower keeps its pitch (Master Tempo); not while a finger is on the record. */
  djKeyLock(on: boolean): void;
  /** The library's tempos found in the background, the songs of [trackIds] not yet listened to in turn, until stopped. See `dj/BpmScan.kt`. */
  djScan(trackIds: string[]): void;
  djScanStop(): void;
  /** How many of the songs asked about are known, of how many. */
  djScanned(): { done: number; total: number };
  /** Every tempo found, by track id; 0 where no beat was found. */
  djFoundBpmsAsync(): Promise<Record<string, number>>;
  /** Every key heard, by track id; -1 where none was. */
  djFoundKeysAsync(): Promise<Record<string, number>>;
  /** A bend button held, -1 holding the record back or 1 pushing it on, for as long as it is held; 0 let go. */
  djBend(side: Side, way: -1 | 0 | 1): void;
  /** Both decks at one tempo, going from A's own to B's as the crossfader goes from A to B; B put in step with A as it is switched on. */
  djBlend(on: boolean): void;
  /** The deck's first beat moved by so many milliseconds, kept over what is found; where it is now, or null with no deck. */
  djGridShift(side: Side, byMs: number): number | null;
  /** Where the deck is now said to be the first beat of a bar; where the first beat is now, or null with no deck. */
  djGridHere(side: Side): number | null;
  /** The first beat where it was said to be on an earlier day. */
  djSetFirstBeat(side: Side, ms: number): void;
  /** Where a hot cue goes if set now, in milliseconds (on the nearest beat with quantize), or null with no deck. */
  djCueHere(side: Side): number | null;
  /** To the hot cue at [ms], in step with the beat with quantize. */
  djToCue(side: Side, ms: number): void;
  /** Whether loops and hot cues are put on the beat, and hot cues jumped to in step. */
  djQuantize(on: boolean): void;
  /** The deck's channel fader, 0 to 1. */
  djVolume(side: Side, volume: number): void;
  /** The crossfader, from all A (0) to all B (1). */
  djAcross(across: number): void;
  djStatus(side: Side): DjStatus | null;
  djOutput(): DjOutput;
}

// Optional, so that a build from before it still runs: the song menu then has no DJ deck to offer.
export const djNative = requireOptionalNativeModule<DjModule>('JukeboxDj');

/** A deck's record, drawn and turned in Kotlin, with nothing between the finger and the sound: see `dj/PlatterView.kt`. */
export const Platter = requireNativeViewManager<ViewProps & { side: Side; cover?: string | null; accent?: string }>(
  'JukeboxDj',
  'PlatterView'
);

/** A deck's whole song as its loudness, a touch going to that place: see `dj/WaveView.kt`. */
export const Wave = requireNativeViewManager<ViewProps & { side: Side; colour?: string; accent?: string; ground?: string }>(
  'JukeboxDj',
  'WaveView'
);

/** Both decks near where they play, A over the line and B under it, a finger on either moving it: see `dj/NearWavesView.kt`. */
export const NearWaves = requireNativeViewManager<ViewProps & { colours: string[]; accent?: string; ground?: string }>(
  'JukeboxDj',
  'NearWavesView'
);
