package expo.modules.jukeboxaudio

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FarViewTest {
  private val high = 2000

  @Test
  fun whatIsInSightIsDrawn() {
    for (was in listOf(true, false)) {
      assertFalse(FarView.isFar(was, 0, 600, high))
      assertFalse(FarView.isFar(was, -599, 1, high))
      assertFalse(FarView.isFar(was, 1999, 2600, high))
      // Taller than the window, both its ends off it.
      assertFalse(FarView.isFar(was, -9000, 9000, high))
    }
  }

  @Test
  fun drawnAWindowBeforeItIsSeen() {
    assertTrue(FarView.isFar(true, -2601, -2001, high))
    assertFalse(FarView.isFar(true, -2600, -2000, high))
    assertTrue(FarView.isFar(true, 4001, 4601, high))
    assertFalse(FarView.isFar(true, 4000, 4600, high))
  }

  @Test
  fun leftOutOnlyFurtherOffThanItIsDrawn() {
    assertFalse(FarView.isFar(false, -3600, -3000, high))
    assertTrue(FarView.isFar(false, -3601, -3001, high))
    assertFalse(FarView.isFar(false, 5000, 5600, high))
    assertTrue(FarView.isFar(false, 5001, 5601, high))
  }

  @Test
  fun drawnUntilLaidOut() {
    assertFalse(FarView.isFar(false, 9000, 9000, high))
    assertFalse(FarView.isFar(true, 9000, 9600, 0))
  }
}
