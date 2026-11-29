package expo.modules.jukeboxaudio

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CoverHuesTest {
  private fun many(colour: Int, count: Int) = IntArray(count) { colour }

  @Test
  fun aWhollyGreyCoverHasNoFamilies() {
    val pixels = many(0x000000, 50) + many(0xFFFFFF, 50) + many(0x808080, 50)
    assertTrue(CoverHues.of(pixels).isEmpty())
  }

  @Test
  fun aLittleRedOnBlackAndWhiteIsTheRed() {
    // Mostly black and white, a twentieth red: by its colourful pixels, a red cover.
    val pixels = many(0x000000, 500) + many(0xFFFFFF, 450) + many(0xD02020, 50)
    val families = CoverHues.of(pixels)
    assertEquals(1, families.size)
    val red = families[0]
    assertTrue("red is round 25-30 degrees in OKLCH, was ${red.hue}", red.hue in 15.0..40.0)
    assertTrue(red.chroma > 0.15)
  }

  @Test
  fun twoColoursAreTwoFamiliesTheStrongerFirst() {
    val pixels = many(0x20A0A0, 300) + many(0xE04030, 100)
    val families = CoverHues.of(pixels)
    assertEquals(2, families.size)
    assertTrue(CoverHues.apart(families[0].hue, CoverHues.chromaHue(0x20A0A0).second) < 10.0)
    assertTrue(families[0].weight > families[1].weight)
  }

  @Test
  fun huesCloseTogetherAreOneFamily() {
    // Two oranges a few degrees apart.
    val pixels = many(0xE08030, 100) + many(0xE07028, 100)
    assertEquals(1, CoverHues.of(pixels).size)
  }

  @Test
  fun theWheelJoinsUp() {
    assertEquals(20.0, CoverHues.apart(350.0, 10.0), 1e-9)
  }
}
