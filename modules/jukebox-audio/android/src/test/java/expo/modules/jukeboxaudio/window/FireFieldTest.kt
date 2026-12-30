package expo.modules.jukeboxaudio.window

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class FireFieldTest {
  private val wide = FireField.cells(FireField.BAR_WIDE)
  private val tall = FireField.cells(FireField.BAR_TALL)
  private fun at(step: Int, seconds: Double, lit: Float = 1f) =
    IntArray(wide * tall).also { FireField.bar(it, FireField.LOOKS[step - 1], step, seconds, lit) }
  private fun lit(cell: Int) = cell ushr 24 > 20

  @Test
  fun `it is one body along the whole bar, at every step and moment`() {
    val foot = ((FireField.BAR_FOOT - 6) / FireField.CELL).toInt()
    // But for the last twenty points at each end, where it narrows to nothing.
    val from = ((FireField.BAR_WIDE - FireField.BAR) / 2 / FireField.CELL).toInt() + 14
    for (step in 1..6) for (moment in 0 until 40) {
      val fire = at(step, moment * 0.37 + 90_000)
      for (x in from until wide - from) assertTrue("step $step at $moment, $x", lit(fire[foot * wide + x]))
    }
  }

  @Test
  fun `each step burns higher than the one before, and none is cut off by the picture`() {
    val heights = (1..6).map { step ->
      (0 until 40).map { moment ->
        val fire = at(step, moment * 0.37)
        for (x in 0 until wide) assertEquals(0, fire[x])
        for (x in 0 until wide) assertTrue(!lit(fire[(tall - 1) * wide + x]))
        tall - (0 until tall).first { y -> (0 until wide).any { x -> lit(fire[y * wide + x]) } }
      }.average()
    }
    assertEquals(heights.sorted(), heights)
  }

  @Test
  fun `one that is out is not there`() {
    val whole = at(4, 1.0).count { lit(it) }
    assertTrue(at(4, 1.0, 0.15f).count { lit(it) } < whole)
    assertTrue(at(4, 1.0, 0f).count { lit(it) } < whole / 3)
  }
}
