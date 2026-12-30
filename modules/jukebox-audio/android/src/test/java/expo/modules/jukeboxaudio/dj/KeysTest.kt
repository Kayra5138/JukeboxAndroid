package expo.modules.jukeboxaudio.dj

import org.junit.Assert.assertEquals
import org.junit.Test
import kotlin.math.PI
import kotlin.math.pow
import kotlin.math.sin

class KeysTest {
  private val rate = 11_025.0

  /** [chords] in turn, two seconds each, three times over: each chord its notes (MIDI numbers) sounding together, each note with two overtones. */
  private fun played(vararg chords: IntArray): FloatArray {
    val each = (2 * rate).toInt()
    val out = FloatArray(each * chords.size * 3)
    for (round in 0 until 3) for ((index, chord) in chords.withIndex()) {
      val from = (round * chords.size + index) * each
      for (note in chord) {
        val hz = 440.0 * 2.0.pow((note - 69) / 12.0)
        for (k in 0 until each) {
          val t = k / rate
          val sound = sin(2 * PI * hz * t) + 0.5 * sin(4 * PI * hz * t) + 0.25 * sin(6 * PI * hz * t)
          out[from + k] += (0.1 * sound).toFloat()
        }
      }
    }
    return out
  }

  @Test
  fun hearsCMajor() {
    // C, F, G, C: I IV V I.
    val key = Keys.fromMono(played(intArrayOf(60, 64, 67), intArrayOf(53, 57, 60), intArrayOf(55, 59, 62), intArrayOf(48, 52, 55)), rate)
    assertEquals(0, key)
  }

  @Test
  fun hearsAMinor() {
    // A minor, D minor, E, A minor: i iv V i.
    val key = Keys.fromMono(played(intArrayOf(57, 60, 64), intArrayOf(62, 65, 69), intArrayOf(64, 68, 71), intArrayOf(57, 60, 64)), rate)
    assertEquals(12 + 9, key)
  }

  @Test
  fun hearsNothingInSilence() {
    assertEquals(-1, Keys.fromMono(FloatArray((rate * 10).toInt()), rate))
  }
}
