package expo.modules.jukeboxaudio

import android.app.ActivityManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioManager
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.view.KeyEvent
import androidx.annotation.OptIn
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.DefaultMediaNotificationProvider
import androidx.media3.session.MediaLibraryService
import androidx.media3.session.MediaSession
import androidx.media3.session.LibraryResult
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionResult
import com.google.common.collect.ImmutableList
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import com.google.common.util.concurrent.MoreExecutors
import com.google.common.util.concurrent.SettableFuture
import expo.modules.jukeboxaudio.auto.BrowseTree
import expo.modules.jukeboxaudio.loudness.Loudness
import expo.modules.jukeboxaudio.loudness.Normaliser
import expo.modules.jukeboxaudio.sleep.SleepTimer
import expo.modules.jukeboxaudio.sleep.SleepTimers
import expo.modules.jukeboxaudio.transitions.Crossfader
import expo.modules.jukeboxaudio.transitions.Crossfades
import expo.modules.jukeboxaudio.transitions.FadeGainProvider
import expo.modules.jukeboxaudio.transitions.FadingPlayer
import expo.modules.jukeboxaudio.transitions.FadingRenderersFactory
import expo.modules.jukeboxaudio.transitions.Together
import expo.modules.jukeboxaudio.transitions.TransitionStore
import expo.modules.jukeboxaudio.transitions.WindDown
import expo.modules.jukeboxaudio.widget.JukeboxWidget
import expo.modules.jukeboxaudio.widget.NowPlaying
import expo.modules.jukeboxaudio.widget.WidgetCommands
import expo.modules.jukeboxaudio.widget.WidgetShape
import java.util.concurrent.Callable
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

/**
 * How many times one item may be prepared again after a fault before it is
 * taken at its word. Two, because a fault in the audio chain clears on the
 * first retry and a file that cannot be decoded will not clear on any.
 */
private const val MAX_RECOVERY_TRIES = 2

/** How far past where a track last failed it has to have played for a fault to be a new one. */
private const val PLAYED_ON_MS = 5_000L

/**
 * How long a media button is given to bring the service into the foreground by
 * playing before the service does it for itself; see `foregroundOwed`. Well
 * inside the ten seconds Android allows, and long enough that a press which
 * does start the music has always done so first.
 */
private const val FOREGROUND_OWED_AFTER_MS = 2_000L

/** How long the app is kept waiting for its queue to be read back before it is told there was none. */
private const val RESTORE_ANSWER_MS = 5_000L

/** The keys that, pressed with nothing loaded, put the queue back and play it. */
private val STARTS_PLAYING = setOf(
  KeyEvent.KEYCODE_MEDIA_PLAY,
  KeyEvent.KEYCODE_MEDIA_NEXT,
  KeyEvent.KEYCODE_MEDIA_PREVIOUS,
)

/** Not Media3's own notification id, so removing this one leaves that one be. */
private const val FOREGROUND_OWED_ID = 1002

/**
 * How often the place in a track is noted while it plays; see `placeTick`.
 * What a kill mid-track can cost, set against a small write that often.
 */
private const val PLACE_EVERY_MS = 10_000L

/**
 * The mark Media3 puts on the stop key it sends when its notification is
 * swiped away.
 *
 * Not a public constant: it is read out of the library, which is one more
 * reason the media3 version in build.gradle is pinned. If an upgrade renames
 * it, a swipe goes back to stopping the player and no further -- the music
 * still stops, the service is only slower to go.
 */
private const val NOTIFICATION_DISMISSED = "androidx.media3.session.NOTIFICATION_DISMISSED_EVENT_KEY"

/**
 * How long the songs a car's search found are kept for it to come back for;
 * see `lastSearch`. It asks straight after it is told how many there are.
 */
private const val SEARCH_KEPT_MS = 60_000L

/**
 * Asked by the app as it opens onto a player holding nothing -- the app was
 * closed, and the service with it: the queue it was last playing put back,
 * where it was, paused, as a press on the widget or a turn of the car puts it
 * back and plays it. Answered with [RESTORED], whether it was. Only the app's
 * own controller is offered it.
 */
internal const val RESTORE_QUEUE = "expo.modules.jukeboxaudio.RESTORE_QUEUE"
internal const val RESTORED = "restored"

/**
 * A note that the queue was just set by something other than the app.
 *
 * The app keeps its own copy of the queue and edits the two together, which
 * works for as long as it is the only one editing. A car choosing a record, or
 * a press of play putting the saved queue back, sets one here that the app was
 * never shown -- and its screens then go on reading the player's positions off
 * a list the player no longer holds. A changed queue looks the same from the
 * controller's side whoever changed it, so the ones that were not the app's
 * doing are marked on the way in, and the controller passes the news on.
 *
 * The same arrangement as [Crossfades], for the same reason: the service and
 * the module share a process, and this is the gap between them.
 */
object QueueReplaced {
  /** Beyond this the mark belongs to an earlier change, not the one being reported. */
  private const val WINDOW_MS = 3_000L

  @Volatile private var at = 0L

  fun mark() {
    at = android.os.SystemClock.elapsedRealtime()
  }

  /** True once per replacement, and false for every change the app made itself. */
  @Synchronized
  fun justHappened(): Boolean {
    val marked = at
    if (marked == 0L || android.os.SystemClock.elapsedRealtime() - marked > WINDOW_MS) return false
    at = 0L
    return true
  }
}

/**
 * Owns the ExoPlayer instance and publishes it as a media session.
 *
 * Media3 runs this as a foreground service for as long as something is playing,
 * which is the only sanctioned way to keep audio alive in the background. It
 * also builds the media notification, and because the player holds the whole
 * queue the notification gets working next/previous buttons for free — that is
 * the entire reason the queue lives here rather than in JavaScript.
 */
class PlaybackService : MediaLibraryService() {
  private var mediaSession: MediaLibrarySession? = null
  private var crossfader: Crossfader? = null
  private var prefixWatch: expo.modules.jukeboxaudio.transitions.PrefixWatch? = null
  private var sleepTimer: SleepTimer? = null
  private var normaliser: Normaliser? = null
  private var callQuiet: CallQuiet? = null

  private val widgetHandler = Handler(Looper.getMainLooper())

  /**
   * Moves the widgets' progress bars once a second while playing, and only
   * while there are widgets to move: it is started again when one is placed
   * (see [JukeboxWidget.placementChanged]). Drawn beside the player, where
   * the rest of the widgets' drawing is.
   */
  private val widgetTick = object : Runnable {
    override fun run() {
      val player = mediaSession?.player ?: return
      if (!player.isPlaying || !JukeboxWidget.hasWidgets(this@PlaybackService)) return
      // Not at all with the screen off: started again as it comes on (see [screenOn]), and not woken every second for nobody.
      if (!getSystemService(PowerManager::class.java).isInteractive) return
      // Not while the app itself is in front, which the home screen the widgets are on is then not.
      if (!appInFront()) {
        val position = player.currentPosition
        val duration = player.duration
        aside { JukeboxWidget.progress(this@PlaybackService, position, duration) }
      }
      widgetHandler.postDelayed(this, 1000)
    }
  }

  /** Whether one of the app's own screens is on show: its process is then in front, not only playing in the background. */
  private fun appInFront(): Boolean {
    val state = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(state)
    return state.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
  }

  private fun startWidgetTick() {
    widgetHandler.removeCallbacks(widgetTick)
    val player = mediaSession?.player ?: return
    if (player.isPlaying && JukeboxWidget.hasWidgets(this)) widgetHandler.postDelayed(widgetTick, 1000)
  }

  private val widgetsPlaced: () -> Unit = { widgetHandler.post { startWidgetTick() } }

  /** The screen coming on: the widgets' bars moved again, from where the song is now. */
  private val screenOn = object : android.content.BroadcastReceiver() {
    override fun onReceive(context: android.content.Context, intent: Intent) {
      startWidgetTick()
    }
  }

  /**
   * Covers are read out of the audio files themselves, which means opening and
   * parsing them — not something to do on the thread playback is driven from.
   * One thread, so a burst of skips resolves in order and the last one wins.
   */
  private val artworkReader = Executors.newSingleThreadExecutor()

  /**
   * Work for the reader's thread, which nothing there may throw out of: a
   * throw on a thread of an executor ends the process, music and all, and the
   * covers, the queue's record and the library it reads are files and a
   * database any of which can be missing or full. Handed over after the
   * reader has been shut down — the service going as a write was asked for —
   * it is dropped rather than thrown on the main thread.
   */
  private fun aside(work: () -> Unit) {
    runCatching {
      artworkReader.execute {
        try {
          work()
        } catch (failure: Throwable) {
          android.util.Log.w("JukeboxPlayback", "work beside the player failed", failure)
        }
      }
    }
  }

  /**
   * Where a car's questions about the library are answered, and not on the
   * thread playback runs on.
   *
   * Each was answered there, and each is the whole library read from the
   * media store and the copy opened a few times over: on an older phone,
   * long enough for a song to stutter, and a car asks several at once as a
   * tab opens. Media3 takes an answer that comes later as well as one that
   * comes at once. One thread, so they are answered in the order asked, and
   * not the reader of covers' thread, which a skip should not queue behind a
   * car's search.
   */
  private val browseReader = MoreExecutors.listeningDecorator(Executors.newSingleThreadExecutor())

  /** The main thread, as something an answer can be finished on. */
  private val onMain by lazy { androidx.core.content.ContextCompat.getMainExecutor(this) }

  /**
   * [work] on the browsing thread. Asked after that thread was shut down --
   * the service going as a car asked -- it is answered with [fallback].
   */
  private fun <T> browsed(fallback: T, work: () -> T): ListenableFuture<T> =
    runCatching { browseReader.submit(Callable(work)) }.getOrElse { Futures.immediateFuture(fallback) }

  /** The songs the last search found, kept for the car coming back for them: see [SEARCH_KEPT_MS]. */
  private class Search(val query: String, val items: List<MediaItem>, val at: Long)

  private var lastSearch: Search? = null

  /**
   * Keeps the home screen widget in step with playback.
   *
   * The widget is drawn by the launcher from a written-down snapshot, so
   * something has to do the writing, and the player is the only thing that
   * knows. Both events matter and neither implies the other: a track can change
   * while paused, and play/pause moves without the track changing.
   */
  /**
   * Draws the widgets again from what was last written down, beside the
   * player rather than on its thread.
   *
   * A new song's cover is decoded for them, twice over for two sizes, and its
   * colours picked out for the gradient, which on an older phone was a
   * stumble at every change of song. Drawn from what is written down when the
   * drawing starts, so one waiting already draws whatever is asked for after
   * it, and a second is not queued behind it.
   */
  private val widgetsOwed = AtomicBoolean(false)

  /** [redrawWidgets], for what draws the widgets from outside the service: see [JukeboxWidget.redraw]. */
  private val widgetsRedrawn: () -> Unit = { redrawWidgets() }

  private fun redrawWidgets() {
    if (widgetsOwed.getAndSet(true)) return
    aside {
      widgetsOwed.set(false)
      JukeboxWidget.refresh(this)
    }
  }

  /**
   * Writes the queue down when it changes, and not on the thread playback runs
   * on.
   *
   * It used to be saved from `publish`, which fires on every playback event —
   * a play, a pause, a seek, a metadata update. Each one serialised the whole
   * queue, up to two thousand entries, to JSON and wrote it to disk on the main
   * looper: the same thread Media3 and every transport command use. Only a
   * timeline change can alter what is in the queue, so that is the only thing
   * worth writing for.
   *
   * Even so, a shuffle is two or three of those, and turning the queue into
   * JSON was still done here, on the player's thread. Only the items are
   * taken here now, and only the newest waits to be written, as with the
   * place below.
   */
  private val pendingQueue = AtomicReference<QueueStore.Snapshot?>(null)

  private fun saveQueue() {
    val player = mediaSession?.player ?: return
    val snapshot = QueueStore.snapshot(player) ?: return
    if (pendingQueue.getAndSet(snapshot) != null) return
    aside { pendingQueue.getAndSet(null)?.let { QueueStore.save(this, QueueStore.serialise(it)) } }
  }

  /**
   * Writes down where in the queue playback is, which is a different matter
   * from what is in it.
   *
   * The reasoning above was right about the list and wrong about the place:
   * the two were one file, so not writing on a pause or a change of track
   * meant the place was never written at all after the queue was set. A
   * service reclaimed while paused then came back, at a press of play, on
   * whatever track the queue had been started with. The place is a few dozen
   * bytes in a file of its own, so it can be written whenever it moves without
   * bringing the two thousand entries along.
   *
   * Only the newest is kept waiting. Dragging a seek bar is a seek per frame,
   * and the reader of covers shares this thread; there is no use in writing
   * forty places it has already left.
   */
  private val pendingPlace = AtomicReference<String?>(null)

  private fun savePlace() {
    val player = mediaSession?.player ?: return
    val place = QueueStore.place(player)
    if (place.isEmpty()) return
    if (pendingPlace.getAndSet(place) != null) return
    aside { pendingPlace.getAndSet(null)?.let { QueueStore.savePlace(this, it) } }
  }

  /**
   * Notes the place every so often while something is playing.
   *
   * Nothing happens during a track for the events to report, and a process
   * that is killed is not asked first. Without this a kill half an hour into a
   * mix would come back at the start of it; with it, at most this far back.
   */
  private val placeTick = object : Runnable {
    override fun run() {
      val player = mediaSession?.player ?: return
      if (!player.isPlaying) return
      savePlace()
      widgetHandler.postDelayed(this, PLACE_EVERY_MS)
    }
  }

  private val widgetWatcher = object : Player.Listener {
    override fun onEvents(player: Player, events: Player.Events) {
      if (events.contains(Player.EVENT_TIMELINE_CHANGED)) saveQueue()
      // Everything that moves the place by more than playing does: a new
      // track, a seek, a pause, the end of the queue. A changed list is here
      // too, because the place that was noted belonged to the old one.
      if (events.containsAny(Player.EVENT_MEDIA_ITEM_TRANSITION, Player.EVENT_IS_PLAYING_CHANGED,
          Player.EVENT_POSITION_DISCONTINUITY, Player.EVENT_TIMELINE_CHANGED,
          Player.EVENT_PLAYBACK_STATE_CHANGED)) savePlace()
      if (events.contains(Player.EVENT_IS_PLAYING_CHANGED)) {
        widgetHandler.removeCallbacks(placeTick)
        if (player.isPlaying) widgetHandler.postDelayed(placeTick, PLACE_EVERY_MS)
      }
      // A tape after a song, or a song after a tape: the buttons in place of previous and next go with it.
      if (events.containsAny(Player.EVENT_MEDIA_ITEM_TRANSITION, Player.EVENT_TIMELINE_CHANGED)) showTapeButtons()
      // The repeat mode as well, which the larger widgets draw, and which
      // decides whether the queue they list runs round to the start again.
      if (events.containsAny(Player.EVENT_MEDIA_ITEM_TRANSITION, Player.EVENT_IS_PLAYING_CHANGED,
          Player.EVENT_POSITION_DISCONTINUITY, Player.EVENT_TIMELINE_CHANGED,
          Player.EVENT_PLAYBACK_STATE_CHANGED, Player.EVENT_MEDIA_METADATA_CHANGED,
          Player.EVENT_REPEAT_MODE_CHANGED, Player.EVENT_SHUFFLE_MODE_ENABLED_CHANGED)) publish()
    }
  }

  /**
   * Puts the player back on its feet after a fault, here rather than in the app.
   *
   * A playback error leaves the player idle, and this service outlives the app
   * that started it — so a fault that arrives while nothing is on screen has
   * nobody to answer it, and closing the app and opening it again reaches the
   * same wedged player it left behind. From the outside that is an app which
   * has simply stopped making any sound, and the only cure is force-stopping
   * it, which no one should have to know to do.
   *
   * Preparing again rebuilds the renderers, which is what a fault in the audio
   * chain needs; the position is put back so the recovery is heard as a hiccup
   * rather than a track starting over. Bounded, and counted per item, because
   * a file that cannot be decoded at all would otherwise be retried forever —
   * two goes, then it is left alone and reported, which is the existing
   * behaviour for a track that genuinely cannot play.
   */
  private var stallGuard: StallGuard? = null

  /** Where each tape was left, kept and gone back to: see [TapeKeeper]. */
  private var tapeKeeper: TapeKeeper? = null

  /** The chapter of the tape playing, said in place of its artist: see [ChapterLine]. */
  private var chapterLine: ChapterLine? = null

  /** Stops listening to [PlainPlay] as the service goes. */
  private var stopPlain: (() -> Unit)? = null

  /** The player itself, under the wrapper the session is given, for a tape's jumps: see [Tapes.jump]. */
  private var exoPlayer: ExoPlayer? = null

  /** What the buttons set for a tape were last drawn from: see [showTapeButtons]. */
  private var tapeButtonsFor: String? = null

  /**
   * Back and on by a tape's jumps in place of previous and next while a
   * tape plays, and previous and next again for anything else (see
   * [TapeButtons]). Set only when what they are drawn from has changed: a
   * change of track between two songs, or two parts of one book, is not one.
   */
  private fun showTapeButtons() {
    val session = mediaSession ?: return
    val tape = Tapes.isTape(this, session.player.currentMediaItem)
    val state = TapeButtons.stateOf(this, tape)
    if (state == tapeButtonsFor) return
    tapeButtonsFor = state
    runCatching { session.setMediaButtonPreferences(TapeButtons.forPlaying(this, tape)) }
      .onFailure { android.util.Log.w("JukeboxPlayback", "could not set the buttons for a tape", it) }
  }

  private val faultRecovery = object : Player.Listener {
    private var tries = 0
    private var triedFor = -1
    /** Where in the track the last fault was. */
    private var failedAt = 0L
    /** Tracks gone past one after another for faults, so that a queue of nothing playable is not gone round for ever. */
    private var passed = 0

    override fun onPlayerError(error: PlaybackException) {
      val player = mediaSession?.player ?: return
      val at = player.currentPosition.coerceAtLeast(0)

      // Another track, or this one played on well past where it last failed:
      // a new fault, with its tries to come. Being ready again is not enough,
      // or a fault that comes back each time it is would be tried for ever.
      if (player.currentMediaItemIndex != triedFor || at > failedAt + PLAYED_ON_MS) {
        triedFor = player.currentMediaItemIndex
        tries = 0
      }
      failedAt = at
      val wasPlaying = player.playWhenReady
      if (tries >= MAX_RECOVERY_TRIES) {
        // Given up on: on to the next, if it was playing and there is one.
        if (wasPlaying && player.hasNextMediaItem() && passed < player.mediaItemCount) {
          passed += 1
          player.seekToNextMediaItem()
          player.prepare()
          player.playWhenReady = true
        }
        return
      }
      tries += 1

      player.prepare()
      if (at > 0) player.seekTo(at)
      player.playWhenReady = wasPlaying
    }

    override fun onPlaybackStateChanged(state: Int) {
      // Something would play: the run of tracks that would not is over.
      if (state == Player.STATE_READY) passed = 0
    }
  }

  private fun publish() {
    val player = mediaSession?.player ?: return
    val metadata = player.mediaMetadata
    val trackId = player.currentMediaItem?.mediaId
    val before = NowPlaying.read(this)
    val loaded = player.mediaItemCount > 0

    val state = NowPlaying(
      trackId = trackId,
      title = metadata.title?.toString(),
      artist = metadata.artist?.toString(),
      playing = player.isPlaying,
      // Carried over so the cover does not blink away and back on every
      // pause while the same track is loaded.
      artworkPath = before
        .takeIf { it.trackId == trackId }
        ?.artworkPath,
      live = true,
      positionMs = player.currentPosition.coerceAtLeast(0),
      durationMs = player.duration.coerceAtLeast(0),
      /*
        Not taken from a player that holds nothing. That is the player this
        service starts with, before the saved queue is put back, and its
        repeat mode is only the default: written down, it would overwrite the
        one chosen, just before restoreQueueIfEmpty reads it back.
      */
      repeatMode = if (loaded) player.repeatMode else NowPlaying.repeatMode(this),
      upcoming = upcoming(player),
    )

    NowPlaying.write(this, state)
    redrawWidgets()
    startWidgetTick()

    if (trackId != null && state.artworkPath == null) {
      resolveArtwork(trackId, metadata.artworkUri)
    }
  }

  /**
   * The next few songs, for the large widget to list.
   *
   * As many as the widget can ever show, so that the widget, which decides
   * how many it has room for, never has to ask for more. A queue item's
   * title is the one the app gave it, the file's name where the file has no
   * title; nothing better is known here, and the app shows the same.
   */
  private fun upcoming(player: Player): List<NowPlaying.Upcoming> =
    WidgetShape.nextIndices(
      count = player.mediaItemCount,
      current = player.currentMediaItemIndex,
      repeatAll = player.repeatMode == Player.REPEAT_MODE_ALL,
      limit = WidgetShape.MOST_ROWS
    ).map { index ->
      val item = player.getMediaItemAt(index)
      val metadata = item.mediaMetadata
      NowPlaying.Upcoming(
        index = index,
        id = item.mediaId,
        title = metadata.title?.toString() ?: metadata.extras?.getString("jukebox.filename"),
        artist = metadata.artist?.toString()
      )
    }

  /**
   * Finds a cover for the widget, in the order the app's own screens do: the
   * one kept for the track, then the one inside the file, then what a download
   * came with. The widget disagreeing with the player about which cover a song
   * has would be worse than a plain square.
   */
  private fun resolveArtwork(trackId: String, downloaded: Uri?) {
    aside {
      // The cover the app keeps for the track first, as every screen of the
      // app does. It used to arrive here as [downloaded], and no longer does:
      // a queue item's cover is an address for other apps now, not a file.
      val path = expo.modules.jukeboxaudio.auto.LibraryDatabase.cover(this, trackId)
        ?.let { runCatching { Uri.parse(it).path }.getOrNull() }?.takeIf { java.io.File(it).isFile }
        ?: MediaStoreLibrary.embeddedArtwork(this, trackId)
        ?.let { runCatching { Uri.parse(it).path }.getOrNull() }
        ?: downloaded?.takeIf { it.scheme == "file" }?.path?.takeIf { java.io.File(it).isFile }
        ?: expo.modules.jukeboxaudio.downloads.DownloadStore.artwork(this, trackId)?.let { Uri.parse(it).path }
        // None of its own: the record's paper sleeve, as the app shows it.
        ?: runCatching { StandIn.forTrack(this, trackId)?.path }.getOrNull()
        ?: return@aside

      // The track may have moved on while the file was being read; a cover
      // belongs to the track it came from, not to whatever is playing now.
      widgetHandler.post {
        if (mediaSession == null) return@post
        val current = NowPlaying.read(this)
        if (current.trackId != trackId) return@post
        NowPlaying.write(this, current.copy(artworkPath = path,
          positionMs = mediaSession!!.player.currentPosition.coerceAtLeast(0),
          durationMs = mediaSession!!.player.duration.coerceAtLeast(0)))
        redrawWidgets()
      }
    }
  }

  /**
   * The audio session every effect is hung off.
   *
   * Generated here and given to the player rather than read back from it. An
   * id ExoPlayer picks for itself can change when the audio sink is rebuilt —
   * a route change, a format the previous sink could not take — and an
   * equalizer attached to the old one goes on filtering nothing. Choosing it
   * up front makes it a constant for the life of the service, so there is one
   * attach and no listener watching for it to move.
   *
   * setAudioSessionId is @UnstableApi, which is what the opt-in below covers;
   * the media3 version is pinned, which is the containment for that.
   */
  @OptIn(UnstableApi::class)
  override fun onCreate() {
    super.onCreate()
    runCatching { registerReceiver(screenOn, android.content.IntentFilter(Intent.ACTION_SCREEN_ON)) }

    /*
      Let go of the foreground as soon as the music is paused.

      Media3 holds the service in the foreground for ten minutes after a pause,
      and a notification that belongs to a foreground service cannot be swiped
      away. So for ten minutes after pausing, the player in the shade could not
      be got rid of, which is exactly when somebody wants to: they have stopped
      listening. Released at once, it can be swiped the moment it is paused.

      What the ten minutes were buying is a process the system will not reclaim
      while paused. That is given up, and it is safe to, though only because of
      what is written down and when: the queue whenever it changes, and the
      place in it on every pause, seek and change of track and every few
      seconds in between (see savePlace). A pause is therefore on disk before
      the foreground is let go, and a press of play that finds the service gone
      starts it again and puts both back (see onStartCommand).
    */
    setForegroundServiceTimeoutMs(0)

    /*
      No notification for a player that has been stopped.

      Left to itself Media3 keeps one up after a stop unless it was swiped
      away, and it forgets the swipe the moment it hears from a player that
      is not yet idle. A swipe arrives as a pause and then a stop, so the
      pause wiped the mark the swipe had just made, the stop found none, and
      the notification was posted again: one swipe to stop, a second to be
      rid of it. Stopped is stopped; there is nothing for it to offer.
    */
    setShowNotificationForIdlePlayer(SHOW_NOTIFICATION_FOR_IDLE_PLAYER_NEVER)

    val audioSessionId = getSystemService(AudioManager::class.java).generateAudioSessionId()

    /*
      The fader the whole output passes through. Built before the player
      because it has to be inside the player's audio pipeline, which is what
      makes a fade sample-accurate rather than a timer turning the volume down.
    */
    // Read before the sink is built, so a service started by a widget press
    // comes up sounding the way it was left rather than flat.
    expo.modules.jukeboxaudio.effects.Effects.load(this)
    // The same for the equalizer, which is a stage of that pipeline now. The
    // first time after an update this is also where what was set on the
    // phone's own equalizer is carried over; see [EffectsStore.parametric].
    AudioEffects.load(this)

    // The sleep timer's ramp is in the same fader, for the same reason: see
    // [WindDown].
    val windDown = WindDown()
    val fade = FadeGainProvider(windDown)

    val renderers = FadingRenderersFactory(this, fade)
    val player = ExoPlayer.Builder(this, renderers)
      // A song found its way around exactly, as the crossfade's tail finds it: see [ExactSeeking].
      .setMediaSourceFactory(expo.modules.jukeboxaudio.transitions.ExactSeeking.songsNotTapes(this))
      .setLoadControl(Buffering.loadControl())
      .setAudioAttributes(
        CallQuiet.MUSIC,
        // Let ExoPlayer request audio focus so playback ducks for navigation
        // prompts and pauses when another app takes over. The one time it
        // does not ask is a press of play during a call: see [CallQuiet].
        /* handleAudioFocus = */ true
      )
      // Pause when headphones are unplugged instead of blasting the speaker.
      .setHandleAudioBecomingNoisy(true)
      // The processor kept awake while it plays, screen off and all: Media3
      // holds the lock only while playing and lets it go on a pause.
      .setWakeMode(C.WAKE_MODE_LOCAL)
      .build()
      .also { it.audioSessionId = audioSessionId }

    // Before anything is prepared, so the first note out is already shaped the
    // way the user left it rather than a second of flat sound then a jump.
    AudioEffects.attach(this, audioSessionId)

    val transitions = Crossfader(this, player, fade)
    transitions.settings = TransitionStore.read(this)
    player.addListener(transitions)
    // Its sound running dry said in the crossfade's log, beside the handovers: see [Starved].
    player.addAnalyticsListener(expo.modules.jukeboxaudio.transitions.Starved("main"))
    crossfader = transitions
    val trims = expo.modules.jukeboxaudio.transitions.TrimWatch(this, player)
    player.addListener(trims)
    expo.modules.jukeboxaudio.transitions.TrimWatches.running = trims
    // The next song's opening decoded ahead, where it is to be mixed in: see `transitions/Prefix.kt`.
    prefixWatch = expo.modules.jukeboxaudio.transitions.PrefixWatch(this, player).also {
      transitions.onBooked = it::booked
      trims.openings = it
    }
    Crossfades.register(transitions)
    // Played together with the computer, its position read and its sound moved here: see [Together].
    Together.register(player, renderers.nudge)

    /*
      The record played plain while the game is played against it, and as
      chosen again after (see [PlainPlay]): the song stops at its end rather
      than running into the next, no crossfade is waited for, and the
      phone's own effects are let go and taken back. What the audio thread
      hears is asked of [PlainPlay] buffer by buffer and needs no telling.
    */
    player.pauseAtEndOfMediaItems = PlainPlay.on
    stopPlain = PlainPlay.listen { on ->
      Handler(Looper.getMainLooper()).post {
        player.pauseAtEndOfMediaItems = on
        transitions.reschedule()
        AudioEffects.apply(EffectsStore.read(this))
      }
    }

    /*
      The sleep timer, on the player itself and not on the session. Nothing
      that reaches the session has any business with it -- the car, the widget
      and the notification are given no timer to set -- and what it does when
      it fires is a plain pause that all of them see like any other.
    */
    sleepTimer = SleepTimer(player, transitions, windDown, this).also {
      player.addListener(it)
      SleepTimers.register(it)
    }

    /*
      Evening the tracks out, on the player itself for the same reason: it
      has to work for a queue the app never saw, so it watches the one thing
      every queue goes through. It reads its own setting off the disk.
    */
    normaliser = Normaliser(this, player).also {
      player.addListener(it)
      Loudness.register(it)
      it.refresh()
    }

    // The music's speed and pitch as they were left, over the service being made again: see [MusicSpeed].
    MusicSpeed(this, player).also {
      it.restore()
      player.addListener(it)
    }

    /*
      The session is given the wrapper rather than the player. Every transport
      command in the app arrives through the session — from the notification,
      the widget, a headset, the car — so this is the one place that catches
      all of them, and the only place the fades have to be woven in.
    */
    val quiet = CallQuiet(this, player).also { callQuiet = it }
    exoPlayer = player
    val fading = FadingPlayer(
      player,
      transitions,
      quiet,
      tapeJump = { forward -> Tapes.jump(this, player, forward) },
      tapeNow = { Tapes.isTape(this, player.currentMediaItem) },
      chapter = { chapterLine?.titleFor(player.currentMediaItem) },
    )
    Together.session(fading) { Tapes.isTape(this, player.currentMediaItem) }
    mediaSession = MediaLibrarySession.Builder(this, fading, browsing)
      .apply { launchAppIntent()?.let { setSessionActivity(it) } }
      .build()

    player.addListener(widgetWatcher)
    player.addListener(faultRecovery)
    // Playing in name and silent in fact, after the phone froze the app: see [StallGuard].
    stallGuard = StallGuard(player).also { player.addListener(it) }
    tapeKeeper = TapeKeeper(this, player).also { player.addListener(it) }
    chapterLine = ChapterLine(this, player) { fading.chapterChanged() }.also { player.addListener(it) }
    // The jumps changed in the app while a tape plays: its buttons say the new seconds at once.
    Tapes.jumpsChanged = { widgetHandler.post { showTapeButtons() } }
    JukeboxWidget.placementChanged = widgetsPlaced
    JukeboxWidget.redraw = widgetsRedrawn
    showTapeButtons()
    speak()
    Localised.watch(languageChanged)
    publish()
    /*
      Nothing is saved here, and something used to be. The player is empty at
      this point by construction, so what was written was an empty queue over
      the one being kept for exactly this moment -- on the writer's thread, in
      a race with the read in onStartCommand that the read usually won, and
      with the car's "Continue", which comes seconds later, never.
    */
  }

  /**
   * Puts the notification into the app's language.
   *
   * Media3 draws the notification, and reads its words — the name of its
   * channel, what each button is called — from whatever context its provider
   * was built with. Left to make its own it uses the application's, which
   * answers in the phone's language. So it is handed one built on a context
   * that answers in the app's, and handed another whenever that changes.
   *
   * The channel is named here as well as there because the provider only
   * names a channel it has to create; one that exists keeps the name it was
   * given, and creating it again under a new name is how Android renames it.
   */
  @OptIn(UnstableApi::class)
  private fun speak() {
    val words = Localised.context(this)
    runCatching {
      getSystemService(NotificationManager::class.java).createNotificationChannel(
        NotificationChannel(
          DefaultMediaNotificationProvider.DEFAULT_CHANNEL_ID,
          words.getString(R.string.jukebox_playback_channel),
          NotificationManager.IMPORTANCE_LOW
        )
      )
      setMediaNotificationProvider(
        DefaultMediaNotificationProvider.Builder(words)
          .setChannelName(R.string.jukebox_playback_channel)
          .build()
      )
    }.onFailure { android.util.Log.w("JukeboxPlayback", "could not name the notification", it) }
  }

  /**
   * The language was changed while this was running.
   *
   * The notification is drawn again, and a car is told that every node whose
   * words are this side's has changed, which is what makes it ask for them
   * again: it otherwise keeps the tabs as it was first told them for as long
   * as it stays connected. Song titles and the names of records are not
   * words of ours and do not change.
   */
  @OptIn(UnstableApi::class)
  private val languageChanged: () -> Unit = {
    speak()
    // A tape's buttons are named in words, and are named again.
    showTapeButtons()
    mediaSession?.let { session ->
      runCatching { onUpdateNotification(session, false) }
      BrowseTree.SPOKEN.forEach { node ->
        runCatching { session.notifyChildrenChanged(node, Int.MAX_VALUE, null) }
      }
    }
  }

  /**
   * Tapping the notification should reopen the app rather than do nothing.
   *
   * There is no guarantee the app has a launcher entry to reopen — a disabled
   * install or a restricted profile has none — and PendingIntent.getActivity
   * refuses a null intent, which would take service creation down and with it
   * every bit of playback.
   */
  private fun launchAppIntent(): PendingIntent? {
    val intent = packageManager.getLaunchIntentForPackage(packageName) ?: return null
    return PendingIntent.getActivity(
      this,
      0,
      intent,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )
  }

  override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaLibrarySession? =
    mediaSession

  /**
   * Whether a caller is one of the few things that ought to be browsing.
   *
   * This app itself, the system, and the handful of Google surfaces a media
   * app is expected to appear in -- the car, the watch, the assistant, the
   * notification shade, a Bluetooth head unit. Anything else is told no.
   */
  private fun mayBrowse(controller: MediaSession.ControllerInfo): Boolean =
    Callers.mayRead(controller.uid, controller.packageName, android.os.Process.myUid(), packageName)

  /**
   * The library as something that browses it can see.
   *
   * A head unit never draws this app's screens: it asks for a tree and renders
   * that itself, to its own rules about what a driver may be shown. So the
   * whole of car support is answering these three questions, and none of it
   * touches anything the phone displays.
   */
  private val browsing = object : MediaLibrarySession.Callback {
    /**
     * Who is allowed to ask.
     *
     * The service is exported, and has to be: a car cannot bind to something
     * private, and that export is the whole of what makes Android Auto work.
     * But Media3's own answer to a connection, if nobody overrides it, is yes
     * to everyone -- so any installed app, holding no permission whatsoever,
     * could bind here, walk the tree below and read the entire library back,
     * listening history and all. Browsing does not look like a sensitive
     * operation, which is exactly why it was worth closing: what it discloses
     * is what somebody listens to, and that is a more personal thing than a
     * list of filenames looks.
     *
     * A caller's package name is derived from its uid rather than from
     * anything it says about itself, and Android will not install two apps
     * under one name -- so a name on this list is the app that name belongs
     * to. The hole left is a phone where an impostor claimed one of these
     * names before the real app was ever installed, which is a device already
     * in trouble; closing that as well means pinning signing certificates,
     * and those rotate.
     */
    override fun onConnect(
      session: MediaSession,
      controller: MediaSession.ControllerInfo
    ): MediaSession.ConnectionResult =
      if (mayBrowse(controller)) {
        // With the two a tape's buttons send, which nobody could press otherwise: see [TapeButtons].
        MediaSession.ConnectionResult.AcceptedResultBuilder(session)
          .setAvailableSessionCommands(
            MediaSession.ConnectionResult.DEFAULT_SESSION_AND_LIBRARY_COMMANDS.buildUpon()
              .add(TapeButtons.back)
              .add(TapeButtons.forward)
              // And to the app itself, the queue it was last playing put back: see [RESTORE_QUEUE].
              .apply { if (controller.packageName == packageName) add(SessionCommand(RESTORE_QUEUE, Bundle.EMPTY)) }
              .build()
          )
          .build()
      } else {
        android.util.Log.i("JukeboxPlayback", "refused ${controller.packageName}")
        MediaSession.ConnectionResult.reject()
      }

    /**
     * A press of one of a tape's buttons: a jump back or on within it, as a
     * press of previous or next on a tape is. One left over from a moment
     * ago, pressed as a song came on, is the previous or next it stood in
     * for.
     */
    override fun onCustomCommand(
      session: MediaSession,
      controller: MediaSession.ControllerInfo,
      customCommand: SessionCommand,
      args: Bundle
    ): ListenableFuture<SessionResult> {
      if (customCommand.customAction == RESTORE_QUEUE && controller.packageName == packageName) {
        // Read off the main thread, where two thousand songs of JSON held up
        // the app's first frames, and put on the player back on it.
        val answer = SettableFuture.create<SessionResult>()
        fun reply(restored: Boolean) =
          answer.set(SessionResult(SessionResult.RESULT_SUCCESS, Bundle().apply { putBoolean(RESTORED, restored) }))
        if ((mediaSession?.player?.mediaItemCount ?: 0) > 0) {
          reply(false)
        } else {
          aside {
            val saved = QueueStore.load(this@PlaybackService)
            widgetHandler.post { reply(saved != null && restoreQueueIfEmpty(saved)) }
          }
          // The reader gone with the service, the question still has an answer.
          widgetHandler.postDelayed({ if (!answer.isDone) reply(false) }, RESTORE_ANSWER_MS)
        }
        return answer
      }
      val forward = when (customCommand.customAction) {
        TapeButtons.BACK -> false
        TapeButtons.FORWARD -> true
        else -> return super.onCustomCommand(session, controller, customCommand, args)
      }
      val player = exoPlayer
      if (player == null || !Tapes.jump(this@PlaybackService, player, forward)) {
        if (forward) session.player.seekToNext() else session.player.seekToPrevious()
      }
      return Futures.immediateFuture(SessionResult(SessionResult.RESULT_SUCCESS))
    }

    override fun onGetLibraryRoot(
      session: MediaLibrarySession,
      browser: MediaSession.ControllerInfo,
      params: LibraryParams?
    ): ListenableFuture<LibraryResult<MediaItem>> =
      Futures.immediateFuture(
        LibraryResult.ofItem(BrowseTree.rootItem(this@PlaybackService), params)
      )

    override fun onGetChildren(
      session: MediaLibrarySession,
      browser: MediaSession.ControllerInfo,
      parentId: String,
      page: Int,
      pageSize: Int,
      params: LibraryParams?
    ): ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> {
      /*
        A throw in here does not fail one folder, it drops the browser
        connection and the car says the app is not working. The media store
        query is the realistic thrower: a head unit can start this service on a
        boot where the app's own screens never ran, so the audio permission may
        not have been asked for yet. An empty folder is a far better answer than
        a dead connection.
      */
      val node = browsed(emptyList<MediaItem>()) {
        runCatching { BrowseTree.children(this@PlaybackService, parentId) }.getOrElse { emptyList() }
      }
      return Futures.transform(node, { items ->
        // An order was just chosen for a shelf, and the car is still holding the
        // shelf's own tab the way it was. Told, it asks for it again.
        BrowseTree.refreshes(parentId)?.let { tab ->
          runCatching { session.notifyChildrenChanged(tab, Int.MAX_VALUE, null) }
        }
        LibraryResult.ofItemList(ImmutableList.copyOf(items), params)
      }, onMain)
    }

    override fun onGetItem(
      session: MediaLibrarySession,
      browser: MediaSession.ControllerInfo,
      mediaId: String
    ): ListenableFuture<LibraryResult<MediaItem>> {
      // Guarded for the same reason as the children above: the lookup reads the
      // media store, and a throw here would take the whole browser down with it.
      return browsed(LibraryResult.ofError(LibraryResult.RESULT_ERROR_BAD_VALUE)) {
        val (items, index) = runCatching { BrowseTree.resolve(this@PlaybackService, mediaId) }
          .getOrElse { emptyList<MediaItem>() to 0 }
        val found = items.getOrNull(index)
        if (found == null) LibraryResult.ofError(LibraryResult.RESULT_ERROR_BAD_VALUE)
        else LibraryResult.ofItem(found, null)
      }
    }

    /**
     * A car's search, typed or spoken.
     *
     * Asked in two steps because that is how the car asks: it says what it is
     * looking for and is told how many there are, then comes back for them.
     * Answering the first is what puts a search button on the screen at all.
     * A throw is an empty answer here for the same reason as everywhere else
     * in this callback: it would otherwise take the whole connection down.
     *
     * What was found is kept for the second step, which used to search the
     * whole library again for the songs the first had just counted.
     */
    override fun onSearch(
      session: MediaLibrarySession,
      browser: MediaSession.ControllerInfo,
      query: String,
      params: LibraryParams?
    ): ListenableFuture<LibraryResult<Void>> {
      val found = browsed(emptyList<MediaItem>()) {
        runCatching { BrowseTree.search(this@PlaybackService, query) }.getOrElse { emptyList() }
      }
      return Futures.transform(found, { items ->
        lastSearch = Search(query, items, android.os.SystemClock.elapsedRealtime())
        runCatching { session.notifySearchResultChanged(browser, query, items.size, params) }
        LibraryResult.ofVoid()
      }, onMain)
    }

    override fun onGetSearchResult(
      session: MediaLibrarySession,
      browser: MediaSession.ControllerInfo,
      query: String,
      page: Int,
      pageSize: Int,
      params: LibraryParams?
    ): ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> {
      val kept = lastSearch?.takeIf {
        it.query == query && android.os.SystemClock.elapsedRealtime() - it.at < SEARCH_KEPT_MS
      }
      if (kept != null) return Futures.immediateFuture(LibraryResult.ofItemList(ImmutableList.copyOf(kept.items), params))
      return browsed(LibraryResult.ofItemList(ImmutableList.of(), params)) {
        val items = runCatching { BrowseTree.search(this@PlaybackService, query) }.getOrElse { emptyList() }
        LibraryResult.ofItemList(ImmutableList.copyOf(items), params)
      }
    }

    /**
     * Choosing a track in a car queues what it was found in, starting there.
     *
     * What comes back from a head unit is an id and not much else, so the
     * record or list it was chosen from is read back out of that id — which is
     * why it was put there. Playing the one track alone would leave a car with
     * nothing to follow it.
     */
    override fun onSetMediaItems(
      mediaSession: MediaSession,
      controller: MediaSession.ControllerInfo,
      mediaItems: MutableList<MediaItem>,
      startIndex: Int,
      startPositionMs: Long
    ): ListenableFuture<MediaSession.MediaItemsWithStartPosition> {
      val chosen = mediaItems.firstOrNull()?.mediaId
      val asked = MediaSession.MediaItemsWithStartPosition(mediaItems, startIndex, startPositionMs)
      if (mediaItems.size != 1 || chosen == null) return Futures.immediateFuture(asked)

      /*
        "Continue": whatever was playing, from where it was left.

        Answered here and not by the tree, because here is where the queue is.
        A player that still holds one is asked for it as it stands. One that
        was closed since is given the queue that was written down as it
        changed. With neither there is nothing to carry on with, and the tree
        answers with something to play anyway.
      */
      if (chosen == BrowseTree.CONTINUE) {
        val player = mediaSession.player
        if (player.mediaItemCount > 0) {
          val held = List(player.mediaItemCount) { player.getMediaItemAt(it) }
          return Futures.immediateFuture(
            MediaSession.MediaItemsWithStartPosition(
              held, player.currentMediaItemIndex, player.currentPosition.coerceAtLeast(0)
            )
          )
        }
      }

      // The rest reads the library, or the queue from its file, and is answered beside the player.
      return browsed(asked) { chosenFromTree(chosen, mediaItems.first(), asked) }
    }

    /** What a car's choice of [chosen] plays, where the player is not asked for it: see [onSetMediaItems]. */
    private fun chosenFromTree(
      chosen: String,
      item: MediaItem,
      asked: MediaSession.MediaItemsWithStartPosition
    ): MediaSession.MediaItemsWithStartPosition {
      if (chosen == BrowseTree.CONTINUE) {
        runCatching { QueueStore.load(this@PlaybackService) }.getOrNull()?.let { saved ->
          QueueReplaced.mark()
          return MediaSession.MediaItemsWithStartPosition(saved.items, saved.index, saved.positionMs)
        }
      }

      /*
        Asked for by voice: "play such-and-such". It arrives as one item with
        no id and the words that were said, and the best answer is the songs
        those words find, the likeliest first. Said with no words at all it is
        "play some music", which the same tile as above already means.
      */
      val spoken = item.requestMetadata.searchQuery
      if (chosen.isEmpty() && spoken != null) {
        /*
          A tape found first is played as it would be from the tapes, with
          the rest of its show or book after it, from where it was left; songs
          found first are played with the other songs found, and without the
          tapes among them.
        */
        val (found, at) = runCatching {
          if (spoken.isBlank()) BrowseTree.resolve(this@PlaybackService, BrowseTree.CONTINUE).first to 0
          else {
            val all = BrowseTree.search(this@PlaybackService, spoken)
            val first = all.firstOrNull()
            if (first != null && Tapes.isTape(this@PlaybackService, first)) BrowseTree.resolve(this@PlaybackService, first.mediaId)
            else all.filterNot { Tapes.isTape(this@PlaybackService, it) } to 0
          }
        }.getOrElse { emptyList<MediaItem>() to 0 }
        if (found.isNotEmpty()) {
          QueueReplaced.mark()
          return MediaSession.MediaItemsWithStartPosition(found.map(BrowseTree::queued), at, 0)
        }
      }

      /*
        Asked of the tree rather than decided here.

        This used to check the id began with the tree's own prefix for a track,
        which meant two files had to agree about what the tree can answer for.
        They stopped agreeing the moment a row was added that is not a track --
        "shuffle everything" -- and the symptom was the row doing nothing at
        all: an item with no address reached the player, which had nothing to
        open. The tree knows what it can resolve; nothing else needs to.
      */
      val (items, index) = runCatching {
        BrowseTree.resolve(this@PlaybackService, chosen)
      }.getOrElse { emptyList<MediaItem>() to 0 }

      if (items.isEmpty()) return asked
      /*
        Into the queue under the tracks' own ids, not the ones the tree gave
        the car. Those carry the shelf a row was found on, which was needed to
        get this far and is in the way from here on: the widget asked for the
        cover of a track called `t|albums|42` and was told there was none, and
        the app was told that was what had started playing.
      */
      QueueReplaced.mark()
      return MediaSession.MediaItemsWithStartPosition(items.map(BrowseTree::queued), index, 0)
    }
  }

  /**
   * Puts the last queue back when a media button arrives at an empty player.
   *
   * This is what a widget press lands on after the app has been closed: the
   * service is created fresh, with a player holding nothing, and a play command
   * against an empty queue does nothing at all. Loading the saved queue first
   * means the command has something to act on, and the key event that follows
   * starts it.
   *
   * Playing is asked for, and only where the queue had to be put back.
   *
   * It used to be left to the key event, on the grounds that a press of next
   * should not start music that was not playing. That reasoning belonged to a
   * service started with `startService`, which nothing obliged to do anything.
   * The widget now has to start it in the foreground — Android refuses a
   * background start outright — and a service started that way has a few
   * seconds to post its notification or be killed. Playing is what posts it.
   *
   * It is also the better answer. Reaching a widget for next, after the app
   * has been closed, is asking to hear the next thing rather than to silently
   * move a bookmark.
   *
   * Not for a pause, though. The widget draws its button from what was last
   * written down, and a process killed mid-song leaves "playing" written: the
   * press that follows is a pause sent to a service with nothing running, and
   * starting the music in order to stop it again is nobody's idea of pausing.
   *
   * A queue that was already there is untouched, so none of this applies to
   * the ordinary case of a press while the music is running.
   *
   * Playing is not the only way a press can end, and the obligation above
   * does not care how it ends: see [foregroundOwed] for the ones that end
   * with nothing playing.
   */
  @OptIn(UnstableApi::class)
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    /*
      Swiping the notification away closes the music.

      Media3 sends the swipe here as a stop key with a mark on it, and stops
      the player. That is half of closing: the service would live on with
      nothing to do, holding the session open and the widget's controls lit.
      So the service is stopped as well, and a swipe is never taken for a
      press that wants the last queue put back.

      Only stopped, and not with pauseAllPlayersAndStopSelf, which looks like
      the same thing said properly. That one redraws the notification first,
      and it would do it here before Media3 has got round to the stop key: the
      player still looks ready and nothing is marked as swiped, so the
      notification that was just thrown away is posted again, and it took a
      second swipe to be rid of it. There is nothing left for it to pause
      anyway. A notification can only be swiped once the music is paused.
    */
    val dismissed = intent?.getBooleanExtra(NOTIFICATION_DISMISSED, false) == true
    if (dismissed) {
      val result = super.onStartCommand(intent, flags, startId)
      // By this start's number: a widget pressed in the same moment has started it again, and is owed the foreground.
      stopSelf(startId)
      return result
    }

    if (intent?.action == Intent.ACTION_MEDIA_BUTTON) {
      @Suppress("DEPRECATION")
      val key = intent.getParcelableExtra<KeyEvent>(Intent.EXTRA_KEY_EVENT)?.keyCode
      // Play, or a skip, plays. The one button of a headset is play and pause
      // in one, and is left to Media3: started playing here, it would turn
      // that round and pause what it had just put back.
      if (restoreQueueIfEmpty() && key in STARTS_PLAYING) {
        mediaSession?.player?.playWhenReady = true
      }
      oweForeground()
    }
    if (intent?.action in WidgetCommands.ALL) {
      // Done only for this app's own widget: the service is open to every app, for the car.
      if (WidgetCommands.isOurs(this, intent!!)) {
        runCatching { widgetCommand(intent) }
          .onFailure { android.util.Log.w("JukeboxPlayback", "widget command failed", it) }
      } else {
        android.util.Log.w("JukeboxPlayback", "a widget command from somewhere else, ignored")
      }
      // Started in the foreground like a key, and owing the same, whoever started it.
      oweForeground()
    }
    return super.onStartCommand(intent, flags, startId)
  }

  private fun oweForeground() {
    // Not pushed back by a second press: the clock Android is running
    // started at the first.
    if (!widgetHandler.hasCallbacks(foregroundOwed)) {
      widgetHandler.postDelayed(foregroundOwed, FOREGROUND_OWED_AFTER_MS)
    }
  }

  /**
   * What the larger widgets and the shortcut tile ask for; see [WidgetCommands].
   *
   * Each puts the saved queue back first where the player is empty, as a key
   * does, so that a press after the app was closed acts on the queue the
   * widget is showing rather than on nothing. Only jumping to a song and
   * starting a shuffle play; shuffling the queue and changing the repeat mode
   * are not asking to hear anything, and leave a paused player paused.
   */
  private fun widgetCommand(intent: Intent) {
    val player = mediaSession?.player ?: return
    when (intent.action) {
      WidgetCommands.SHUFFLE_QUEUE -> {
        restoreQueueIfEmpty()
        shuffleQueue(player)
      }
      WidgetCommands.REPEAT -> {
        restoreQueueIfEmpty()
        val mode = intent.getIntExtra(WidgetCommands.EXTRA_MODE, -1)
        if (mode in setOf(Player.REPEAT_MODE_OFF, Player.REPEAT_MODE_ONE, Player.REPEAT_MODE_ALL)) {
          player.repeatMode = mode
        }
      }
      WidgetCommands.JUMP -> {
        restoreQueueIfEmpty()
        val id = intent.getStringExtra(WidgetCommands.EXTRA_ID) ?: return
        val asked = intent.getIntExtra(WidgetCommands.EXTRA_INDEX, -1)
        /*
          The row named a song as well as a place. Where the queue has changed
          since it was drawn the place may hold some other song now, and the
          one that was pressed is looked for instead; gone altogether, the
          press does nothing rather than play something nobody chose.
        */
        val index = WidgetCommands.jumpTo(asked, id, player.mediaItemCount) { player.getMediaItemAt(it).mediaId } ?: return
        player.seekTo(index, 0L)
        player.playWhenReady = true
      }
      WidgetCommands.SHELF -> {
        val shelf = intent.getStringExtra(WidgetCommands.EXTRA_SHELF)
          ?.takeIf { it == BrowseTree.SHUFFLE || it == BrowseTree.SHUFFLE_RECENT } ?: return
        playFromTree(shelf)
      }
    }
  }

  /**
   * Replaces the queue with what the car's tree plays for [mediaId], and
   * plays it.
   *
   * The library is read off the playback thread, as covers are: it is the
   * whole of it, from the app's database. The few hundred milliseconds that
   * can take are well inside the time the foreground start allows, and
   * foregroundOwed pays it anyway if they are not.
   */
  private fun playFromTree(mediaId: String) {
    treePending = true
    // A thread of its own rather than the reader's, where it could wait
    // behind a run of covers past the moment the foreground is owed.
    Thread({
      val (items, index) = runCatching { BrowseTree.resolve(this, mediaId) }
        .getOrElse { emptyList<MediaItem>() to 0 }
      val queued = items.map(BrowseTree::queued)
      widgetHandler.post {
        treePending = false
        if (queued.isEmpty()) return@post
        val target = mediaSession?.player ?: return@post
        // Not the app's doing, so the app is told to read the queue again,
        // as it is when a car chooses something.
        QueueReplaced.mark()
        target.setMediaItems(queued, index, 0L)
        target.prepare()
        target.playWhenReady = true
      }
    }, "jukebox-widget-play").start()
  }

  /** A widget's shelf or tape being read, which will start the music once it is. */
  @Volatile private var treePending = false
  /** Whether the foreground owed has been put off once already for [treePending]. */
  private var owedPutOff = false

  /**
   * Shuffles the queue as the player's button does, keeping the song that
   * is playing where it is and playing on.
   *
   * The same moves as `PlayerController.shuffleQueue`, in the order the app
   * deals a shuffle in, so that one artist does not come round twice in a
   * row: worked out here (`SpreadShuffle`, as the car has it), since no
   * JavaScript need be running for a widget to be pressed. It was a plain
   * shuffle, and the same artist came back to back from the widget as it
   * did not from the app.
   *
   * The app has not seen this queue, so it is marked as replaced and the app
   * reads it back, as it does for a car's.
   */
  private fun shuffleQueue(player: Player) {
    val count = player.mediaItemCount
    val current = player.currentMediaItemIndex
    if (count < 3 || current !in 0 until count) return
    val rest = expo.modules.jukeboxaudio.auto.SpreadShuffle.shuffled((0 until count).filter { it != current }.map { player.getMediaItemAt(it) }) {
      expo.modules.jukeboxaudio.auto.SpreadShuffle.artistKey(it.mediaMetadata.artist?.toString())
    }
    QueueReplaced.mark()
    // After the current item, then before it — in that order, so the second
    // removal is the only one that shifts the index being kept.
    if (current + 1 < count) player.removeMediaItems(current + 1, count)
    if (current > 0) player.removeMediaItems(0, current)
    player.addMediaItems(rest)
  }

  /**
   * Keeps the promise a foreground start makes, where playing has not kept it.
   *
   * A media button reaches this service through `startForegroundService` --
   * from the widget always, and from a headset when nothing is running -- and
   * Android then expects `startForeground` within ten seconds or kills the
   * whole process, music and app and all. Media3 only goes into the foreground
   * for a player that is playing, and with the timeout above set to nothing it
   * leaves again the moment one is paused. So every press that does not end in
   * music was a crash on a ten second fuse: next or previous while paused, any
   * key with no queue to put back, a pause sent to a service that had gone.
   *
   * Checked a moment after the press rather than at it, and that is on
   * purpose. A press that does start the music is left exactly as it was,
   * which is the path that has always worked; this only acts where nothing
   * else is going to. What it does there is the least that counts: into the
   * foreground behind a notification of its own and straight back out, taking
   * that notification with it. Android holds a plain notification back for
   * some seconds before drawing it, so this one is gone before it is seen.
   * Media3's own, which may be sitting in the shade for the paused player, has
   * a different id and is not touched.
   *
   * Guarded because the allowance is the system's to give. A press that came
   * by an ordinary start owes nothing and may not be permitted this either;
   * refused, it has lost nothing.
   */
  @OptIn(UnstableApi::class)
  private val foregroundOwed: Runnable = Runnable {
    // In the foreground already, which is to say playing. Nothing is owed.
    if (mediaSession == null || isPlaybackOngoing) {
      owedPutOff = false
      return@Runnable
    }
    /*
      A shelf still being read is about to play, and playing brings the
      service into the foreground as Android wants. Paid now, and let go
      again, it could not be brought back from the background when the music
      did start; so it waits once more, well inside Android's limit.
    */
    if (treePending && !owedPutOff) {
      owedPutOff = true
      widgetHandler.postDelayed(foregroundOwed, FOREGROUND_OWED_AFTER_MS)
      return@Runnable
    }
    owedPutOff = false
    runCatching {
      // Media3's channel, made here in case this arrives before it has had a
      // notification of its own to make it for. A second one would be a second
      // row in the app's settings for something nobody is meant to see.
      val channel = DefaultMediaNotificationProvider.DEFAULT_CHANNEL_ID
      getSystemService(NotificationManager::class.java).createNotificationChannel(
        NotificationChannel(
          channel,
          Localised.text(this, R.string.jukebox_playback_channel),
          NotificationManager.IMPORTANCE_LOW
        )
      )
      startForeground(
        FOREGROUND_OWED_ID,
        Notification.Builder(this, channel)
          .setSmallIcon(androidx.media3.session.R.drawable.media3_notification_small_icon)
          .setContentTitle(applicationInfo.loadLabel(packageManager))
          .build(),
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
      )
      stopForeground(STOP_FOREGROUND_REMOVE)
    }.onFailure { android.util.Log.w("JukeboxPlayback", "could not answer a foreground start", it) }
  }

  /** True when there was nothing loaded and the last queue was put back. */
  private fun restoreQueueIfEmpty(read: QueueStore.Saved? = null): Boolean {
    val player = mediaSession?.player ?: return false
    if (player.mediaItemCount > 0) return false

    val saved = read ?: QueueStore.load(this) ?: return false
    QueueReplaced.mark()
    player.setMediaItems(saved.items, saved.index, saved.positionMs)
    /*
      The repeat mode with it. A fresh player repeats nothing, and the app
      sets the chosen mode only when it is opened; a queue put back by a
      press on the widget with repeat-one chosen would otherwise play on past
      the song it was meant to be repeating.
    */
    player.repeatMode = NowPlaying.repeatMode(this)
    player.prepare()
    return true
  }

  /**
   * Swiping the app away should not leave a dead notification behind, but it
   * should not stop music that is still playing either.
   *
   * super is deliberately not called. MediaSessionService's implementation
   * keeps playback only when `isPlaying()` is true, and `isPlaying()` is
   * narrower than the intent here: it also demands STATE_READY and no
   * suppression. A phone call holding transient audio focus leaves
   * playWhenReady true with playback suppressed, and the buffering window after
   * a skip is not READY, so in both cases super would pause every player and
   * stopSelf before this method ever got to look — losing the queue for music
   * that was supposed to come back. The guard below is the same policy, only
   * more permissive.
   *
   * The teardown is still Media3's. Doing it by hand looked simpler and was
   * wrong twice: stopForeground is ignored once Media3 has already detached
   * the notification, and stopSelf cannot destroy a service the app's own
   * MediaController still holds bound — so a pending user-engaged timeout
   * would survive and repost the notification for a service we believed we had
   * stopped. pauseAllPlayersAndStopSelf cancels that timeout as part of its
   * work.
   *
   * That method is @UnstableApi, which is why the opt-in is here. The risk it
   * warns about — the contract changing under us — is the same risk the pinned
   * media3 version in build.gradle already exists to contain.
   */
  @OptIn(UnstableApi::class)
  override fun onTaskRemoved(rootIntent: Intent?) {
    val player = mediaSession?.player
    // Meant to play, and with something to: a queue played to its end, or
    // stopped by a fault, has nothing more coming out of it to keep going for.
    val stopped = player?.playbackState == Player.STATE_ENDED || player?.playbackState == Player.STATE_IDLE
    if (player != null && player.playWhenReady && player.mediaItemCount > 0 && !stopped) return

    pauseAllPlayersAndStopSelf()
  }

  override fun onDestroy() {
    stopPlain?.invoke()
    stopPlain = null
    runCatching { unregisterReceiver(screenOn) }
    // Written before the player goes, so the widget stops offering controls for
    // a service that is about to stop existing.
    widgetHandler.removeCallbacksAndMessages(null)
    stallGuard?.release()
    // Where a tape was, as the service stops: the last few seconds since it was last written down.
    tapeKeeper?.saveCurrent()
    tapeKeeper?.release()
    tapeKeeper = null
    chapterLine?.release()
    chapterLine = null
    Tapes.jumpsChanged = null
    if (JukeboxWidget.placementChanged === widgetsPlaced) JukeboxWidget.placementChanged = null
    exoPlayer = null
    // The last word on where playback was. The writer is shut down below, and
    // shutting it down lets what it has already been given finish.
    savePlace()
    mediaSession?.player?.let { player ->
      NowPlaying.write(this, NowPlaying.read(this).copy(positionMs = player.currentPosition.coerceAtLeast(0),
        durationMs = player.duration.coerceAtLeast(0)))
    }
    NowPlaying.markStopped(this)
    // In line with the drawings already handed aside, and before the reader is shut down below, which lets it
    // finish what it has: drawn here and now, one of those could still come after it and say it was playing.
    redrawWidgets()
    if (JukeboxWidget.redraw === widgetsRedrawn) JukeboxWidget.redraw = null
    Localised.unwatch(languageChanged)

    // Both let go before the player: the effects hold a native handle on that
    // player's session, and the crossfader may be holding a second player of
    // its own that nothing else knows about.
    // The timer first of the three, because it speaks to the other two.
    callQuiet?.release()
    callQuiet = null
    SleepTimers.register(null)
    sleepTimer?.release()
    sleepTimer = null
    Crossfades.register(null)
    Together.register(null, null)
    crossfader?.release()
    prefixWatch?.release()
    expo.modules.jukeboxaudio.transitions.TrimWatches.running = null
    crossfader = null
    Loudness.register(null)
    normaliser?.release()
    normaliser = null
    AudioEffects.release()

    artworkReader.shutdown()
    browseReader.shutdown()
    mediaSession?.run {
      player.removeListener(widgetWatcher)
      player.release()
      release()
    }
    mediaSession = null
    super.onDestroy()
  }
}
