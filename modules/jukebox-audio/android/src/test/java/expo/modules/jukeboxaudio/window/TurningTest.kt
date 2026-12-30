package expo.modules.jukeboxaudio.window

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TurningTest {
  @Test
  fun `a moment of the song is always the same angle`() {
    assertEquals(0f, TurningView.angleAt(0.0, 5.0), 0.01f)
    assertEquals(90f, TurningView.angleAt(1.25, 5.0), 0.01f)
    assertEquals(90f, TurningView.angleAt(601.25, 5.0), 0.01f)
  }

  @Test
  fun `a reading a little off leaves it turning, and a jump does not`() {
    assertTrue(TurningView.inStep(10.0, 10.4))
    assertTrue(TurningView.inStep(10.4, 10.0))
    assertFalse(TurningView.inStep(10.0, 15.0))
    assertFalse(TurningView.inStep(10.0, 0.0))
  }
}
