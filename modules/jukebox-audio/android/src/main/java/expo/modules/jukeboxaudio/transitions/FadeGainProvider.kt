package expo.modules.jukeboxaudio.transitions

import androidx.media3.common.audio.GainProcessor

/**
 * A fade that can be changed while the audio is running.
 *
 * Media3 ships [DefaultGainProvider], which takes its whole plan at
 * construction — right for a fade known before playback starts, no use for one
 * decided by a finger on a button. This holds a plan that can be swapped at any
 * moment, and the audio thread picks it up on the next buffer.
 *
 * The curves themselves are still Media3's. Equal power is the one that matters
 * for a crossfade: two tracks each at half amplitude are not half as loud
 * together, they are louder, and a linear pair sags in the middle where a
 * square-root pair holds steady.
 */
class FadeGainProvider(
  /**
   * The sleep timer's ramp, which everything below is multiplied by.
   *
   * Not one of the plans, because a plan is replaced by the next one and this
   * has to outlast them; see [WindDown]. Null for a fader nothing winds down.
   */
  val windDown: WindDown? = null
) : GainProcessor.GainProvider {
  enum class Shape { UNITY, IN, OUT }

  private data class Plan(
    val generation: Long,
    val shape: Shape,
    val durationMs: Long,
    val equalPower: Boolean
  )

  @Volatile private var plan = Plan(0, Shape.UNITY, 0, true)

  /*
    Touched only from the audio thread, which is the only thread that calls
    either method below. The plan crosses over as a single volatile reference,
    so a half-written plan can never be read.
  */
  private var appliedGeneration = -1L
  private var anchor = 0L

  /** The furthest position asked about, which only a flush takes the next one back from. */
  private var last = 0L

  /** The seeks there had been when the plan was taken up, or last started over. */
  private var seeksThen = 0L

  private var nextGeneration = 1L

  /** How many seeks there have been, by [PlayingStream.resets]: set where the chain is put together. */
  internal var seeks: () -> Long = { 0L }

  /** Ramp up from silence over [durationMs], then stay there. */
  @Synchronized
  fun fadeIn(durationMs: Long, equalPower: Boolean) {
    plan = Plan(nextGeneration++, Shape.IN, durationMs.coerceAtLeast(1), equalPower)
  }

  /** Ramp down to silence over [durationMs], and stay silent afterwards. */
  @Synchronized
  fun fadeOut(durationMs: Long, equalPower: Boolean) {
    plan = Plan(nextGeneration++, Shape.OUT, durationMs.coerceAtLeast(1), equalPower)
  }

  /** Stop interfering. */
  @Synchronized
  fun clear() {
    plan = Plan(nextGeneration++, Shape.UNITY, 0, true)
  }

  /**
   * Where a fade counts from.
   *
   * The first buffer to see a new plan fixes its origin, rather than the plan
   * naming a position: a plan written in absolute positions would be measuring
   * against a clock it does not control. Anchoring on arrival means "from
   * here", which is what every caller actually wants.
   *
   * A position that goes backwards means the sink has flushed the chain and
   * counts from nought again: within an unbroken stream these positions only
   * climb. What that means for a fade depends on why it was flushed. At a
   * seek the music starts over somewhere else, and a fade still under way
   * starts over with it. At a gapless join, or a change of speed, the music
   * runs straight on and so does the fade, from as far as it had got.
   *
   * A fade that has run its course stays run, whichever it was. Nothing
   * clears a plan once it is finished, and starting it over at every flush
   * made the last fade in again at every join from then on: the new song,
   * just carried over from the crossfade, dropped to silence and came up a
   * second time (22 Dec, Kayra).
   */
  override fun getGainFactorAtSamplePosition(samplePosition: Long, sampleRate: Int): Float {
    val planned = plannedGain(samplePosition, sampleRate)
    val ceiling = windDown ?: return planned
    return planned * ceiling.gain()
  }

  private fun plannedGain(samplePosition: Long, sampleRate: Int): Float {
    val current = plan
    val index = indexIn(current, samplePosition, sampleRate)
    val length = samples(current.durationMs, sampleRate)
    return when (current.shape) {
      Shape.UNITY -> 1f
      Shape.IN -> if (index >= length) 1f else FadeCurve.gain(true, current.equalPower, index, length)
      Shape.OUT -> if (index >= length) 0f else FadeCurve.gain(false, current.equalPower, index, length)
    }
  }

  /**
   * How many samples into [current] a position is; see
   * [getGainFactorAtSamplePosition] for where it counts from. Asked by both
   * methods the processor calls: it asks first how long nothing needs doing,
   * and an answer reckoned from the plan before this one had a new fade in
   * taken for finished, never made, and left to be made at the next join.
   */
  private fun indexIn(current: Plan, samplePosition: Long, sampleRate: Int): Long {
    if (current.generation != appliedGeneration) {
      appliedGeneration = current.generation
      anchor = samplePosition
      seeksThen = seeks()
    } else if (samplePosition < last) {
      val done = last - anchor
      val sought = seeks() != seeksThen
      seeksThen = seeks()
      val startsOver = sought && done < samples(current.durationMs, sampleRate)
      anchor = if (startsOver) samplePosition else samplePosition - done
    }
    last = samplePosition
    return samplePosition - anchor
  }

  /**
   * How far the gain can be trusted to stay at one.
   *
   * Never [androidx.media3.common.C.TIME_END_OF_SOURCE], whatever the plan:
   * that answer at position zero is how [GainProcessor] decides it has nothing
   * to do, and a processor dropped from the chain cannot be brought back when a
   * fade is asked for later.
   *
   * Otherwise this is only an optimisation — it says how much of the buffer may
   * be copied without touching it. Twenty milliseconds at a time, so an idle
   * fader costs fifty questions a second rather than one per sample, and a fade
   * asked for in between starts no more than a buffer late.
   *
   * A fade-in that has run its course counts as idle, and that matters more
   * than it looks. Nothing clears a plan once it has finished, so a track that
   * faded in stays on an IN plan for the rest of its length; answering a single
   * frame at a time there would leave the audio thread making a call per frame
   * — tens of thousands a second — for as long as the track plays. That is
   * affordable until something expensive joins the chain, and changing the
   * speed or the pitch does exactly that.
   *
   * A wind-down that has begun is never idle, whatever the plan says. One
   * that is only booked is, which is what lets a ninety minute timer sit on
   * the fader for eighty-nine and a half of them at the price of a glance at
   * the clock per buffer.
   */
  override fun isUnityUntil(samplePosition: Long, sampleRate: Int): Long {
    val current = plan
    val settled = windDown?.begun() != true && when (current.shape) {
      Shape.UNITY -> true
      Shape.IN -> indexIn(current, samplePosition, sampleRate) >= samples(current.durationMs, sampleRate)
      Shape.OUT -> false
    }
    return if (settled) samplePosition + sampleRate / 50 else samplePosition + 1
  }

  private fun samples(milliseconds: Long, sampleRate: Int): Long =
    (milliseconds * sampleRate / 1000).coerceAtLeast(1)
}
