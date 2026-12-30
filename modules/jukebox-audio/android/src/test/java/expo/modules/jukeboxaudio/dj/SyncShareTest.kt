package expo.modules.jukeboxaudio.dj

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class SyncShareTest {
  @Test
  fun keepsToANearTempo() {
    assertEquals(128.0 / 124.0, syncShare(124.0, 128.0)!!, 1e-9)
  }

  @Test
  fun keepsToHalfOrTwiceTheOther() {
    assertEquals(1.0, syncShare(87.0, 174.0)!!, 1e-9)
    assertEquals(1.0, syncShare(174.0, 87.0)!!, 1e-9)
    assertEquals(130.0 / 128.0, syncShare(128.0, 65.0)!!, 1e-9)
  }

  @Test
  fun keepsToNothingPastTheReachOfTheTempoFader() {
    // 90 to 128 was nearly half again as fast.
    assertNull(syncShare(90.0, 128.0))
    assertNull(syncShare(100.0, 109.0))
  }

  @Test
  fun keepsToNothingNotKnown() {
    assertNull(syncShare(0.0, 128.0))
    assertNull(syncShare(128.0, 0.0))
  }
}
