package expo.modules.jukeboxaudio.transitions

import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.GainProcessor
import androidx.media3.common.util.UnstableApi
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.nio.ByteBuffer
import java.nio.ByteOrder

private const val RATE = 48_000
private const val LEVEL = 10_000

/**
 * The fader inside Media3's own processor, across what the sink does to it:
 * at a gapless join, as at a seek, the chain is flushed and its position
 * starts from nought again, and only at the seek is anything new beginning.
 */
@OptIn(UnstableApi::class)
class FadeAtJoinTest {
  private var seeks = 0L
  private val fader = FadeGainProvider().also { it.seeks = { seeks } }
  private val processor = GainProcessor(fader).apply {
    configure(AudioProcessor.AudioFormat(RATE, 1, C.ENCODING_PCM_16BIT))
    flush(AudioProcessor.StreamMetadata.DEFAULT)
  }

  /** What comes out of [ms] of a steady level, in buffers of the size a decoder hands on. */
  private fun play(ms: Int): List<Int> {
    val heard = ArrayList<Int>()
    var left = RATE / 1000 * ms
    while (left > 0) {
      val frames = minOf(left, 1152)
      val buffer = ByteBuffer.allocateDirect(frames * 2).order(ByteOrder.nativeOrder())
      repeat(frames) { buffer.putShort(LEVEL.toShort()) }
      buffer.flip()
      while (buffer.hasRemaining()) {
        processor.queueInput(buffer)
        val out = processor.output.order(ByteOrder.nativeOrder())
        while (out.remaining() >= 2) heard += out.short.toInt()
      }
      left -= frames
    }
    return heard
  }

  private fun join() {
    processor.queueEndOfStream()
    processor.output
    processor.flush(AudioProcessor.StreamMetadata.DEFAULT)
  }

  private fun seek() {
    seeks++
    processor.flush(AudioProcessor.StreamMetadata.DEFAULT)
  }

  @Test
  fun `a fade in long finished is not made again at each join`() {
    seek()
    fader.fadeIn(1_000, equalPower = true)
    play(3_000)
    repeat(3) {
      join()
      assertEquals("the lowest level after join ${it + 1}", LEVEL, play(2_000).min())
    }
  }

  @Test
  fun `playing on after a pause fades in there and not at the next join`() {
    play(5_000)
    fader.fadeOut(500, equalPower = true)
    play(500)
    fader.clear()
    fader.fadeIn(500, equalPower = true)
    val resumed = play(1_000)
    assertTrue("begins at ${resumed.first()}", resumed.first() < LEVEL / 10)
    assertEquals(LEVEL, resumed.last())
    join()
    assertEquals(LEVEL, play(1_000).min())
  }

  @Test
  fun `a fade under way at a join goes on from where it was`() {
    fader.fadeIn(1_000, equalPower = true)
    val before = play(500).last()
    join()
    val after = play(1_000)
    assertTrue("$before before the join, ${after.first()} after", after.first() >= before)
    assertEquals(LEVEL, after[RATE / 2 + 1])
  }

  @Test
  fun `a pause fading out at a join stays going down`() {
    fader.fadeOut(1_000, equalPower = true)
    val before = play(500).last()
    join()
    val after = play(1_000)
    assertTrue("$before before the join, ${after.first()} after", after.first() <= before)
    assertEquals(0, after.last())
  }

  @Test
  fun `a fade in asked for with a seek starts over where the seek lands`() {
    play(5_000)
    fader.fadeIn(1_000, equalPower = true)
    // A little of the old place still comes through before the seek takes effect.
    play(100)
    seek()
    assertTrue(play(1_000).first() < LEVEL / 10)
  }
}
