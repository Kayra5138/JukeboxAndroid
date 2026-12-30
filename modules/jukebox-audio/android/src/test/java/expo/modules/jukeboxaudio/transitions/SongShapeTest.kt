package expo.modules.jukeboxaudio.transitions

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import kotlin.math.PI
import kotlin.math.sin

class SongShapeTest {
  private val rate = 22_050

  /** Silence, a tone, silence: each so many milliseconds. */
  private fun song(before: Int, tone: Int, after: Int, level: Float = 0.5f): FloatArray {
    fun at(ms: Int) = (ms.toLong() * rate / 1000).toInt()
    val from = at(before)
    val to = at(before + tone)
    return FloatArray(at(before + tone + after)) { if (it in from until to) level * sin(2 * PI * 440 * it / rate).toFloat() else 0f }
  }

  @Test
  fun `the silence at both ends is found, and a little of it left`() {
    val (from, to) = SongShape.sound(song(2_000, 5_000, 3_000), rate)!!
    assertEquals(1_950.0, from.toDouble(), 15.0)
    assertEquals(7_250.0, to.toDouble(), 15.0)
  }

  @Test
  fun `the end of a long song is found where it is`() {
    assertEquals(300_250.0, SongShape.sound(song(0, 300_000, 5_000), rate)!!.second.toDouble(), 15.0)
  }

  @Test
  fun `a click before the song is not its beginning`() {
    val samples = song(2_000, 5_000, 0)
    samples[rate / 2] = 1f
    assertEquals(1_950.0, SongShape.sound(samples, rate)!!.first.toDouble(), 15.0)
  }

  @Test
  fun `a song with no silence keeps both its ends, and one of nothing but silence has none`() {
    assertEquals(0L to 5_000L, SongShape.sound(song(0, 5_000, 0), rate))
    assertNull(SongShape.sound(FloatArray(rate * 3), rate))
  }
}
