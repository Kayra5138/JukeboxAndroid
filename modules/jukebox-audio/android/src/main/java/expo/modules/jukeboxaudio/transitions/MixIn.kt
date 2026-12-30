package expo.modules.jukeboxaudio.transitions

import android.util.Log
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.BaseAudioProcessor
import androidx.media3.common.util.UnstableApi
import expo.modules.jukeboxaudio.loudness.Loudness
import expo.modules.jukeboxaudio.loudness.PlayingStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlin.math.sign
import kotlin.math.tanh

private const val TAG = "JukeboxCrossfade"

/**
 * A crossfade booked for the end of the song playing: from [startUs] in song
 * [from], song [to] mixed in over [lengthUs] of the first's own time, both
 * along the curves the settings choose. Set by the crossfader on the main
 * thread, read by [MixInProcessor] on the playback thread.
 */
internal class MixPlan(
  val from: String,
  val to: String,
  val startUs: Long,
  val lengthUs: Long,
  val equalPower: Boolean
) {
  /** The same crossfade, booked again: the crossfader books afresh on anything that might change it, and mostly nothing has. */
  fun sameAs(other: MixPlan?): Boolean =
    other != null && other.from == from && other.to == to && other.startUs == startUs && other.lengthUs == lengthUs
}

/**
 * How many frames more than were mixed are to be dropped at a join, where the
 * song joined is trimmed at its start. A place inside a file is come to a
 * whole coded frame at a time: the opening decoded ahead begins with the first
 * one after it ([prefixUs]), and the player, which goes on into the song
 * without a seek, with the one it falls in ([streamUs]). None for a song
 * played from the start of its file ([startUs] nought), where the two begin
 * with the same frame, and none where they do not say anything sensible.
 */
internal fun joinShift(prefixUs: Long, streamUs: Long, startUs: Long, rate: Int): Int {
  if (startUs <= 0L) return 0
  val apart = prefixUs - streamUs
  return if (apart in 0..MOST_APART_US) ((apart * rate + 500_000L) / 1_000_000L).toInt() else 0
}

/** The longest coded frame there is, and some: further apart, and the two are not of the same place. */
private const val MOST_APART_US = 500_000L

internal object Mixing {
  @Volatile var plan: MixPlan? = null
}

/** How far past its start a crossfade may still be begun: further, and a seek has landed in the middle of it. */
private const val LATE_START_US = 250_000L

/** Where a sum starts to be bent rather than passed as it is: nine tenths of full scale. */
private const val KNEE = 0.9f * 32768f

/** How long a crossfade called off in the middle takes to give the old song back its level and take the new one away. */
private const val CALLED_OFF_MS = 300

/**
 * The crossfade made on one output (3 Dec, Kayra: no change of speed, the
 * recordings lined up exactly; "Crossfade 2.0"). In the main player's chain
 * after the loudness and before the equalizer, so that each song comes in at
 * its own level and the equalizer, the effects and the fades of a pause or of
 * the sleep timer are done once, to what is heard.
 *
 * At the booked place the outgoing song is faded out here and the opening of
 * the next, decoded ahead (see `Prefix.kt`), is added to it sample by sample
 * and faded in. When the outgoing song ends, the player goes on to the next
 * one gaplessly, from its very first frame (checked: the same samples as the
 * opening decoded ahead, from the first frame of the new stream), and the
 * frames of it already mixed in are dropped here, so that it carries on from
 * the frame after the last one heard. There are no clocks to agree and
 * nothing is sped up, slowed or moved.
 */
@OptIn(UnstableApi::class)
internal class MixInProcessor(private val stream: PlayingStream) : BaseAudioProcessor() {
  private var generation = -1L
  private var resets = 0L

  /**
   * Where in its song the next frame in is, counted here: from the first
   * frame of a stream a song begins with, and from where the player said it
   * was for one a seek began. The player's own word for where it is runs
   * ahead of what reaches this by whatever it has read ahead, which began
   * crossfades a quarter of a second early.
   */
  private var frame = 0L
  private var placed = false

  /** The crossfade being mixed, with what it mixes in, or null. */
  private var plan: MixPlan? = null
  private var prefix: Prefix? = null
  private var gainIn = 1f
  private var length = 1
  private var mixed = 0

  /** The plan last begun or given up, so that it is not begun twice. */
  private var done: MixPlan? = null

  /** Called off in the middle: the gains each side had then, and how far back towards the old song alone. */
  private var offFromA = 1f
  private var offFromB = 0f
  private var offLength = 0
  private var off = -1

  /** After the join: frames of the new song still to drop, and its fade in to finish where the old song ended early. */
  private var drop = 0
  private var finishFrom = 1f
  private var finishLength = 0
  private var finished = 0

  private var clipped = 0
  private var ranOut = false

  /**
   * Frames of the new song dropped at the join since the stream was last
   * flushed, told to the sink as Media3's silence skipper tells it its own
   * (see `FadeLastChain`): the player's position is the frames it has played
   * out, and without these it would count the new song from where it was
   * joined rather than from where it is heard, the overlap's length behind
   * for the rest of the song -- the lyrics late, the scope at the player
   * drawing nothing (4 Dec, Kayra).
   */
  @Volatile var skipped = 0L
    private set

  override fun onConfigure(inputAudioFormat: AudioProcessor.AudioFormat): AudioProcessor.AudioFormat =
    if (inputAudioFormat.encoding == C.ENCODING_PCM_16BIT) inputAudioFormat else AudioProcessor.AudioFormat.NOT_SET

  override fun queueInput(inputBuffer: ByteBuffer) {
    if (!inputBuffer.hasRemaining()) return
    val now = stream.generation
    if (now != generation) {
      generation = now
      val seek = stream.resets != resets
      resets = stream.resets
      streamChanged(seek)
    }
    if (!placed) {
      frame = (stream.mediaUs - stream.startUs).coerceAtLeast(0L) * inputAudioFormat.sampleRate / 1_000_000L
      placed = true
    }
    if (plan == null && drop == 0) begin()
    if (plan != null && off < 0 && !plan!!.sameAs(Mixing.plan)) callOff()

    val channels = inputAudioFormat.channelCount
    val input = inputBuffer.order(ByteOrder.nativeOrder())
    val out = replaceOutputBuffer(input.remaining())
    while (input.remaining() >= 2 * channels) {
      if (drop > 0) {
        input.position(input.position() + 2 * channels)
        drop--
        frame++
        skipped++
        continue
      }
      val p = prefix
      when {
        p != null && off >= 0 -> offFrame(input, out, p, channels)
        p != null -> mixFrame(input, out, p, channels)
        finished < finishLength -> {
          val gain = finishFrom + (1f - finishFrom) * finished / finishLength
          for (c in 0 until channels) out.putShort(clip(input.short * gain))
          finished++
        }
        else -> for (c in 0 until channels) out.putShort(input.short)
      }
      frame++
    }
    input.position(input.limit())
    out.flip()
  }

  /** The booked crossfade begun, where its song is playing and its place has come. */
  private fun begin() {
    val booked = Mixing.plan ?: return
    if (booked.sameAs(done)) return
    val rate = inputAudioFormat.sampleRate
    val at = frame * 1_000_000L / rate
    if (stream.id != booked.from || at < booked.startUs) return
    done = booked
    if (at > booked.startUs + LATE_START_US) {
      Log.i(TAG, "not mixed: ${(at - booked.startUs) / 1000} ms past the start (a seek into the overlap)")
      return
    }
    val ready = Prefixes.ready
    if (ready == null || ready.id != booked.to) {
      Log.w(TAG, "not mixed: the opening of ${booked.to} is not decoded yet")
      return
    }
    val format = inputAudioFormat
    if (format.sampleRate != ready.rate || format.channelCount != ready.channels) {
      Log.i(TAG, "not mixed: formats differ, ${format.sampleRate}/${format.channelCount} to ${ready.rate}/${ready.channels}")
      return
    }
    plan = booked
    prefix = ready
    gainIn = Loudness.level(booked.to).gain
    length = (booked.lengthUs * format.sampleRate / 1_000_000L).toInt().coerceAtLeast(1)
    mixed = 0
    off = -1
    clipped = 0
    ranOut = false
    Log.i(TAG, "mixing ${booked.from} into ${booked.to} from ${at / 1000} ms, $length frames, ${ready.frames} decoded, gain in $gainIn")
  }

  private fun mixFrame(input: ByteBuffer, out: ByteBuffer, p: Prefix, channels: Int) {
    val booked = plan!!
    val at = mixed.toLong()
    val whole = length.toLong()
    val outGain = FadeCurve.gain(false, booked.equalPower, at, whole)
    val inGain = FadeCurve.gain(true, booked.equalPower, at, whole) * gainIn
    val base = mixed * channels
    val has = base + channels <= p.samples.size
    if (!has && !ranOut) {
      ranOut = true
      Log.e(TAG, "mixing: the decoded opening ran out at frame $mixed; the rest of the overlap has the old song alone")
    }
    for (c in 0 until channels) {
      val a = input.short * outGain
      val b = if (has) p.samples[base + c] * inGain else 0f
      out.putShort(clip(a + b))
    }
    // Counted while there is something to count, so that the join drops exactly what was heard.
    if (has) mixed++
  }

  /**
   * The crossfade called off in the middle: the queue changed under it, repeat
   * one was turned on, the sleep timer is to stop the music at this song's
   * end. The old song comes back to its level and the new one goes, over a
   * moment, rather than at once with a click.
   */
  private fun callOff() {
    val booked = plan ?: return
    val at = mixed.toLong()
    val whole = length.toLong()
    offFromA = FadeCurve.gain(false, booked.equalPower, at, whole)
    offFromB = FadeCurve.gain(true, booked.equalPower, at, whole) * gainIn
    offLength = (inputAudioFormat.sampleRate * CALLED_OFF_MS / 1000).coerceAtLeast(1)
    off = 0
    Log.i(TAG, "mixing called off at frame $mixed of $length")
  }

  private fun offFrame(input: ByteBuffer, out: ByteBuffer, p: Prefix, channels: Int) {
    val share = off.toFloat() / offLength
    val a = offFromA + (1f - offFromA) * share
    val b = offFromB * (1f - share)
    val base = (mixed + off) * channels
    val has = base + channels <= p.samples.size
    for (c in 0 until channels) {
      val mixedIn = if (has) p.samples[base + c] * b else 0f
      out.putShort(clip(input.short * a + mixedIn))
    }
    off++
    if (off >= offLength) {
      plan = null
      prefix = null
      off = -1
    }
  }

  private fun streamChanged(seek: Boolean) {
    // The song whose opening was decoded is on, and has no more use for it; what is being mixed is held here.
    if (Prefixes.ready?.id == stream.id) Prefixes.ready = null
    // Counted from the start for a song that begins its stream; placed by the player's word after a seek.
    frame = 0L
    placed = !seek
    drop = 0
    finished = 0
    finishLength = 0
    val booked = plan ?: return
    if (!seek && off < 0 && stream.id == booked.to) {
      drop = mixed + joinShift(prefix?.startUs ?: 0L, stream.mediaUs, stream.startUs, inputAudioFormat.sampleRate)
      val at = mixed.toLong()
      val whole = length.toLong()
      finishFrom = FadeCurve.gain(true, booked.equalPower, at, whole)
      finishLength = (length - mixed).coerceAtLeast(0)
      Log.i(TAG, "join: $mixed frames mixed (${mixed * 1000L / inputAudioFormat.sampleRate} ms) and dropped, of $length; $clipped clipped; fade in finished over $finishLength")
      // The opening was mixed in at the level read when the crossfade began; the song goes on at the one in force now.
      val levelled = Loudness.level(booked.to).gain
      if (levelled != gainIn) Log.w(TAG, "join: mixed in at gain $gainIn, goes on at $levelled")
    } else {
      Log.i(TAG, "mixing stopped: ${if (seek) "a seek" else "another song (${stream.id})"}")
    }
    plan = null
    prefix = null
    off = -1
  }

  /** Full scale kept by bending the top tenth over rather than cutting it off, and counted. */
  private fun clip(value: Float): Short {
    // Most of the time nowhere near: as it is, rounded and no more.
    if (abs(value) <= KNEE) return value.roundToInt().toShort()
    clipped++
    val x = value / 32768f
    val bent = sign(x) * (0.9f + 0.1f * tanh((abs(x) - 0.9f) / 0.1f))
    return (bent * 32767f).roundToInt().coerceIn(-32768, 32767).toShort()
  }

  override fun onFlush() {
    skipped = 0L
  }

  override fun onReset() {
    skipped = 0L
    plan = null
    prefix = null
    drop = 0
    finishLength = 0
    finished = 0
    off = -1
    generation = -1L
    placed = false
  }
}
