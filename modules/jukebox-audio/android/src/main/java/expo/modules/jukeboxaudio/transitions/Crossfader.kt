package expo.modules.jukeboxaudio.transitions

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackParameters
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.analytics.AnalyticsListener

/** No transition at all, for a record played plain: see [Crossfader.settings]. */
private val PLAIN_TRANSITIONS = TransitionSettings()

private const val TAG = "JukeboxCrossfade"

/**
 * Overlapping the end of one track with the start of the next, and taking
 * the edge off a pause, a seek and a pressed next or previous.
 *
 * Media3 has no crossfade, and for a long time this made one with a second,
 * throwaway player carrying the tail of the old song while the main player
 * moved on early. Two players are two audio tracks with two clocks, and no
 * amount of reading and correcting made them agree to the sample: the end of
 * a song was heard twice, or a nudge in speed was heard as the music
 * dragging. Since 3 Dec ("Crossfade 2.0", Kayra) there is one player and one
 * output. The next song's opening is decoded ahead (`Prefix.kt`) and mixed
 * into the old one sample by sample in the main player's own chain
 * ([MixInProcessor]), and the player then goes on to the next song gaplessly
 * and carries on from the frame after the last one mixed.
 *
 * What is left to this class is deciding: whether this song crosses into the
 * next and where ([crossfadeStartMs], booked as [Mixing.plan]), and the fades
 * the player's own fader makes when the listener pauses, seeks or presses a
 * button. Everything here runs on the main thread, which is the one the
 * player belongs to.
 */
@OptIn(UnstableApi::class)
class Crossfader(
  private val context: Context,
  private val main: ExoPlayer,
  private val mainFade: FadeGainProvider
) : Player.Listener {
  private val handler = Handler(Looper.getMainLooper())

  /** Told what is booked each time it is worked out, to have the next song's opening ready for it ([PrefixWatch]). */
  internal var onBooked: ((MixPlan?) -> Unit)? = null

  /** As chosen, and none at all while the record is played plain (`PlainPlay`), the choice kept for after. */
  var settings: TransitionSettings = TransitionSettings()
    get() = if (expo.modules.jukeboxaudio.PlainPlay.on) PLAIN_TRANSITIONS else field
    set(value) {
      field = value
      reschedule()
    }

  /**
   * Whether the music is to stop at the end of the track that is playing.
   *
   * The sleep timer's to set. The stopping itself is the player's doing; all
   * this does is keep the crossfade from bringing in a song nobody is meant
   * to hear tonight.
   */
  var stopsHere: Boolean = false
    set(value) {
      if (field == value) return
      field = value
      reschedule()
    }

  // ---- the crossfade at the end of a song ----

  /**
   * Works out whether this song crosses into the next, and where, and books
   * it for the mix. Called on anything that can change the answer -- a new
   * track, a change of the queue, of repeat mode, of the settings -- and set
   * once, to what it comes to: a crossfade booked afresh as itself goes on
   * being mixed, and one no longer booked is called off in the middle.
   */
  fun reschedule() {
    val plan = book()
    if (plan != null && !plan.sameAs(Mixing.plan)) {
      Log.i(TAG, "booked: ${plan.from} into ${plan.to} at ${plan.startUs / 1000} ms, ${plan.lengthUs / 1000} ms")
    }
    Mixing.plan = plan
    onBooked?.invoke(plan)
  }

  private fun book(): MixPlan? {
    /*
      Not out of a tape or into one. A book or an episode runs to its end and
      the next begins on its own, and the next is taken back to where it was
      left the moment it comes on.
    */
    val next = nextItem()
    if (expo.modules.jukeboxaudio.Tapes.isTape(context, main.currentMediaItem) ||
      expo.modules.jukeboxaudio.Tapes.isTape(context, next)) return null

    val duration = main.duration
    val start = crossfadeStartMs(
      settings = settings,
      durationMs = if (duration == C.TIME_UNSET) 0 else duration,
      hasNext = main.hasNextMediaItem(),
      albumOfCurrent = main.currentMediaItem?.mediaMetadata?.albumTitle?.toString(),
      albumOfNext = next?.mediaMetadata?.albumTitle?.toString(),
      repeatOne = main.repeatMode == Player.REPEAT_MODE_ONE,
      stopsHere = stopsHere,
      nextDurationMs = next?.let { Trims.playedMs(context, it) } ?: 0L
    ) ?: return null

    val from = main.currentMediaItem?.mediaId
    val to = next?.mediaId
    // A song into itself is a loop, which the player already joins without a gap.
    if (from.isNullOrEmpty() || to.isNullOrEmpty() || from == to) return null
    return MixPlan(from, to, start * 1000, (duration - start) * 1000, settings.equalPower)
  }

  private fun nextItem(): MediaItem? {
    val index = main.nextMediaItemIndex
    return if (index == C.INDEX_UNSET) null else main.getMediaItemAt(index)
  }

  // ---- what the forwarding player asks ----

  /**
   * A next or previous that was pressed rather than arrived at. Answers
   * whether it was taken care of.
   *
   * On one output a press cannot be crossfaded sample for sample: going to
   * another song is a seek, and a seek throws away what is waiting to be
   * heard. So it is gone to at once and faded in (4 Dec, Kayra's choice of
   * the ways offered), with nothing to wait for; a crossfade being mixed at
   * the time stops with the seek.
   */
  fun skip(toNext: Boolean): Boolean {
    if (!settings.enabled || settings.manualMs <= 0) return false
    if (toNext && !main.hasNextMediaItem()) return false
    if (!toNext && !main.hasPreviousMediaItem()) return false
    if (!main.isPlaying) return false

    if (toNext) main.seekToNextMediaItem() else main.seekToPreviousMediaItem()
    mainFade.fadeIn(settings.manualMs, settings.equalPower)
    Log.i(TAG, "skip ${if (toNext) "on" else "back"}: faded in over ${settings.manualMs} ms")
    return true
  }

  /** A pending pause, held so that pressing play again can call it off. */
  private var pendingPause: Runnable? = null

  /**
   * Fades down and then pauses, rather than stopping where it stands.
   *
   * Answers whether the pause has been taken over. Where it has, the caller
   * must not pause as well — the player has to keep running for as long as the
   * fade does.
   */
  fun pause(): Boolean {
    if (!settings.enabled || settings.pauseMs <= 0) return false
    if (!main.isPlaying) return false
    if (pendingPause != null) return true

    mainFade.fadeOut(settings.pauseMs, settings.equalPower)
    val run = Runnable {
      pendingPause = null
      main.pause()
      // Cleared only once stopped, or the next play would start at silence and
      // stay there.
      mainFade.clear()
    }
    pendingPause = run
    // The fade is a length of music, counted in the track's own samples; the
    // wait for it to finish is a length of time. At half speed the same fade
    // takes twice as long to be heard, and pausing after the plain figure cut
    // it off half way down.
    handler.postDelayed(run, clockMs(settings.pauseMs, main.playbackParameters.speed))
    return true
  }

  /**
   * Fades up on the way in.
   *
   * Answers whether play has been taken over, which happens only when a pause
   * was still fading out: the player never stopped, so starting it again is
   * nothing but calling the pause off.
   */
  fun play(): Boolean {
    val pending = pendingPause
    if (pending != null) {
      handler.removeCallbacks(pending)
      pendingPause = null
      mainFade.fadeIn(settings.pauseMs, settings.equalPower)
      return true
    }

    if (settings.enabled && settings.pauseMs > 0 && !main.isPlaying) {
      mainFade.fadeIn(settings.pauseMs, settings.equalPower)
    }
    return false
  }

  /**
   * Takes the edge off a seek, which otherwise begins mid-waveform and clicks.
   *
   * Afterwards rather than before: fading out first would mean holding the seek
   * back until the fade finished, and a seek bar that answers late is worse
   * than one that answers sharply.
   */
  fun afterSeek() {
    abort()
    if (settings.enabled && settings.seekMs > 0) {
      mainFade.fadeIn(settings.seekMs, settings.equalPower)
    }
    reschedule()
  }

  /** Drops a pause on its way and whatever fade is under way. */
  fun abort() {
    pendingPause?.let { handler.removeCallbacks(it) }
    pendingPause = null
    mainFade.clear()
  }

  fun release() {
    handler.removeCallbacksAndMessages(null)
    Mixing.plan = null
  }

  // ---- keeping up with the player ----

  override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) = reschedule()

  override fun onTimelineChanged(timeline: androidx.media3.common.Timeline, reason: Int) = reschedule()

  override fun onRepeatModeChanged(repeatMode: Int) = reschedule()

  override fun onShuffleModeEnabledChanged(shuffleModeEnabled: Boolean) = reschedule()

  override fun onPlaybackParametersChanged(playbackParameters: PlaybackParameters) = reschedule()

  override fun onPlaybackStateChanged(playbackState: Int) {
    /*
      A track's length is not known the moment it becomes the current one — the
      transition arrives before the media is prepared, and asking then gives
      TIME_UNSET, which means no crossfade is ever booked. By the time the
      player is ready the length is known, so this is where the booking
      actually sticks.
    */
    if (playbackState == Player.STATE_READY) reschedule()
  }
}

/** The running service's crossfader, for the settings to reach it. */
object Crossfades {
  /**
   * The crossfader belonging to the running service, when there is one.
   *
   * The module and the service share a process, so this is a plain reference
   * rather than anything sent across a boundary. Null whenever playback is not
   * up, which is ordinary: settings changed then are read off the disk by
   * whatever service starts next.
   */
  @Volatile private var live: Crossfader? = null

  fun register(crossfader: Crossfader?) {
    live = crossfader
  }

  /** Hands new settings to the running player, on the thread it belongs to. */
  fun apply(settings: TransitionSettings) {
    val crossfader = live ?: return
    Handler(Looper.getMainLooper()).post { crossfader.settings = settings }
  }
}

/**
 * Says when the player's sound ran dry: the phone asked its audio track for
 * more than had been given it, and a gap was heard. Kept in the log beside
 * the crossfades, so that a join heard to stumble can be told from one where
 * the end of the song went short of sound.
 */
@OptIn(UnstableApi::class)
internal class Starved(private val name: String) : AnalyticsListener {
  override fun onAudioUnderrun(eventTime: AnalyticsListener.EventTime, bufferSize: Int, bufferSizeMs: Long, elapsedSinceLastFeedMs: Long) {
    Log.w(TAG, "$name ran dry: buffer $bufferSizeMs ms, last fed $elapsedSinceLastFeedMs ms ago")
  }
}
