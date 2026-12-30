package expo.modules.jukeboxaudio.window

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class StepsTest {
  @Test
  fun `whatever moves steps on the same beat, whenever it was set going`() {
    for (now in listOf(0L, 1L, 32L, 33L, 34L, 1_000_003L)) {
      val wait = Steps.untilNext(now)
      assertTrue(wait in 1..Steps.EVERY_MS)
      assertEquals(0L, (now + wait) % Steps.EVERY_MS)
    }
  }

  @Test
  fun `the bars begin and end a round where they stand still`() {
    for (k in BeatView.BEATS.indices) {
      assertEquals(BeatView.BEATS[k][0], BeatView.heightAt(k, 0f), 0.001f)
      assertEquals(BeatView.BEATS[k][0], BeatView.heightAt(k, 3f), 0.001f)
      assertEquals(BeatView.BEATS[k][1], BeatView.heightAt(k, 0.25f), 0.001f)
      assertEquals((BeatView.BEATS[k][1] + BeatView.BEATS[k][2]) / 2, BeatView.heightAt(k, 0.375f), 0.001f)
    }
  }
}
