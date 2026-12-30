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

  // ---- The colour a cover shows most of ([CoverHues.dominant]; 11 Dec, Kayra's "B").

  private fun hueOf(rgb: Int) = CoverHues.chromaHue(rgb).second

  @Test
  fun aCoverAllButColourlessShowsNoColour() {
    val pixels = many(0x000000, 500) + many(0xFFFFFF, 480) + many(0xD02020, 20)
    assertEquals(null, CoverHues.dominant(pixels))
  }

  @Test
  fun aFieldOfBlackAndWhiteDoesNotMakeTheColourOnItGrey() {
    // Mostly black and white: today's swatches led with a grey here (Kayra, 11 Dec).
    val pixels = many(0x000000, 500) + many(0xF0F0F0, 300) + many(0xD02020, 200)
    val found = CoverHues.dominant(pixels)!!
    val (chroma, hue) = CoverHues.chromaHue(found)
    assertTrue("a red, was $hue", hue in 15.0..40.0)
    assertTrue(chroma > 0.12)
  }

  @Test
  fun theColourSeenMostWinsOverAStrongerOneSeenLess() {
    // Counted by how much of the cover each is, not by how colourful: the wide muted blue, not the small bright red.
    val pixels = many(0x3A5A8A, 600) + many(0xFF1010, 250)
    val hue = hueOf(CoverHues.dominant(pixels)!!)
    assertTrue("a blue, was $hue", hue in 230.0..275.0)
  }

  @Test
  fun neighbouringShadesAreOneColour() {
    // An orange in two shades outweighs a single green larger than either shade alone.
    val pixels = many(0xE07020, 300) + many(0xE08A20, 300) + many(0x20A040, 400)
    val hue = hueOf(CoverHues.dominant(pixels)!!)
    assertTrue("an orange, was $hue", hue in 40.0..80.0)
  }
}
