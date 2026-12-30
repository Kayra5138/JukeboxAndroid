package expo.modules.jukeboxaudio.dj

import expo.modules.jukeboxaudio.effects.Reverb
import kotlin.math.PI
import kotlin.math.floor
import kotlin.math.sin

/** The longest echo, in seconds: a beat at 60 BPM, which is the slowest any song here is read at. */
private const val LONGEST_ECHO_S = 2.0

/** How long the flanger's swept delay is at most, in seconds. */
private const val FLANGE_S = 0.006

/** How quickly the effect comes in and goes as a finger lands on the pad and leaves it, in seconds: no click either way. */
private const val EDGE_S = 0.015

/** The echo's lengths across the pad, in beats where the beat is known: from a sixteenth to a whole beat, left to right. */
private val ECHO_BEATS = doubleArrayOf(0.25, 0.375, 0.5, 0.75, 1.0)

/** The slicer's slices across the pad, in beats: a sixty-fourth note to an eighth. */
private val SLICE_BEATS = doubleArrayOf(0.0625, 0.125, 0.25, 0.5)

/** How long the slicer takes to open and close a slice, in seconds, so that each cut is not a click. */
private const val SLICE_EDGE_S = 0.002

/** The phaser's all-pass stages: each a notch more swept across the sound. */
private const val PHASER_STAGES = 6

/**
 * A deck's effect, played on its pad (8 Dec, Kayra: as a Kaoss pad): on for
 * as long as a finger is on the pad, its two settings where the finger is,
 * across ([x]) and up ([y]).
 *
 * - Echo: what is played sent into a delay a part of a beat long (a
 *   sixteenth at the left, a whole beat at the right), fed back into itself
 *   more the higher the finger; when the finger leaves nothing more is sent
 *   and what is in it dies away by itself.
 * - Ping pong: the same, its repeats going from one side to the other.
 * - Flanger: the sound mixed with itself a few milliseconds later, the delay
 *   swept slowly at the left and quickly at the right, deeper higher up.
 * - Phaser: the sound through six all-passes whose turning point is swept,
 *   notches moving up and down it, slowly to quickly, deeper higher up.
 * - Reverb: the player's own room (`effects/Reverb`), smaller at the left
 *   and bigger at the right, more of it higher up; its tail rings on after.
 * - Slicer: the sound cut into slices in time with the beat, from a
 *   sixty-fourth note to an eighth across, cut deeper higher up.
 * - Brake and Reverse are the record's, not the sound's: see [Deck.motion].
 */
internal class DeckFx {
  enum class Kind { ECHO, PINGPONG, FLANGER, PHASER, REVERB, SLICER, BRAKE, REVERSE }

  @Volatile var kind = Kind.SLICER
  /** Whether a finger is on the pad. */
  @Volatile var on = false
  @Volatile var x = 0.5
  @Volatile var y = 0.5

  private var rate = 0
  private var line = FloatArray(0)
  private var written = 0
  /** How much is sent into the effect, 0 to 1, moved towards [on] a little every frame. */
  private var send = 0.0
  /** The echo's length as it is now, in frames, moved towards where the finger asks: a change is a sweep, not a jump. */
  private var echoFrames = 0.0
  private var phase = 0.0
  private var was = Kind.ECHO
  private var reverb: Reverb? = null
  private val wet = FloatArray(2)
  // The phaser's stages, each side's last in and out, and what it fed back.
  private val stageIn = Array(2) { DoubleArray(PHASER_STAGES) }
  private val stageOut = Array(2) { DoubleArray(PHASER_STAGES) }
  private val phased = DoubleArray(2)
  private var gate = 1.0
  /** Where the slices are counted from where the beat is not known: on from wherever the finger came down, at 120 BPM. */
  private var freeBeats = 0.0

  /**
   * The stereo [out], its first [frames] frames, through the effect. [beatS]
   * is a beat of the song as it plays, or 0 where not known; [beatAt] where
   * in the song's beats the burst starts and [beatStep] how many beats each
   * frame goes on, both NaN where the beat is not known.
   */
  fun process(out: FloatArray, frames: Int, outRate: Int, beatS: Double, beatAt: Double, beatStep: Double) {
    if (rate != outRate) {
      rate = outRate
      line = FloatArray((LONGEST_ECHO_S * outRate).toInt() * 2 + 4)
      written = 0
      echoFrames = 0.25 * outRate
      reverb = Reverb(outRate)
    }
    // Another effect chosen: what the last one left in its lines is not this one's.
    if (kind != was) {
      was = kind
      line.fill(0f)
      reverb?.reset()
      for (side in 0..1) {
        stageIn[side].fill(0.0)
        stageOut[side].fill(0.0)
      }
      phased.fill(0.0)
      send = 0.0
      gate = 1.0
    }
    val size = line.size / 2
    val edge = 1.0 / (EDGE_S * outRate)
    val wanted = if (on) 1.0 else 0.0
    val across = x.coerceIn(0.0, 1.0)
    val up = y.coerceIn(0.0, 1.0)
    when (kind) {
      Kind.ECHO, Kind.PINGPONG -> {
        val index = (across.coerceAtMost(0.999) * ECHO_BEATS.size).toInt()
        val seconds = if (beatS > 0) ECHO_BEATS[index] * beatS else 0.05 + across * 0.95
        val target = (seconds * outRate).coerceIn(16.0, size - 4.0)
        val feedback = 0.2 + up * 0.65
        val pong = kind == Kind.PINGPONG
        for (frame in 0 until frames) {
          send += (wanted - send).coerceIn(-edge, edge)
          echoFrames += (target - echoFrames) * 0.0005
          val heardLeft = read(written - echoFrames, 0, size)
          val heardRight = read(written - echoFrames, 1, size)
          val dryLeft = out[frame * 2]
          val dryRight = out[frame * 2 + 1]
          if (pong) {
            // Fed in on the left, and each repeat crossing to the other side.
            line[written * 2] = ((dryLeft + dryRight) * 0.5 * send + heardRight * feedback).toFloat().coerceIn(-1.5f, 1.5f)
            line[written * 2 + 1] = (heardLeft * feedback).toFloat().coerceIn(-1.5f, 1.5f)
          } else {
            line[written * 2] = (dryLeft * send + heardLeft * feedback).toFloat().coerceIn(-1.5f, 1.5f)
            line[written * 2 + 1] = (dryRight * send + heardRight * feedback).toFloat().coerceIn(-1.5f, 1.5f)
          }
          out[frame * 2] = dryLeft + (heardLeft * 0.7).toFloat()
          out[frame * 2 + 1] = dryRight + (heardRight * 0.7).toFloat()
          written = (written + 1) % size
        }
      }
      Kind.FLANGER -> {
        if (!on && send == 0.0) return
        val hz = 0.08 + across * 1.9
        val feedback = up * 0.75
        val step = 2 * PI * hz / outRate
        for (frame in 0 until frames) {
          send += (wanted - send).coerceIn(-edge, edge)
          phase += step
          if (phase > 2 * PI) phase -= 2 * PI
          // The delay swept between a tenth of its longest and all of it.
          val delay = (0.1 + 0.45 * (1 + sin(phase))) * FLANGE_S * outRate
          for (channel in 0..1) {
            val dry = out[frame * 2 + channel]
            // The right side a little behind the left on the sweep, so that it moves across.
            val heard = read(written - delay - channel * 0.0004 * outRate, channel, size)
            line[written * 2 + channel] = (dry + heard * feedback).toFloat().coerceIn(-1.5f, 1.5f)
            out[frame * 2 + channel] = (dry * (1 - 0.5 * send) + heard * 0.5 * send).toFloat()
          }
          written = (written + 1) % size
        }
      }
      Kind.PHASER -> {
        if (!on && send == 0.0) return
        val hz = 0.05 + across * 1.5
        val feedback = 0.2 + up * 0.6
        val step = 2 * PI * hz / outRate
        for (frame in 0 until frames) {
          send += (wanted - send).coerceIn(-edge, edge)
          phase += step
          if (phase > 2 * PI) phase -= 2 * PI
          for (channel in 0..1) {
            // The turning point swept between 200 Hz and 3 kHz, the right side a quarter turn behind.
            val sweep = 0.5 + 0.5 * sin(phase + channel * PI / 2)
            val hzNow = 200.0 * Math.pow(15.0, sweep)
            val t = kotlin.math.tan(PI * hzNow / outRate)
            val a = (t - 1) / (t + 1)
            val dry = out[frame * 2 + channel].toDouble()
            var signal = dry + phased[channel] * feedback
            for (stage in 0 until PHASER_STAGES) {
              val next = a * signal + stageIn[channel][stage] - a * stageOut[channel][stage]
              stageIn[channel][stage] = signal
              stageOut[channel][stage] = next
              signal = next
            }
            phased[channel] = signal
            out[frame * 2 + channel] = (dry * (1 - 0.5 * send) + signal * 0.5 * send).toFloat()
          }
        }
      }
      Kind.REVERB -> {
        val room = reverb ?: return
        room.room = (0.7 + across * 0.28).toFloat()
        val mix = 0.25 + up * 0.75
        for (frame in 0 until frames) {
          send += (wanted - send).coerceIn(-edge, edge)
          val dryLeft = out[frame * 2]
          val dryRight = out[frame * 2 + 1]
          room.step((dryLeft * send).toFloat(), (dryRight * send).toFloat(), wet)
          out[frame * 2] = dryLeft + (wet[0] * mix).toFloat()
          out[frame * 2 + 1] = dryRight + (wet[1] * mix).toFloat()
        }
      }
      Kind.SLICER -> {
        if (!on && gate >= 1.0) return
        val slice = SLICE_BEATS[(across.coerceAtMost(0.999) * SLICE_BEATS.size).toInt()]
        val shut = 1 - up
        // Without a known beat, slices are counted at 120 BPM from wherever the finger came down.
        val known = !beatAt.isNaN() && !beatStep.isNaN()
        if (!known && !on) freeBeats = 0.0
        val beats = if (known) beatAt else freeBeats
        val each = if (known) beatStep else 2.0 / outRate
        if (!known) freeBeats += frames * each
        val ramp = 1.0 / (SLICE_EDGE_S * outRate)
        for (frame in 0 until frames) {
          val at = (beats + frame * each) / slice
          // Open for the first half of each slice, shut for the second.
          val open = !on || at - floor(at) < 0.5
          gate += ((if (open) 1.0 else shut) - gate).coerceIn(-ramp, ramp)
          out[frame * 2] = (out[frame * 2] * gate).toFloat()
          out[frame * 2 + 1] = (out[frame * 2 + 1] * gate).toFloat()
        }
      }
      // The record's own, which the deck does as it turns it.
      Kind.BRAKE, Kind.REVERSE -> Unit
    }
  }

  /** The line at [at], a place in frames that may fall between two, read on a straight line between them. */
  private fun read(at: Double, channel: Int, size: Int): Double {
    var place = at
    while (place < 0) place += size
    val whole = place.toInt() % size
    val part = place - kotlin.math.floor(place)
    val next = (whole + 1) % size
    return line[whole * 2 + channel] * (1 - part) + line[next * 2 + channel] * part
  }
}
