package expo.modules.jukeboxaudio.transitions

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class TrimsTest {
  @Test
  fun `a trim that fits its file is kept as it is`() {
    assertEquals(Trim(5_000, 180_000), Trim(5_000, 180_000).within(200_000))
    assertEquals(Trim(5_000, null), Trim(5_000, null).within(200_000))
    assertEquals(Trim(0, 180_000), Trim(0, 180_000).within(null))
  }

  @Test
  fun `an end past the file is the end of the file`() {
    assertEquals(Trim(5_000, null), Trim(5_000, 250_000).within(200_000))
    assertNull(Trim(0, 250_000).within(200_000))
  }

  @Test
  fun `one that leaves next to nothing, or nothing, plays the song whole`() {
    assertNull(Trim(199_500, null).within(200_000))
    assertNull(Trim(300_000, null).within(200_000))
    assertNull(Trim(10_000, 10_500).within(200_000))
    assertNull(Trim(-1, 10_500).within(200_000))
  }

  @Test
  fun `the join of a song played from its start drops what was mixed and no more`() {
    assertEquals(0, joinShift(prefixUs = 0, streamUs = 0, startUs = 0, rate = 44_100))
    assertEquals(0, joinShift(prefixUs = 26_122, streamUs = 0, startUs = 0, rate = 44_100))
  }

  @Test
  fun `the join of a trimmed song makes up for the coded frame the opening began after`() {
    // One MP3 frame, 1152 samples.
    assertEquals(1_152, joinShift(prefixUs = 5_015_510, streamUs = 4_989_388, startUs = 5_000_000, rate = 44_100))
    assertEquals(0, joinShift(prefixUs = 5_000_000, streamUs = 5_000_000, startUs = 5_000_000, rate = 44_100))
    assertEquals(0, joinShift(prefixUs = 9_000_000, streamUs = 5_000_000, startUs = 5_000_000, rate = 44_100))
  }
}
