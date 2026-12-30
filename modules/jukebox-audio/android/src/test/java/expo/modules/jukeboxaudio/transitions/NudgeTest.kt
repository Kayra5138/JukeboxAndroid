package expo.modules.jukeboxaudio.transitions

import androidx.media3.common.C
import androidx.media3.common.audio.AudioProcessor
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.nio.ByteBuffer
import java.nio.ByteOrder

private const val RATE = 48_000

/** Mono, each frame its own number, so that where every frame came from can be read off what comes out. */
private fun counting(from: Int, frames: Int): ByteBuffer =
  ByteBuffer.allocateDirect(frames * 2).order(ByteOrder.nativeOrder()).apply {
    asShortBuffer().put(ShortArray(frames) { (from + it).toShort() })
  }

private class Line {
  val processor = NudgeProcessor().apply {
    configure(AudioProcessor.AudioFormat(RATE, 1, C.ENCODING_PCM_16BIT))
    flush()
  }
  private var fed = 0

  /** [frames] more fed in, in buffers of 1,000, and what came out. */
  fun play(frames: Int): ShortArray {
    val out = ArrayList<Short>()
    var left = frames
    while (left > 0) {
      val n = minOf(1_000, left)
      processor.queueInput(counting(fed, n))
      fed += n
      left -= n
      val buffer = processor.output.order(ByteOrder.nativeOrder())
      while (buffer.remaining() >= 2) out.add(buffer.short)
    }
    return out.toShortArray()
  }
}

class NudgeTest {
  @Test
  fun `untouched, it hands on what it is given`() {
    val line = Line()
    val out = line.play(5_000)
    assertEquals(5_000, out.size)
    for (i in out.indices) assertEquals(i, out[i].toInt())
    assertEquals(0L, line.processor.skipped)
  }

  @Test
  fun `forward, exactly as many frames are left out, and after the splice it is the song from further on`() {
    val line = Line()
    line.play(3_000)
    line.processor.ask(100)
    val out = line.play(12_000)
    val frames = RATE / 10
    assertEquals(12_000 - frames, out.size)
    assertEquals(frames.toLong(), line.processor.skipped)
    // Past the fade (15 ms) every frame is the one [frames] further on.
    val fade = RATE * 15 / 1000
    for (i in fade until out.size) assertEquals(3_000 + i + frames, out[i].toInt())
    // Over the fade it goes from the old to the new without a step out of either.
    for (i in 0 until fade) assertTrue(out[i] >= 3_000 + i && out[i] <= 3_000 + i + frames)
  }

  @Test
  fun `back, the last frames are played again and then the song goes on from where it was`() {
    val line = Line()
    line.play(10_000)
    line.processor.ask(-50)
    val out = line.play(5_000)
    val frames = RATE / 20
    assertEquals(5_000 + frames, out.size)
    assertEquals(-frames.toLong(), line.processor.skipped)
    val fade = RATE * 15 / 1000
    for (i in fade until frames) assertEquals(10_000 - frames + i, out[i].toInt())
    for (i in frames until out.size) assertEquals(10_000 + i - frames, out[i].toInt())
  }

  @Test
  fun `back no further than what was played is kept`() {
    val line = Line()
    line.play(1_000)
    line.processor.ask(-500)
    val out = line.play(1_000)
    assertEquals(2_000, out.size)
    assertEquals(-1_000L, line.processor.skipped)
  }

  @Test
  fun `a flush lets go of what was moved`() {
    val line = Line()
    line.play(2_000)
    line.processor.ask(20)
    line.play(2_000)
    line.processor.flush()
    assertEquals(0L, line.processor.skipped)
  }
}
