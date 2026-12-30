package expo.modules.jukeboxaudio.transitions

import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.Player
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.BaseAudioProcessor
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import android.os.Handler
import android.os.Looper
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.atomic.AtomicInteger
import kotlin.math.roundToInt

/** How long the two sides of a nudge are faded over each other, in milliseconds. */
private const val FADE_MS = 15

/** The furthest back a nudge can go: what is kept of what was played. */
private const val HISTORY_MS = 1_200

/**
 * What is heard moved a little forward or back at once, by an exact number of
 * frames, for playing together with the computer (11 Dec, Kayra: "tek seferde
 * düzgün senkron"). A seek was how it was put right before, and a seek starts
 * the sound over: it lost a third of a second each time, which the next
 * measurement found and the next seek lost again, round and round.
 *
 * Forward, the frames between are left out; back, the last of what was played
 * is played again. Either way the two sides of the join are faded over each
 * other in a few milliseconds, as a splice is, never a silence and never a
 * change of speed (no speed nudges: `Crossfade 2.0`).
 *
 * The frames left out or played twice are told to the sink as the silence
 * skipper's are (see `FadeLastChain`), so the player's position stays the
 * song's own: forward counts up, back counts down.
 */
@OptIn(UnstableApi::class)
internal class NudgeProcessor : BaseAudioProcessor() {
  /** Milliseconds asked for and not yet begun; forward is more than nothing. Added to from any thread. */
  private val asked = AtomicInteger(0)

  /** Frames left out less frames played twice since the stream was last flushed. */
  @Volatile var skipped = 0L
    private set

  // What was last played, round and round, for going back.
  private var history = ShortArray(0)
  private var historyAt = 0
  private var historyFilled = 0

  // Going forward: the old continuation kept to fade out, the frames between dropped, the new one faded in.
  private var tail = ShortArray(0)
  private var fadeLength = 0
  private var keepLeft = 0
  private var dropLeft = 0
  private var fadeLeft = 0

  /** Moves what is heard [ms] forward, or back where it is less than nothing. Added to whatever is still waiting. */
  fun ask(ms: Int) {
    asked.addAndGet(ms)
  }

  override fun onConfigure(inputAudioFormat: AudioProcessor.AudioFormat): AudioProcessor.AudioFormat =
    if (inputAudioFormat.encoding == C.ENCODING_PCM_16BIT) inputAudioFormat else AudioProcessor.AudioFormat.NOT_SET

  private fun framesOf(ms: Int): Int = (ms.toLong() * inputAudioFormat.sampleRate / 1000L).toInt()

  override fun queueInput(inputBuffer: ByteBuffer) {
    if (!inputBuffer.hasRemaining()) return
    val channels = inputAudioFormat.channelCount
    val input = inputBuffer.order(ByteOrder.nativeOrder())
    val frames = input.remaining() / (2 * channels)

    // A new nudge is begun only once the last is done with.
    var back = 0
    if (keepLeft == 0 && dropLeft == 0 && fadeLeft == 0) {
      val ms = asked.getAndSet(0)
      if (ms > 0) beginForward(framesOf(ms), channels)
      // Back no further than what was played is kept, and faded over no more than this buffer holds.
      else if (ms < 0) back = minOf(framesOf(-ms), historyFilled)
    }

    val out = replaceOutputBuffer((frames + back) * 2 * channels).order(ByteOrder.nativeOrder())
    if (back > 0) playAgain(back, input, out, channels)
    while (input.remaining() >= 2 * channels) {
      when {
        keepLeft > 0 -> {
          val at = (fadeLength - keepLeft) * channels
          for (c in 0 until channels) tail[at + c] = input.short
          keepLeft--
        }
        dropLeft > 0 -> {
          input.position(input.position() + 2 * channels)
          dropLeft--
        }
        fadeLeft > 0 -> {
          val k = fadeLength - fadeLeft
          val rising = FadeCurve.gain(true, false, (k + 1).toLong(), (fadeLength + 1).toLong())
          for (c in 0 until channels) {
            val mixed = tail[k * channels + c] * (1f - rising) + input.short * rising
            out.putShort(mixed.roundToInt().coerceIn(-32768, 32767).toShort())
          }
          fadeLeft--
        }
        else -> for (c in 0 until channels) out.putShort(input.short)
      }
    }
    out.flip()
    remember(out, channels)
  }

  /** Forward by [frames]: the next of the old kept to fade out, the rest of them dropped, then the new faded in. */
  private fun beginForward(frames: Int, channels: Int) {
    if (frames <= 0) return
    fadeLength = minOf(framesOf(FADE_MS), frames).coerceAtLeast(1)
    if (tail.size < fadeLength * channels) tail = ShortArray(fadeLength * channels)
    keepLeft = fadeLength
    dropLeft = frames - fadeLength
    fadeLeft = fadeLength
    skipped += frames
  }

  /**
   * Back by [frames]: the last [frames] played are played again, their start
   * faded in over what would have come next, and then what comes next after
   * all, from where it was.
   */
  private fun playAgain(frames: Int, input: ByteBuffer, out: ByteBuffer, channels: Int) {
    val start = input.position()
    val available = input.remaining() / (2 * channels)
    val fade = minOf(framesOf(FADE_MS), frames, available)
    val size = history.size / channels
    val from = historyAt - frames
    for (k in 0 until frames) {
      val at = (((from + k) % size + size) % size) * channels
      if (k < fade) {
        val rising = FadeCurve.gain(true, false, (k + 1).toLong(), (fade + 1).toLong())
        for (c in 0 until channels) {
          val mixed = input.short * (1f - rising) + history[at + c] * rising
          out.putShort(mixed.roundToInt().coerceIn(-32768, 32767).toShort())
        }
      } else {
        for (c in 0 until channels) out.putShort(history[at + c])
      }
    }
    // What would have come next is played in full after all: it was only read to fade out.
    input.position(start)
    skipped -= frames
  }

  /** What went out kept, the last [HISTORY_MS] of it, for going back. */
  private fun remember(out: ByteBuffer, channels: Int) {
    val size = history.size / channels
    if (size == 0) return
    val shorts = out.duplicate().order(ByteOrder.nativeOrder()).asShortBuffer()
    while (shorts.remaining() >= channels) {
      val at = historyAt * channels
      for (c in 0 until channels) history[at + c] = shorts.get()
      historyAt = (historyAt + 1) % size
    }
    historyFilled = minOf(size, historyFilled + out.remaining() / (2 * channels))
  }

  override fun onFlush() {
    skipped = 0L
    keepLeft = 0
    dropLeft = 0
    fadeLeft = 0
    historyAt = 0
    historyFilled = 0
    val size = framesOf(HISTORY_MS) * inputAudioFormat.channelCount
    if (history.size != size) history = ShortArray(size)
  }

  override fun onReset() {
    onFlush()
    asked.set(0)
    history = ShortArray(0)
  }
}

/**
 * The running player's position as it is heard, the nudge in its sound, and
 * the hold on its starts, for playing together and on both devices (see
 * [NudgeProcessor]; docs/sync-protocol.md §7.4). The module and the service
 * share a process, so these are plain references, as [Crossfades] is.
 */
@OptIn(UnstableApi::class)
object Together {
  @Volatile private var player: ExoPlayer? = null
  @Volatile private var nudge: NudgeProcessor? = null
  @Volatile private var session: Player? = null
  @Volatile private var tapeNow: () -> Boolean = { false }

  internal fun register(player: ExoPlayer?, nudge: NudgeProcessor?) {
    this.player = player
    this.nudge = nudge
    if (player == null) {
      session = null
      cancelRelease()
    }
  }

  /** The player the session is given, through which a start held here is let go with its fade; and whether a tape plays. */
  internal fun session(player: Player, tapeNow: () -> Boolean) {
    this.session = player
    this.tapeNow = tapeNow
  }

  /**
   * Where the song is as it is heard, and the wall clock at that same moment,
   * read together on the player's thread: read through the media session and
   * stamped after the answer came back, the two were tens of milliseconds
   * apart, which is all the room there is. With it, where the crossfade into
   * the next song is booked to begin (`fadeAtMs`, null for none) and whether
   * a tape plays. Both places in the file's own time, as the computer is told
   * them: a trimmed song's player counts from where it begins (§5.4). Null
   * with no player.
   */
  fun heard(): Map<String, Any?>? {
    val player = player ?: return null
    val positionMs = player.currentPosition
    val atMs = System.currentTimeMillis()
    val id = player.currentMediaItem?.mediaId
    val startMs = startMs()
    val fadeAt = Mixing.plan?.takeIf { it.from == id }?.let { it.startUs / 1000 + startMs }
    return mapOf(
      "positionMs" to positionMs + startMs,
      "atMs" to atMs,
      "playing" to player.isPlaying,
      "trackId" to id,
      "fadeAtMs" to fadeAt,
      "tape" to tapeNow()
    )
  }

  private fun startMs(): Long = TrimWatches.running?.startMs() ?: 0L

  /** What is heard moved [ms] forward, or back where less than nothing. Whether there was a player to move. */
  fun nudge(ms: Int): Boolean {
    val processor = nudge ?: return false
    processor.ask(ms)
    return true
  }

  // ---- On both devices (§7.4): every start here waits for a moment set with the computer.

  /** Played on both devices: a start, a skip or a seek here is held, and let go at a moment both start at. */
  @Volatile var linked = false
    set(on) {
      field = on
      if (!on) cancelRelease()
    }

  /** Told of a start held, with the song and where it stands: the app sets the moment and lets it go ([releaseAt]). */
  @Volatile var onHeld: ((Map<String, Any?>) -> Unit)? = null

  private val main = Handler(Looper.getMainLooper())
  private var release: Runnable? = null
  private var releasing = false
  private var told = false

  /**
   * A start of the player [raw] (the one the session's player wraps) held,
   * where both devices play: stopped where it stands, at once, and the app
   * told once whatever was asked has been done, so that it is told the song
   * and the place it was asked for. False where nothing is held: not linked,
   * or this is the hold being let go. On the main thread.
   */
  fun holds(raw: Player): Boolean {
    if (!linked || releasing) return false
    cancelRelease()
    raw.playWhenReady = false
    if (!told) {
      told = true
      main.post {
        told = false
        onHeld?.invoke(mapOf("trackId" to raw.currentMediaItem?.mediaId, "positionMs" to raw.currentPosition + startMs()))
      }
    }
    return true
  }

  /** The start held let go at [wallMs] on this phone's wall clock, through the session's player and so with its fade. */
  fun releaseAt(wallMs: Long) {
    main.post {
      cancelRelease()
      val go = Runnable {
        release = null
        releasing = true
        try {
          session?.play()
        } finally {
          releasing = false
        }
      }
      release = go
      main.postDelayed(go, (wallMs - System.currentTimeMillis()).coerceAtLeast(0))
    }
  }

  /** A start set for a moment called off: the computer is not ready for it after all. */
  fun cancelRelease() {
    release?.let { main.removeCallbacks(it) }
    release = null
  }
}
