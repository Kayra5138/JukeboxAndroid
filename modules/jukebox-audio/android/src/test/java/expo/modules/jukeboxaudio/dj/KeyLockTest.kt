package expo.modules.jukeboxaudio.dj

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.sin
import kotlin.math.sqrt

class KeyLockTest {
  private val rate = 48_000

  /** A tone of [hz] at the song's own speed, read anywhere. */
  private class Tone(private val hz: Double, private val rate: Int) : KeyLock.Source {
    override fun sample(place: Double, channel: Int): Float = (0.5 * sin(2 * PI * hz * place / rate)).toFloat()
  }

  /** [seconds] of the tone played at [tempo], key-locked. */
  private fun played(tempo: Double, seconds: Double = 2.0): FloatArray {
    val lock = KeyLock(rate)
    val tone = Tone(440.0, rate)
    val frames = (seconds * rate).toInt()
    val out = FloatArray(frames * 2)
    var place = rate.toDouble()
    for (frame in 0 until frames) {
      lock.next(tone, place, 1.0, tempo, out, frame * 2)
      place += tempo
    }
    return out
  }

  /** The pitch of the left side, from how often it crosses nought going up, leaving out the first tenth of a second. */
  private fun pitch(out: FloatArray): Double {
    var crossings = 0
    val from = rate / 10
    val frames = out.size / 2
    for (frame in from + 1 until frames) if (out[(frame - 1) * 2] < 0 && out[frame * 2] >= 0) crossings++
    return crossings.toDouble() / ((frames - from - 1).toDouble() / rate)
  }

  /** The loudness of each tenth of a second, as root mean square. */
  private fun levels(out: FloatArray): List<Double> {
    val tenth = rate / 10
    return (1 until out.size / 2 / tenth).map { part ->
      var sum = 0.0
      for (frame in part * tenth until (part + 1) * tenth) sum += out[frame * 2].toDouble() * out[frame * 2]
      sqrt(sum / tenth)
    }
  }

  @Test
  fun keepsThePitchPlayedFasterAndSlower() {
    assertEquals(440.0, pitch(played(1.08)), 4.0)
    assertEquals(440.0, pitch(played(0.92)), 4.0)
  }

  @Test
  fun keepsTheLevelSteady() {
    for (tempo in listOf(0.92, 1.08, 1.5)) {
      val levels = levels(played(tempo))
      val tone = 0.5 / sqrt(2.0)
      assertTrue("$tempo: ${levels.minOrNull()} to ${levels.maxOrNull()}", levels.all { abs(it - tone) < tone * 0.1 })
    }
  }
}
