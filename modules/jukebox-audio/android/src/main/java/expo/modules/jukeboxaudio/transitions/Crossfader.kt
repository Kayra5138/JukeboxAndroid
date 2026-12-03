package expo.modules.jukeboxaudio.transitions

import expo.modules.jukeboxaudio.Buffering
import expo.modules.jukeboxaudio.CallQuiet
import android.content.Context
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackParameters
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.PlayerMessage
import androidx.media3.exoplayer.analytics.AnalyticsListener
import kotlin.math.abs

/** No transition at all, for a record played plain: see [Crossfader.settings]. */
private val PLAIN_TRANSITIONS = TransitionSettings()

/**
 * Overlapping the end of one track with the start of the next.
 *
 * Media3 has no crossfade and cannot have one from a single player: one player
 * is one decoder, and an overlap needs two. The usual answer is two players
 * taking turns, with the queue, the notification and the media session sitting
 * on top of whichever is currently in front — a rewrite of everything, and a
 * new way for playback to break every time one hands over to the other.
 *
 * This does it the other way round, and the difference is the whole design.
 * The real player never stops being the real player: at the crossfade point it
 * simply moves to the next track early, and a **second, throwaway player picks
 * up the tail of the old one** and fades it out underneath. That player has no
 * queue, is not in the session, is never seen by the notification or the
 * widget, and is released a few seconds later.
 *
 * So the only seek into the middle of a track lands on the track that is
 * already on its way out — the one place a splice cannot be heard — and
 * everything that makes playback work carries on undisturbed.
 *
 * The second player is not started at the crossfade point. Started there it
 * takes a tenth or a fifth of a second to make its first sound -- a decoder to
 * open, an audio track to create -- and the main player has by then already
 * let go of the old track, so the overlap opened with a hole exactly as long
 * as that, in the outgoing track at full volume. It is started a couple of
 * seconds early instead, **silent and playing beside the main player**, and
 * put in step with it while nobody can hear the adjustment. At the crossfade
 * point it is already where the main player is, and all that happens is that
 * its volume comes up as the main player moves on.
 *
 * Everything here runs on the main thread, which is the one the player belongs
 * to. The position-accurate triggers arrive on the playback thread and are
 * posted across.
 */
private const val TAG = "JukeboxCrossfade"

@OptIn(UnstableApi::class)
class Crossfader(
  private val context: Context,
  private val main: ExoPlayer,
  private val mainFade: FadeGainProvider,
  /** The session the phone's effects are on, so the tail is coloured the same way. */
  private val audioSessionId: Int
) : Player.Listener {
  /**
   * How long a pressed next or previous waits past the second player's first
   * sound. The music carries on meanwhile, so this and the start itself are
   * how late the button answers: about a third of a second together, which is
   * what can be asked of it. There is no room in that for moving the tail, and
   * there need not be -- it is aimed by what the last start cost.
   */
  private val MANUAL_WARM_MS = 120L

  /** How long the old song takes to pass from the main player to the tail at the swap, and in how many steps. */
  private val SPLICE_MS = 40L
  private val SPLICE_STEPS = 8
  /** How often a paused overlap looks again whether it is playing, to go on counting. */
  private val PAUSED_LOOK_MS = 250L

  /** The least time the second player can be got running in; under it, no overlap. */
  private val LEAST_WARM_MS = 250L

  /** How long after starting the second player its place is first looked at. */
  private val LOOK_AFTER_MS = 200L

  /**
   * How long a player has to have been running, undisturbed, before where it
   * says it is can be believed to the millisecond.
   *
   * A player works its position out from its audio track's clock, and for the
   * first moments after a start, a seek or a change of speed it has only a
   * rough idea of that clock: readings then were seen to wander by twenty to
   * forty milliseconds with nothing having moved. Acting on those put the
   * tail exactly where a wrong reading said it should be. A second, not the
   * half of one it was: the clock's own correction can come later than that,
   * and a reading taken before it is the tail placed by a number and not by
   * what is heard (3 Dec, Kayra: the end of a song heard twice).
   */
  private val SETTLE_MS = 1_000L

  /** And between looks, while it is not yet running or two looks disagree. */
  private val LOOK_AGAIN_MS = 50L

  /**
   * How far out of step is close enough, in milliseconds.
   *
   * A player's position is read from its audio track's clock and worked
   * forward from there, each reading good to ten milliseconds or so; taken
   * several together (`READINGS`) they are good to a few, and anything over
   * that is closed by moving the tail. At twelve, which a
   * single reading could not see past, tails were handed over ten and twenty
   * milliseconds out and heard to.
   */
  private val CLOSE_ENOUGH_MS = 4L

  /**
   * How far out of step a tail can be at the end of a song and still be
   * handed the rest of it, in milliseconds. A single reading at the moment of
   * the swap, good to ten or so either way. Further out than this, the join
   * is heard as the music going back or skipping on; behind by most of a
   * second, the last of the song was heard again (27 Nov, Kayra). Thirty, not
   * the hundred and twenty it was: a song played to its end with no overlap
   * is heard as no fault at all, and the end of one heard twice is (3 Dec,
   * Kayra: the two must line up exactly).
   */
  private val SPLICE_AT_MOST_MS = 30L

  /**
   * How long before the swap the tail is left as it is, in milliseconds on
   * the clock: not moved. A tail moved in the last moments had not settled by
   * the join, and its account of where it was could not yet be believed (3
   * Dec): better a tail found out of step and not handed over (see
   * [SPLICE_AT_MOST_MS]) than one handed over on a reading that was wrong.
   */
  private val STILL_BEFORE_SWAP_MS = 2_500L

  /** How many readings are taken together for one look; see `look`. */
  private val READINGS = 9

  /** How long a tail found in step is left before it is looked at again. */
  private val LOOK_AGAIN_IN_STEP_MS = 400L

  /** At most this many corrections. Past it the storage is the problem, not the aim. */
  private val MOST_CORRECTIONS = 3


  /** When the tail's position can next be believed; nought until it is seen running. */
  private var settledAt = 0L

  /** Slack before the tail is let go, so its last samples are not cut off. */
  private val TAIL_SLACK_MS = 400L

  /** How often and how many times the tail is looked at after the join, for the log. */
  private val TRACE_EVERY_MS = 100L
  private val TRACE_STEPS = 10

  private val handler = Handler(Looper.getMainLooper())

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
   * this does is keep the crossfade from leaving the track before it ends.
   */
  var stopsHere: Boolean = false
    set(value) {
      if (field == value) return
      field = value
      reschedule()
    }

  private var prepareMessage: PlayerMessage? = null
  private var swapMessage: PlayerMessage? = null

  private var tail: ExoPlayer? = null

  /** Whether the next track is under way beside this one, when the main player's clock is not the only one that matters. */
  val mixing: Boolean
    get() = tail != null
  private var tailFade: FadeGainProvider? = null

  /** True from the tail being started, silent, until its volume comes up. */
  private var tailWarm = false

  /** Where in the track the tail was last started from, and so where its fade counts from. */
  private var tailFrom = 0L

  /** The place in the track the main player lets go and the tail is heard. */
  private var tailSwapAt = 0L
  private var tailFadeMs = 0L

  /** Whether the tail is still on its first start, as opposed to a correction. */
  private var tailCold = true
  private var corrections = 0

  /** The last look at how far behind the tail is, to be agreed with before it is believed. */
  private val readings = ArrayList<Long>()

  /** Whether the look in hand is a look again at a tail already in step. */
  private var checking = false

  /** Set while a handover is being set up, so a second one cannot start. */
  private var handingOver = false

  /**
   * Counts handovers, so a callback can tell whether it is still wanted.
   *
   * A manual skip waits for the second player to be ready, and that wait can
   * outlive the thing it was waiting for — the listener presses next again, or
   * pauses, or picks something else out of the queue. Without this the stale
   * wait would come back and skip a track nobody asked to skip.
   */
  private var token = 0L

  // ---- the automatic handover ----

  /**
   * Works out whether this track hands over, and books the two moments it
   * needs: one to get the second player ready, one to make the swap.
   *
   * Called on anything that can change the answer — a new track, a seek, a
   * change of repeat mode, a change of settings.
   */
  fun reschedule() {
    cancelPending()
    if (handingOver) return
    /*
      Not out of a tape or into one. A book or an episode runs to its end and
      the next begins on its own, and the next is taken back to where it was
      left the moment it comes on, which a second player carrying it in from
      its start would only fight.
    */
    if (expo.modules.jukeboxaudio.Tapes.isTape(context, main.currentMediaItem) ||
      expo.modules.jukeboxaudio.Tapes.isTape(context, nextItem())) {
      releaseTail()
      return
    }

    val duration = main.duration
    val start = crossfadeStartMs(
      settings = settings,
      durationMs = if (duration == C.TIME_UNSET) 0 else duration,
      hasNext = main.hasNextMediaItem(),
      albumOfCurrent = main.currentMediaItem?.mediaMetadata?.albumTitle?.toString(),
      albumOfNext = nextItem()?.mediaMetadata?.albumTitle?.toString(),
      repeatOne = main.repeatMode == Player.REPEAT_MODE_ONE,
      stopsHere = stopsHere
    )
    if (start == null) {
      // A tail may already be parked for a handover that has just been called
      // off -- repeat-one switched on in the last second of a track, say. It
      // would otherwise sit there holding a decoder for as long as the loop ran.
      releaseTail()
      return
    }

    val speed = main.playbackParameters.speed
    val now = main.currentPosition

    // Too close to it for a second player to be got running — a seek into the
    // last few seconds, say. Handing over from here would be the old hole
    // again, so this track simply ends the ordinary way.
    if (now >= start - trackMs(LEAST_WARM_MS + Crossfades.coldMs, speed)) {
      if (tailWarm && tailSwapAt != start) releaseTail()
      if (!tailWarm) return
    }

    val index = main.currentMediaItemIndex
    // The trigger is a position in the track, and the tail needs its time on
    // the clock: played fast, the same stretch of track goes by sooner, so the
    // head start is taken further back to match.
    val lead = trackMs(TransitionSettings.PREPARE_MS, speed)

    if (now >= start - lead) {
      /*
        Inside the head start already: a seek to just before the end, or play
        pressed again there. The moment for making the tail ready has gone by,
        and a moment booked in the past is never delivered — which used to
        leave the swap with nothing to carry the old track, and cut it off
        where the overlap should have begun. So the tail is started now, with
        whatever time is left. One already running for this same handover is
        left alone: this is called for many reasons, and most of them change
        nothing about a tail that is on its way.
      */
      val running = tailWarm && tail != null && tailSwapAt == start
      if (!running && !openTail(settings.autoMs, start)) return
    } else {
      releaseTail()
      prepareMessage = post(index, start - lead) { openTail(settings.autoMs, start) }
    }
    swapMessage = post(index, start) { handOver(Direction.NEXT, settings.autoMs, automatic = true) }
  }

  private fun post(index: Int, positionMs: Long, action: () -> Unit): PlayerMessage =
    main.createMessage { _, _ -> handler.post(action) }
      .setPosition(index, positionMs)
      .setDeleteAfterDelivery(true)
      .send()

  private fun cancelPending() {
    runCatching { prepareMessage?.cancel() }
    runCatching { swapMessage?.cancel() }
    prepareMessage = null
    swapMessage = null
  }

  private fun nextItem(): MediaItem? {
    val index = main.nextMediaItemIndex
    return if (index == C.INDEX_UNSET) null else main.getMediaItemAt(index)
  }

  // ---- the tail player ----

  /**
   * Starts a second player on the current track, silent, beside the main one.
   *
   * [swapAtMs] is the place in the track where it will be heard. Its fade is
   * booked for that place now, counted in its own samples from where it
   * starts, so the fade begins on the right sample however long the audio sat
   * in the sink before being heard.
   *
   * It is started a little ahead of the main player, by as long as a start
   * was last seen to take, so that by the time it makes a sound it is where
   * the main player has got to. That is a guess, and [look] checks it.
   *
   * Answers false when there is no room left before [swapAtMs] to do any of
   * this, or the player could not be made.
   */
  private fun openTail(fadeMs: Long, swapAtMs: Long): Boolean {
    releaseTail()

    val item = main.currentMediaItem ?: return false
    val speed = main.playbackParameters.speed
    val from = main.currentPosition + trackMs(Crossfades.coldMs, speed)
    // It has to be running before the place, with a moment to spare.
    if (swapAtMs - from < trackMs(50, speed)) return false

    // Under the same wind-down as the main player, so a track that hands over
    // while a sleep timer is fading does not leave at full volume.
    val fade = FadeGainProvider(mainFade.windDown)
    val player = runCatching {
      // Named, so that the tail is levelled as the track it is the end of and
      // not as the one the main player has by then moved on to.
      ExoPlayer.Builder(context, FadingRenderersFactory(context, fade, item.mediaId.takeIf { it.isNotEmpty() }))
        // Exactly to the place, as the main player is: see [ExactSeeking].
        .setMediaSourceFactory(ExactSeeking.songs(context))
        .setLoadControl(Buffering.loadControl())
        .setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
            .build(),
          /*
            Emphatically not. The main player holds the audio focus for this
            app, and a second one asking for it would either be refused or
            take it away from the player that is still using it.
          */
          /* handleAudioFocus = */ false
        )
        .build()
    }.getOrNull() ?: return false
    player.addAnalyticsListener(Starved("tail"))

    // The same session as the main player, so the bass boost and the other
    // effects of the phone's are on the outgoing track too. A crossfade where
    // one side is coloured and the other is not would be heard as the tone
    // shifting across the join. (The equalizer needs no such care: it is in
    // each player's own chain, and both read the one curve.)
    runCatching { player.audioSessionId = audioSessionId }

    // At the speed and the pitch the track is being heard at. Left at its own
    // defaults the tail would be the same song at a different tempo and key
    // for exactly the length of the overlap, which is the one stretch where
    // both can be heard side by side.
    player.playbackParameters = main.playbackParameters

    // Silent at the audio track, which answers at once, rather than in the
    // fade, which is heard a buffer late. The fade is for the shape of the
    // overlap; this is the switch.
    player.volume = 0f
    fade.fadeOut(fadeMs, settings.equalPower, holdMs = swapAtMs - from)
    player.setMediaItem(item, from)
    player.prepare()
    player.playWhenReady = true

    tail = player
    tailFade = fade
    tailWarm = true
    tailFrom = from
    tailSwapAt = swapAtMs
    tailFadeMs = fadeMs
    tailCold = true
    corrections = 0
    readings.clear()
    checking = false
    settledAt = 0L
    movedAt = SystemClock.elapsedRealtime()
    handler.postDelayed({ look(player) }, LOOK_AFTER_MS)
    return true
  }

  /** When the tail was last started or moved, for the log at the join: a reading taken soon after is the one in doubt. */
  private var movedAt = 0L

  /**
   * Sees how far the silent tail is from the main player, and moves it.
   *
   * Two players cannot be started together: each has its own audio track, and
   * how long one takes to make its first sound is the phone's business. What
   * can be done is to start one, see where it turned out to be, and move it —
   * and since it is silent, moving it costs nothing anybody hears. What a
   * start was seen to cost is remembered, so the next one is aimed better and
   * mostly needs no moving at all.
   *
   * A reading is believed only once the tail is actually running and two
   * readings in a row agree: for its first moments a player's position is
   * worked out from less than it will have shortly, and it jumps.
   */
  private fun look(player: ExoPlayer) {
    if (tail !== player || !tailWarm) return
    val speed = main.playbackParameters.speed
    val left = tailSwapAt - main.currentPosition
    if (left <= 0) return

    val again = { handler.postDelayed({ look(player) }, LOOK_AGAIN_MS) }
    if (!player.isPlaying || player.currentPosition < tailFrom + 30) {
      again()
      return
    }
    // Running, but not for long enough to be believed.
    if (settledAt == 0L) settledAt = SystemClock.elapsedRealtime() + SETTLE_MS
    if (SystemClock.elapsedRealtime() < settledAt) {
      again()
      return
    }

    /*
      Not one reading, nor two that agree, but several in a row, the highest
      and lowest let go and the rest averaged: each is good to ten
      milliseconds or so either way, and acted on one at a time the tail was
      handed over anywhere up to twenty-five out, which is heard. Together
      they are good to a few.
    */
    readings.add(main.currentPosition - player.currentPosition)
    if (readings.size < READINGS) {
      again()
      return
    }
    val kept = readings.sorted().drop(READINGS / 4).dropLast(READINGS / 4)
    readings.clear()
    val behind = kept.sum() / kept.size

    // Remembered on the clock rather than in the track, since it is the
    // phone's time that a start takes, whatever speed the music is at. Half
    // of what was seen, not all of it: a start takes a different time every
    // time, and believing the last one whole swings the next as far the other
    // way. Not learned from a look again at a tail already in step.
    val late = clockMs(behind, speed)
    if (!checking) {
      if (tailCold) Crossfades.coldMs = (Crossfades.coldMs + late / 2).coerceIn(0, 800)
      else Crossfades.warmMs = (Crossfades.warmMs + late / 2).coerceIn(0, 500)
    }
    val how = if (checking) "checked" else if (tailCold) "started" else "moved"
    checking = false
    Log.i(TAG, "tail $how: $behind ms behind, $left ms to go")

    /*
      In step: looked at again, a little later, for as long as there is time
      before the swap to put right what it finds, since a tail in step a few
      seconds before has been seen to have wandered by then.
    */
    if (abs(late) <= CLOSE_ENOUGH_MS) {
      if (clockMs(left, speed) > LOOK_AGAIN_IN_STEP_MS + READINGS * LOOK_AGAIN_MS + 200) {
        checking = true
        handler.postDelayed({ look(player) }, LOOK_AGAIN_IN_STEP_MS)
      }
      return
    }

    // In the last moments, left as it is: see [STILL_BEFORE_SWAP_MS].
    if (clockMs(left, speed) < STILL_BEFORE_SWAP_MS) return
    /*
      Never hurried or held back any more, only moved (3 Dec, Kayra: no
      change of speed). Running an audio track off its speed left its own
      account of where it was behind what it was playing for a while after,
      and a tail lined up by that account was handed over behind.
    */
    if (corrections >= MOST_CORRECTIONS) return
    // No room to move it and see it settle. Left where it is: a little out is
    // better than silent.
    if (clockMs(left, speed) < Crossfades.warmMs + LEAST_WARM_MS) return

    corrections += 1
    tailCold = false
    val to = main.currentPosition + trackMs(Crossfades.warmMs, speed)
    // The fade is booked again from the new start. A seek empties the chain
    // and its count of samples begins again at nought, which the fader takes
    // as its cue to count from there.
    tailFade?.fadeOut(tailFadeMs, settings.equalPower, holdMs = tailSwapAt - to)
    player.seekTo(to)
    movedAt = SystemClock.elapsedRealtime()
    tailFrom = to
    settledAt = 0L
    readings.clear()
    handler.postDelayed({ look(player) }, LOOK_AFTER_MS / 2)
  }

  private fun releaseTail() {
    tail?.let { player ->
      runCatching {
        player.stop()
        player.release()
      }
    }
    tail = null
    tailFade = null
    tailWarm = false
  }

  /**
   * The tail's position against the clock after the join, logged a tenth of a
   * second at a time for a second (3 Dec, Kayra: the end of a song heard
   * twice, with a log that looked like every other join): each line says how
   * far it moved in the time that passed, so a step back or a stall is seen.
   */
  private fun traceTail(player: ExoPlayer, from: Long, at: Long, step: Int) {
    if (step > TRACE_STEPS) return
    handler.postDelayed({
      if (tail !== player) return@postDelayed
      val now = SystemClock.elapsedRealtime()
      val position = player.currentPosition
      Log.i(TAG, "after the join: tail moved ${position - from} ms in ${now - at} ms")
      traceTail(player, position, now, step + 1)
    }, TRACE_EVERY_MS)
  }

  /** Where the sound is going: through Bluetooth, which is a fifth of a second or more late, a wire, or the phone. */
  private fun outputRoute(): String {
    val manager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return "unknown"
    val types = manager.getDevices(AudioManager.GET_DEVICES_OUTPUTS).map { it.type }.toSet()
    return when {
      types.any { it == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP || it == AudioDeviceInfo.TYPE_BLE_HEADSET || it == AudioDeviceInfo.TYPE_BLE_SPEAKER } -> "bluetooth"
      types.any { it == AudioDeviceInfo.TYPE_WIRED_HEADPHONES || it == AudioDeviceInfo.TYPE_WIRED_HEADSET || it == AudioDeviceInfo.TYPE_USB_HEADSET } -> "a wire"
      else -> "the phone"
    }
  }

  private enum class Direction { NEXT, PREVIOUS }

  /**
   * Brings the tail up and moves the real player on.
   *
   * The tail has been playing in silence beside the main player; its volume
   * coming up and the main player letting go are one moment, with the same
   * music on both sides of it.
   *
   * The order matters. The fade-in is set before the move because the move
   * flushes the audio pipeline, and the provider takes the first sample after
   * a flush as the start of its fade — so the new track is already quiet by the
   * time its first sample is heard.
   */
  private fun handOver(direction: Direction, fadeMs: Long, automatic: Boolean) {
    handingOver = true
    val player = tail
    if (player == null) {
      handingOver = false
      // Nothing ready to carry the old track. Better a plain change than a
      // silent gap where the overlap should be.
      move(direction)
      return
    }

    val behind = main.currentPosition - player.currentPosition
    Log.i(
      TAG,
      "handing over ${if (automatic) "at the end" else "on a press"}: tail " +
        "$behind ms behind, " +
        "${if (player.isPlaying) "running" else "not running yet"}, $corrections moved, " +
        "${SystemClock.elapsedRealtime() - movedAt} ms since, out through ${outputRoute()}"
    )
    // Where the tail says it is for a second after, a tenth at a time: a jump in it is the end of the song heard twice.
    if (automatic) traceTail(player, player.currentPosition, SystemClock.elapsedRealtime(), 1)
    /*
      At the end of a song, with a tail not making a sound yet, or out of step
      by more than can be blended: not handed over at all. Not running, it
      would start from where it was opened, before the place, and the end of
      the song be heard again from there; out of step, the music would go
      back or skip on at the join. The song plays to its end on the main
      player instead, and the next follows with no overlap, which is heard as
      no fault at all. A press is a skip, and goes ahead, the overlap cut short
      being what was asked for.
    */
    if (automatic && (!player.isPlaying || abs(clockMs(behind, main.playbackParameters.speed)) > SPLICE_AT_MOST_MS)) {
      Log.w(TAG, "not handed over: the song plays to its end")
      releaseTail()
      handingOver = false
      return
    }
    tailWarm = false
    /*
      The old song passed from the main player to the tail over a few
      hundredths of a second, one turned down as the other comes up, and not
      in one step: the two are within a few milliseconds of each other, and no
      closer can be counted on, and a few milliseconds is the music heard to
      jump at a hard cut, where blended they are not told apart. Each side's
      volume is the audio track's own, which the mixer applies, so the two
      move on the one clock the music is heard by. Only then does the main
      player move on, with nothing of the old song left to cut off.

      In straight lines, the two adding up to one all the way: they are the
      same music, and the curves of a crossfade between two songs, which keep
      their power at one, would make one song a third louder half way.
    */
    val level = CallQuiet.level
    // Dropped or skipped away from meanwhile (see `token`), it stops, the main player at its own level again.
    // A token of its own, so that what was waiting on an earlier one, a press's
    // limit among them, cannot reach the tail of the next handover.
    val mine = ++token
    fun step(at: Int) {
      if (tail !== player || token != mine) {
        main.volume = CallQuiet.level
        return
      }
      val share = at.toFloat() / SPLICE_STEPS
      player.volume = level * share
      if (at < SPLICE_STEPS) {
        main.volume = level * (1f - share)
        handler.postDelayed({ step(at + 1) }, SPLICE_MS / SPLICE_STEPS)
        return
      }
      mainFade.fadeIn(fadeMs, settings.equalPower)
      if (automatic) Crossfades.mark()
      move(direction)
      // Moved on, the main player is the next song's, which its own fade brings in from nothing.
      main.volume = CallQuiet.level
    }
    step(1)

    /*
      The fade is counted in samples of the track, upstream of where the speed
      is applied, so its length is a length of music; this timer is a length of
      time on the clock. At half speed the same fade takes twice as long to be
      heard, and letting the tail go after the plain figure would cut it off
      in the middle. Measured once, at the speed the overlap began at: a speed
      changed during those few seconds leaves it a little out, and no more.
    */
    /*
      Counted only while the music is meant to be playing: paused in the
      overlap, the tail is paused with it, and a clock that went on would let
      it go before the rest of its fade had been heard.
    */
    var left = clockMs(fadeMs, main.playbackParameters.speed) + TAIL_SLACK_MS
    var last = SystemClock.elapsedRealtime()
    val release = object : Runnable {
      override fun run() {
        // Only for the tail this was set for. Skipped away from, and skipped
        // again, the tail by now belongs to a later handover, and letting that
        // one go would cut its fade off in the middle.
        if (tail !== player) return
        val now = SystemClock.elapsedRealtime()
        if (wanted()) left -= now - last
        last = now
        if (left > 0) {
          handler.postDelayed(this, if (wanted()) left else PAUSED_LOOK_MS)
          return
        }
        releaseTail()
        handingOver = false
        reschedule()
      }
    }
    handler.postDelayed(release, left)
  }

  private fun move(direction: Direction) {
    if (direction == Direction.NEXT) main.seekToNextMediaItem() else main.seekToPreviousMediaItem()
  }

  // ---- what the forwarding player asks ----

  /**
   * A next or previous that was pressed rather than arrived at.
   *
   * Answers whether it was taken care of. The tail cannot be got ready in
   * advance here — nobody knew the button was coming — so it is opened now and
   * the swap waits for it, up to a limit short enough not to be felt as lag.
   *
   * A second press while one is being set up abandons the whole thing and
   * reports back false, so holding down next skips at the speed of the button
   * rather than at the speed of the fades.
   */
  fun skip(toNext: Boolean): Boolean {
    if (handingOver) {
      abort()
      return false
    }
    if (!settings.enabled || settings.manualMs <= 0) return false
    if (toNext && !main.hasNextMediaItem()) return false
    if (!toNext && !main.hasPreviousMediaItem()) return false
    if (!main.isPlaying) return false

    val speed = main.playbackParameters.speed
    val swapAt = main.currentPosition + trackMs(MANUAL_WARM_MS + Crossfades.coldMs, speed)
    // So near the end that the track will have finished first. It is left to.
    val duration = main.duration
    if (duration != C.TIME_UNSET && swapAt >= duration - 200) return false

    cancelPending()
    // Claimed before the waiting starts, not when the swap happens: the gap
    // between the two is exactly where a second press lands.
    handingOver = true
    val mine = ++token

    /*
      Nobody knew the button was coming, so the tail is started now and the
      swap booked for a moment on, at a place in the track: by then the tail
      is running. The music carries on
      until then, which is the whole of what the listener waits.
    */
    if (!openTail(settings.manualMs, swapAt)) {
      handingOver = false
      return false
    }

    val direction = if (toNext) Direction.NEXT else Direction.PREVIOUS
    swapMessage = post(main.currentMediaItemIndex, swapAt) {
      if (token == mine) handOver(direction, settings.manualMs, automatic = false)
    }
    // The place may never be reached -- paused on the way there and left. A
    // press that was never answered must not hold the next one up for good.
    handler.postDelayed({ if (token == mine && tailWarm) abort() }, 4_000)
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
    tailFade?.fadeOut(settings.pauseMs, settings.equalPower)

    val run = Runnable {
      pendingPause = null
      main.pause()
      tail?.pause()
      // Cleared only once stopped, or the next play would start at silence and
      // stay there.
      mainFade.clear()
      tailFade?.clear()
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
      tailFade?.fadeIn(settings.pauseMs, settings.equalPower)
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

  /** Drops a handover in progress and everything booked for one. */
  fun abort() {
    // Anything still waiting is now waiting for something that is not going to
    // happen, and checks this before acting.
    token += 1
    cancelPending()
    pendingPause?.let { handler.removeCallbacks(it) }
    pendingPause = null
    releaseTail()
    handingOver = false
    mainFade.clear()
  }

  fun release() {
    handler.removeCallbacksAndMessages(null)
    cancelPending()
    releaseTail()
  }

  // ---- keeping up with the player ----

  override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
    if (!handingOver) reschedule()
  }

  override fun onTimelineChanged(timeline: androidx.media3.common.Timeline, reason: Int) {
    if (!handingOver) reschedule()
  }

  override fun onRepeatModeChanged(repeatMode: Int) = reschedule()

  override fun onPlaybackParametersChanged(playbackParameters: PlaybackParameters) {
    // The tail hears nothing from the session, so it is told by hand, parked
    // or sounding; and the head start it is given depends on the speed.
    runCatching { tail?.playbackParameters = playbackParameters }
    if (!handingOver) reschedule()
  }

  override fun onShuffleModeEnabledChanged(shuffleModeEnabled: Boolean) = reschedule()

  override fun onPlaybackStateChanged(playbackState: Int) {
    /*
      A track's length is not known the moment it becomes the current one — the
      transition arrives before the media is prepared, and asking then gives
      TIME_UNSET, which means no handover is ever booked. By the time the
      player is ready the length is known, so this is where the booking
      actually sticks.
    */
    if (playbackState == Player.STATE_READY && !handingOver) reschedule()
  }

  override fun onIsPlayingChanged(isPlaying: Boolean) {
    /*
      The tail is not in the session and hears nothing about play and pause, so
      it is walked along by hand once a handover is under way: by what was
      asked of the main player, and not by whether it is making a sound. The
      main player's move to the next song is a seek, and for the moment a seek
      spends buffering it is not playing; followed by that, the tail paused the
      old song for those tens of milliseconds at the very moment the overlap
      began, with the new one not yet loud enough to cover it, and that was the
      stutter heard at every crossfade.
    */
    if (handingOver) {
      followMain()
      return
    }
    /*
      Before that it is running in silence towards a place the main player has
      now stopped approaching. Kept, it would arrive alone; so it is let go
      along with what was booked for it, and playing again books the whole
      thing afresh from wherever that is. Not for a moment's buffering, which
      is no stop: let go then, the handover had nothing to carry the old song
      and cut it off.
    */
    if (!isPlaying) {
      if (tailWarm && !wanted()) {
        cancelPending()
        releaseTail()
      }
    } else {
      reschedule()
    }
  }

  override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
    if (handingOver) followMain()
  }

  override fun onPlaybackSuppressionReasonChanged(playbackSuppressionReason: Int) {
    if (handingOver) followMain()
  }

  /** Whether the main player is meant to be playing, buffering or not: asked to, and not held back by anything. */
  private fun wanted(): Boolean =
    main.playWhenReady && main.playbackSuppressionReason == Player.PLAYBACK_SUPPRESSION_REASON_NONE

  private fun followMain() {
    val play = wanted()
    Log.i(TAG, "tail follows the main player: ${if (play) "playing" else "paused"}, state ${main.playbackState}")
    if (play) tail?.play() else tail?.pause()
  }
}

/**
 * A note that one track handed over to the next of its own accord.
 *
 * The history counts a track as finished when the player moved on by itself,
 * and a crossfade moves on with a seek — which is otherwise indistinguishable
 * from the listener pressing next, and would file every crossfaded track as
 * skipped. This is how the two are told apart across the gap between the
 * service that does the handing over and the controller that reports it.
 *
 * Only automatic handovers are marked. Pressing next is a skip whether or not
 * it happens to be dressed in a fade.
 */
object Crossfades {
  /** Beyond this the mark belongs to some earlier transition, not this one. */
  private const val WINDOW_MS = 3_000L

  @Volatile private var at = 0L

  /**
   * The crossfader belonging to the running service, when there is one.
   *
   * The module and the service share a process, so this is a plain reference
   * rather than anything sent across a boundary. Null whenever playback is not
   * up, which is ordinary: settings changed then are read off the disk by
   * whatever service starts next.
   */
  @Volatile private var live: Crossfader? = null

  /**
   * How long a second player was last seen to take to make its first sound,
   * from nothing and after a seek, in milliseconds on the clock.
   *
   * Learned as it goes and kept for the life of the process, so each start is
   * aimed by the one before. The figures to begin with are a mid-range phone's.
   */
  @Volatile var coldMs = 180L
  @Volatile var warmMs = 90L

  fun register(crossfader: Crossfader?) {
    live = crossfader
  }

  /** Hands new settings to the running player, on the thread it belongs to. */
  fun apply(settings: TransitionSettings) {
    val crossfader = live ?: return
    Handler(Looper.getMainLooper()).post { crossfader.settings = settings }
  }

  fun mark() {
    at = SystemClock.elapsedRealtime()
  }

  /** True once per handover, and false for every other way a track can change. */
  @Synchronized
  fun justHandedOver(): Boolean {
    val marked = at
    if (marked == 0L || SystemClock.elapsedRealtime() - marked > WINDOW_MS) return false
    at = 0L
    return true
  }
}

/**
 * Says when a player's sound ran dry: the phone asked its audio track for
 * more than had been given it, and a gap was heard. Kept in the log beside
 * the handovers, so that a join heard to stumble while the two players were
 * in step can be told from one where the end of the song went short of
 * sound (1 Dec, Kayra: the last second of a song stuttering, now and then,
 * with the tail measured in step).
 */
@OptIn(UnstableApi::class)
internal class Starved(private val name: String) : AnalyticsListener {
  override fun onAudioUnderrun(eventTime: AnalyticsListener.EventTime, bufferSize: Int, bufferSizeMs: Long, elapsedSinceLastFeedMs: Long) {
    Log.w(TAG, "$name ran dry: buffer $bufferSizeMs ms, last fed $elapsedSinceLastFeedMs ms ago")
  }
}
