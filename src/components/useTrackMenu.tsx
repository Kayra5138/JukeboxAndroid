import { useCallback, useRef, useState, type ReactNode } from 'react';
import JukeboxAudio from '../../modules/jukebox-audio/index';
import { useRouter } from 'expo-router';

import { PlaylistPicker } from './PlaylistPicker';
import { TrackMenu, type TakeOut, type TrackAction } from './TrackMenu';
import { setAside } from '../lib/library/setAside';
import { albumKey } from '../lib/media/albums';
import { deleteTracks } from '../lib/media/remove';
import { queueNow } from '../lib/player/current';
import { isFavorite, setFavorite } from '../lib/playlists/favorites';
import { usePlayerActions } from '../lib/player/PlayerProvider';
import type { Track } from '../lib/types';
import { haptic } from '../lib/ui/haptics';
import { keepListened } from '../lib/listen/index';
import { withoutTapes } from '../lib/tapes/tape';
import { markTape } from '../lib/tapes/places';
import { seriesOf } from '../lib/podcasts/series';
import { folderKey } from '../lib/media/folders';
import { useShare } from './share/ShareMenu';
import { TrimCard } from './TrimCard';
import { OnComputerCard, type OnComputer } from './sync/OnComputer';
import { isTape } from '../lib/tapes/tape';

/** For a row of a record's own page, where "go to album" would lead to itself. */
export const WITHOUT_ALBUM: readonly TrackAction[] = ['album'];

/**
 * The long-press menu of a track, for any screen that shows rows of them.
 *
 * It began as part of the library, which was the one place a row could be held
 * down. Every other list of tracks is the same tracks and is owed the same
 * menu, and four screens each keeping their own copy of what "delete" does
 * would be four that come to disagree about it.
 *
 * So the screen keeps nothing: it calls `open` from its rows and draws
 * `element` once, above everything of its own, and is told through
 * `onChanged` when what it is showing may no longer be true.
 *
 * The list picker comes with it, since one of the entries opens it — and is
 * offered to the screen as `addToList` too, so a screen that also adds a whole
 * selection to a list does not need a second picker for that. A selection's
 * picker offers Favorites among the lists, where a song has a heart of its own
 * for it and its picker does not.
 */
export function useTrackMenu({
  onChanged,
  onAdded,
  leave,
  aboutOf,
}: {
  /** A file was erased, or a list gained a track: read again what is shown. */
  onChanged?: () => void;
  /**
   * What the list picker did, or why a song could not be shared, in words,
   * for a screen with somewhere to say it.
   */
  onAdded?: (message: string) => void;
  /**
   * How an entry that goes to another screen goes there: handed the going,
   * to do once it is ready. For the player, which is a layer over the
   * navigator, and is put away under the page first (`OverPlayer`), or the
   * page arrives underneath it.
   */
  leave?: (go: () => void) => void;
  /** What a track says of itself, for the top of its menu (`MenuHeader` [about]): a podcast episode's summary. */
  aboutOf?: (track: Track) => string | null;
} = {}): {
  /** [takeOut]: an entry that takes it out of the queue or the list it was held in (`TakeOut`). */
  open: (track: Track, hidden?: readonly TrackAction[], takeOut?: TakeOut) => void;
  /** Does what an entry of the menu does, with the menu not having been opened: for a screen with another way to it. */
  run: (action: TrackAction, track: Track) => void;
  /** [favorites]: Favorites offered among the lists, for a selection, which has no heart to press. */
  addToList: (trackIds: string[], options?: { favorites?: boolean }) => void;
  /**
   * Erases files the way the menu's own entry does, queue and all, for a
   * screen that has its own way of choosing them. Answers whether they went.
   * [beforeForgetting] runs once they have, before what was known of them is
   * let go of (see `deleteTracks`).
   */
  erase: (trackIds: string[], beforeForgetting?: () => void) => Promise<boolean>;
  element: ReactNode;
} {
  const router = useRouter();
  const { playNext, addToQueue, playQueue, removeFromQueue } = usePlayerActions();
  const [menu, setMenu] = useState<{ track: Track; hidden?: readonly TrackAction[]; takeOut?: TakeOut } | null>(
    null
  );
  const [addingTo, setAddingTo] = useState<string[] | null>(null);
  const [withFavorites, setWithFavorites] = useState(false);

  /*
    The latest of each, for work that finishes long after it was started: the
    system's own question about a delete can sit on screen for as long as the
    user likes, and the queue may have moved on by the time it is answered.
  */
  const hooks = useRef({ onChanged, onAdded, leave });
  hooks.current = { onChanged, onAdded, leave };
  // Asks how a song goes, where it can go more than one way: see `ShareMenu`.
  const { share, element: sharing } = useShare({ onFailed: onAdded });
  const [onComputer, setOnComputer] = useState<OnComputer | null>(null);
  const [trimming, setTrimming] = useState<Track | null>(null);

  // Stable, because rows are memoised and are handed this directly.
  const open = useCallback(
    (track: Track, hidden?: readonly TrackAction[], takeOut?: TakeOut) => setMenu({ track, hidden, takeOut }),
    []
  );
  const close = useCallback(() => setMenu(null), []);
  // Never with a tape in it, from whichever screen the tracks were chosen on: see `lib/tapes`.
  const addToList = useCallback((trackIds: string[], options?: { favorites?: boolean }) => {
    const songs = withoutTapes(trackIds);
    if (songs.length === 0) return;
    setWithFavorites(options?.favorites === true);
    setAddingTo(songs);
  }, []);
  const closePicker = useCallback(() => setAddingTo(null), []);

  /**
   * Erases files, once the system has asked and been told yes.
   *
   * And takes them out of the queue, wherever they are waiting there. A queue entry
   * is a copy of the track made when it was queued, so the file going leaves
   * it standing: a row that names something the player can no longer open.
   * The playing one included — the row goes and the player moves on, as it
   * does when the cross on that row is pressed.
   *
   * From the far end backwards, so taking one out does not renumber the ones
   * still to go.
   */
  const erase = useCallback(
    async (trackIds: string[], beforeForgetting?: () => void): Promise<boolean> => {
      if (!(await deleteTracks(trackIds, beforeForgetting))) return false;
      hooks.current.onChanged?.();
      const gone = new Set(trackIds);
      const rows = queueNow.get()
        .map((entry, row) => (gone.has(entry.id) ? row : -1))
        .filter((row) => row >= 0)
        .reverse();
      for (const row of rows) await removeFromQueue(row);
      return true;
    },
    [removeFromQueue]
  );

  const run = useCallback(
    (action: TrackAction, track: Track) => {
      // To another screen: at once, or once whatever the menu is in is ready for it.
      const goTo = (go: () => void) => {
        const leave = hooks.current.leave;
        if (leave) leave(go);
        else go();
      };
      setMenu(null);
      // Spelled out rather than built from `action`: a menu entry that is not a
      // route is then a type error here instead of a dead end at the tap.
      // Into the queue: something asked for that has been done, as everywhere a song goes into it (28 Nov).
      if (action === 'playNext') {
        haptic('results', 'confirm');
        void playNext(track);
      }
      else if (action === 'keepListened') {
        void keepListened(track.id).then((kept) => {
          haptic('results', kept ? 'confirm' : 'reject');
          if (kept) hooks.current.onChanged?.();
        });
      }
      else if (action === 'addToQueue') {
        haptic('results', 'confirm');
        void addToQueue(track);
      }
      else if (action === 'playSimilar') void playQueue([track], 0, { similar: true });
      else if (action === 'playOnly') void playQueue([track], 0);
      // Everything of the computer's in a card of its own.
      else if (action === 'computer') setOnComputer({ title: track.title, detail: track.artist || null, cover: track, tracks: [track], tape: isTape(track) });
      else if (action === 'delete') {
        void erase([track.id]).then((gone) => {
          // Files gone from the phone, which nothing brings back: felt with weight (28 Nov, Kayra).
          if (gone) haptic('results', 'heavy');
        });
      }
      else if (action === 'addToPlaylist') {
        setWithFavorites(false);
        setAddingTo([track.id]);
      }
      else if (action === 'share') share([track]);
      else if (action === 'favorite') {
        const on = !isFavorite(track.id);
        setFavorite(track.id, on);
        // A favourite is a switch, as the heart is.
        haptic('results', on ? 'toggleOn' : 'toggleOff');
      }
      else if (action === 'tiles') {
        // The name goes with it. The game shows what it is about to play before
        // the player has been told anything, and the name it should show is the
        // one on the row that was pressed -- tags corrected by hand included.
        goTo(() => router.push({ pathname: '/tiles', params: { track: track.id, title: track.title } }));
      }
      else if (action === 'dj') {
        goTo(() => router.push({ pathname: '/dj', params: { track: track.id } }));
      }
      else if (action === 'trim') setTrimming(track);
      else if (action === 'playFromStart') {
        // Its place forgotten first, so the player puts it on from the top; the one playing is sent there where it is (see `TapeKeeper.marked`).
        void markTape(track.id, false, track.durationSec).then(async () => {
          const playing = (await JukeboxAudio.getStatusAsync().catch(() => null))?.trackId;
          if (playing === track.id) await JukeboxAudio.playAsync();
          else await playQueue([track], 0);
        }).catch((error: unknown) => console.warn('The tape could not be played from its start', error));
      }
      else if (action === 'series' || action === 'tapeFolder') {
        const show = action === 'series' ? seriesOf(track) : null;
        goTo(() => {
          if (show) router.push({ pathname: '/podcast', params: { feed: show.feedUrl } });
          else router.push({ pathname: '/playlist', params: { folder: folderKey(track.folder ?? '') } });
        });
      }
      else if (action === 'tapeDetails') {
        goTo(() => router.push({ pathname: '/tape', params: { trackId: track.id } }));
      }
      else if (action === 'setAside' || action === 'bringBack') {
        // Kept out of Tracks and of shuffling everything, or back: see `library/setAside.ts`.
        setAside('track', track.id, action === 'setAside');
        haptic('results', action === 'setAside' ? 'confirm' : 'toggleOff');
        hooks.current.onChanged?.();
      }
      else if (action === 'asideWith') {
        // Set aside with something else, which is brought back from where everything set aside is.
        goTo(() => router.push('/set-aside'));
      }
      else if (action === 'album') {
        const name = track.album?.trim();
        if (!name) return;
        // With the track, which says which record of the name it is on:
        // whose a record is can take the rest of the library to know.
        goTo(() =>
          router.push({
            pathname: '/playlist',
            params: { album: albumKey(name, track.albumArtist), track: track.id },
          })
        );
      }
      else {
        goTo(() => router.push({ pathname: '/details', params: { trackId: track.id } }));
      }
    },
    [addToQueue, erase, playNext, playQueue, router, share]
  );


  const element = (
    <>
      <TrackMenu
        track={menu?.track ?? null}
        hidden={menu?.hidden}
        about={menu && aboutOf ? aboutOf(menu.track) : null}
        takeOut={menu?.takeOut}
        onSelect={run}
        onClose={close}
      />
      <PlaylistPicker
        visible={addingTo != null}
        trackIds={addingTo ?? []}
        withFavorites={withFavorites}
        onClose={closePicker}
        onAdded={(message) => {
          setAddingTo(null);
          hooks.current.onAdded?.(message);
          // The list on screen may be the one that was just added to.
          hooks.current.onChanged?.();
        }}
      />
      {sharing}
      <TrimCard track={trimming} onClose={() => setTrimming(null)} />
      <OnComputerCard what={onComputer} onClose={() => setOnComputer(null)} />
    </>
  );

  return { open, run, addToList, erase, element };
}
