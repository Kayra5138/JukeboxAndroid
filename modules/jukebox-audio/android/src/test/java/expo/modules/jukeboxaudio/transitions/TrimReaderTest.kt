package expo.modules.jukeboxaudio.transitions

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TrimReaderTest {
  /** A song that is its own clock: each sample says which millisecond it is of. */
  private val clock = object : TrimSound {
    override fun at(ms: Double, channel: Int) = ms.toFloat()
  }
  private val reader = TrimReader(1_000, 60_000.0)

  /** The next [ms] milliseconds, one frame each. */
  private fun heard(ms: Int): List<Float> {
    val out = FloatArray(ms * 2)
    reader.render(clock, out, ms)
    return List(ms) { out[it * 2] }
  }

  @Test
  fun `nothing is heard until something is asked for`() {
    assertTrue(heard(50).all { it == 0f })
    assertTrue(reader.still)
  }

  @Test
  fun `the start is heard from under the finger on, and plays on when it is lifted`() {
    reader.hold(TrimEnd.START, 5_000.0, 50_000.0)
    assertEquals(5_100f, heard(101).last(), 1f)
    reader.letGo()
    assertEquals(5_300f, heard(200).last(), 1f)
  }

  @Test
  fun `a moving start is begun again, a piece at a time and not at every step`() {
    reader.hold(TrimEnd.START, 5_000.0, 50_000.0)
    heard(30)
    reader.hold(TrimEnd.START, 9_000.0, 50_000.0)
    // Still the piece begun at five seconds.
    assertEquals(5_060f, heard(30).last(), 2f)
    assertEquals(9_050f, heard(90).last(), 15f)
  }

  @Test
  fun `the finish is heard up to the finger and never past it, again and again`() {
    reader.hold(TrimEnd.FINISH, 0.0, 20_000.0)
    val all = heard(6_000)
    // The join of two places adds one to the other for as long as the fade, so only what is one place is looked at.
    val fade = TrimReader.FADE_MS.toInt()
    assertTrue(all.all { it <= 20_000f + fade + 1 })
    // Once from under the finger, then three whole endings with quiet after each.
    val endings = all.windowed(2).count { (one, next) -> one > 19_990f && next < one * 0.95f }
    assertTrue("$endings endings", endings in 3..5)
    assertTrue(reader.busy)
  }

  @Test
  fun `the finish let go of is heard once more, and that is all`() {
    reader.hold(TrimEnd.FINISH, 0.0, 20_000.0)
    heard(50)
    reader.letGo()
    assertEquals(18_600f, heard(100).last(), 5f)
    heard(1_500)
    assertFalse(reader.busy)
    assertTrue(heard(50).takeLast(10).all { it == 0f })
    assertTrue(reader.still)
  }

  @Test
  fun `played, the song stops at its finish, and begun past it goes on`() {
    reader.ends(0.0, 20_000.0)
    reader.play(19_900.0)
    heard(200)
    assertFalse(reader.busy)
    reader.play(25_000.0)
    assertEquals(25_500f, heard(501).last(), 1f)
    assertTrue(reader.busy)
  }

  @Test
  fun `an end set while the song plays does not stop or move what is heard`() {
    reader.play(10_000.0)
    heard(100)
    reader.ends(10_100.0, 60_000.0)
    assertEquals(10_200f, heard(100).last(), 1f)
  }

  @Test
  fun `the end of the file is the end`() {
    reader.play(59_950.0)
    heard(100)
    assertFalse(reader.busy)
  }
}
