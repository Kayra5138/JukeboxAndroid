package expo.modules.jukeboxaudio.dj

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin

class BeatsTest {
  private val rate = 44_100

  /** [seconds] of a kick on every beat at [bpm] from [firstMs], and a quieter hat between, as stereo shorts. */
  private fun song(bpm: Double, firstMs: Double, seconds: Int): ShortArray {
    val frames = rate * seconds
    val out = ShortArray(frames * 2)
    val beat = 60.0 / bpm
    var hit = firstMs / 1000
    var half = false
    while (hit < seconds) {
      val start = (hit * rate).toInt()
      val loud = if (half) 0.25 else 0.9
      val pitch = if (half) 4_000.0 else 60.0
      for (k in 0 until rate / 8) {
        val at = start + k
        if (at >= frames) break
        val t = k.toDouble() / rate
        val value = (loud * exp(-t * 30) * sin(2 * PI * pitch * t) * 32767).toInt()
        val mixed = (out[at * 2] + value).coerceIn(-32768, 32767).toShort()
        out[at * 2] = mixed
        out[at * 2 + 1] = mixed
      }
      hit += beat / 2
      half = !half
    }
    return out
  }

  @Test
  fun findsTheTempoAndTheFirstBeat() {
    val grid = Beats.find(song(124.0, 300.0, 40), rate * 40, rate)
    assertNotNull(grid)
    assertEquals(124.0, grid!!.bpm, 0.3)
    assertEquals(300.0, grid.firstBeatMs, 15.0)
  }

  @Test
  fun foldsAFastTempoIntoTheRangeADjCountsIn() {
    val grid = Beats.find(song(174.0, 100.0, 40), rate * 40, rate)
    assertNotNull(grid)
    assertEquals(87.0, grid!!.bpm, 0.3)
  }

  @Test
  fun findsNothingInSilence() {
    assertNull(Beats.find(ShortArray(rate * 2 * 10), rate * 10, rate))
  }
}
