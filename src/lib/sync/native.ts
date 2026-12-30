import { NativeModule, requireOptionalNativeModule } from 'expo';

/** A desktop this phone is paired with. */
export type Paired = { id: string; name: string; addresses: string[]; lastSync: number };

/** A desktop announcing itself on the network. */
export type Found = { id: string; name: string; address: string };

/**
 * Why a pairing or a connection did not happen, as the phone's side says it
 * (`sync/SyncLink.kt`): the code is not one, the address is not one,
 * nothing answered, the desktop refused the pairing, it no longer knows this
 * phone, it speaks another version, or the keys did not agree.
 */
export type SyncWhy = 'code' | 'address' | 'unreachable' | 'greeting' | 'pairing' | 'unpaired' | 'version' | 'ready' | 'too big';

type Events = {
  onSyncFrame: (event: { id: string; json: string }) => void;
  onSyncState: (event: { id: string; state: 'open' | 'closed' | 'dropped' }) => void;
  onSyncFound: (event: { devices: Found[] }) => void;
  /** How far a file being received has come: `coming` with its bytes, `got` whole and checked, `bad` not whole, `no` not to be had. */
  onSyncFile: (event: { id: string; key: string; state: 'coming' | 'got' | 'bad' | 'no'; bytes?: number; why?: string }) => void;
  /** A start held where both devices play (docs/sync-protocol.md §7.4): the song and where it stands, for the app to set its moment. */
  onLinkedHeld: (event: { trackId: string | null; positionMs: number }) => void;
  /** A desktop's "here I am" heard on the network (§2 `hello`): its id and where it listens. */
  onSyncHello: (event: { id: string; address: string }) => void;
};

declare class SyncModule extends NativeModule<Events> {
  /** This phone as the desktop knows it. */
  syncMe(): { id: string; name: string };
  /**
   * Where the song is as it is heard, with the wall clock (`Date.now()`) of
   * that same moment, read on the player's thread; null with no player. For
   * playing together with the computer (`transitions/Nudge.kt`).
   */
  heardAsync(): Promise<{
    positionMs: number;
    atMs: number;
    playing: boolean;
    trackId: string | null;
    /** Where the crossfade into the next song is booked to begin, in ms into this one; null for none. */
    fadeAtMs: number | null;
    tape: boolean;
  } | null>;
  /** What is heard moved [ms] forward, or back when less than 0, at once and without a seek (a splice). Whether there was a player. */
  nudge(ms: number): boolean;
  /** On both devices (§7.4): every start, and every skip or seek while playing, is held, and `onLinkedHeld` said. */
  setLinked(on: boolean): void;
  /** The start held let go at [wallMs] on this phone's wall clock (`Date.now()`), with its fade. */
  releaseAt(wallMs: number): void;
  /** The start set by `releaseAt` called off. */
  cancelRelease(): void;
  /** A desktop's "here I am" listened for while on (§2 `hello`), as `onSyncHello`. */
  syncHear?(on: boolean): void;
  syncPaired(): Paired[];
  /** The camera's QR reader; what it read, or null where the person backed out. */
  syncScanAsync(prompt: string): Promise<string | null>;
  /** Paired by the QR's text, or a typed code with the desktop's address; the desktop's id and name. Throws `ERR_SYNC_<why>`. */
  syncPairAsync(text: string, address: string | null): Promise<{ id: string; name: string }>;
  syncForget(id: string): void;
  /** An address typed by hand for a paired device, tried first from now on. Throws `ERR_SYNC_address`. */
  syncAddress(id: string, address: string): void;
  /** Connected to a paired desktop, its frames from now on as `onSyncFrame` events; the address it was reached at. */
  syncConnectAsync(id: string): Promise<string | null>;
  syncSendAsync(json: string): Promise<boolean>;
  syncClose(): void;
  /** When the last sync with [id] ended well, in milliseconds. */
  syncDone(id: string, at: number): void;
  /** How much of a file being received, by its sid or hash, is held already. */
  syncHeld(key: string): number;
  /** A file asked of the computer, from where what is held of it ends; false with no link. */
  syncFetchAsync(field: 'sid' | 'hash', key: string): Promise<boolean>;
  /** A file the computer asked for, sent from [from]; false with no link. */
  syncServe(field: 'sid' | 'hash', key: string, uri: string, from: number): boolean;
  /** A song received whole put into the library under [folder] as [filename]; its id, or null where none was received. */
  syncPlaceSongAsync(key: string, folder: string, filename: string): Promise<string | null>;
  /** Each picture's hash, for the app's own `file://` pictures; null for one that cannot be read. */
  syncPictureHashesAsync(uris: string[]): Promise<(string | null)[]>;
  /** A picture received whole kept with the app's covers under its hash; its `file://` address, or null. */
  syncPlacePictureAsync(hash: string): Promise<string | null>;
  /** What was received of a file let go of. */
  syncForgetFile(key: string): void;
  /** A new UUIDv4, a song's shared id. */
  syncNewId(): string;
  /** Each file's size and the hash of its end (docs/sync-protocol.md §4); null for one that cannot be read. */
  syncTailsAsync(uris: string[]): Promise<({ size: number; tail: string } | null)[]>;
  /** Desktops announcing themselves on the network, as `onSyncFound` while on. */
  syncFind(on: boolean): void;
}

// Optional, so that a build from before it still runs: Settings then has no Sync to offer.
export const syncNative = requireOptionalNativeModule<SyncModule>('JukeboxSync');

/** What a failure's code says went wrong. */
export function whyOf(error: unknown): SyncWhy {
  const code = (error as { code?: string } | null)?.code ?? '';
  const why = code.replace(/^ERR_SYNC_/, '');
  const known: SyncWhy[] = ['code', 'address', 'unreachable', 'greeting', 'pairing', 'unpaired', 'version', 'ready', 'too big'];
  // Anything else failed here, not on the network: said as such rather than as a computer out of reach.
  return known.includes(why as SyncWhy) ? (why as SyncWhy) : 'ready';
}
