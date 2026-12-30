package expo.modules.jukeboxaudio.effects

import androidx.media3.common.C
import androidx.media3.common.audio.AudioProcessor
import expo.modules.jukeboxaudio.loudness.PlayingStream
import org.junit.After
import org.junit.Assert.assertTrue
import org.junit.Test
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.Random
import kotlin.math.log10
import kotlin.math.sqrt

private const val RATE = 48_000
private val FORMAT = AudioProcessor.AudioFormat(RATE, 2, C.ENCODING_PCM_16BIT)

/** Steady stereo noise, as loud all the way through, so that any change of level is the processor's. */
private fun noise(frames: Int, seed: Long): ShortArray {
  val random = Random(seed)
  return ShortArray(frames * 2) { (random.nextGaussian() * 3000).toInt().toShort() }
}

private fun bytes(samples: ShortArray): ByteBuffer =
  ByteBuffer.allocateDirect(samples.size * 2).order(ByteOrder.nativeOrder()).apply { asShortBuffer().put(samples) }

private fun shorts(buffer: ByteBuffer): ShortArray =
  ShortArray(buffer.remaining() / 2).also { buffer.order(ByteOrder.nativeOrder()).asShortBuffer().get(it) }

/** The level of each [windowMs] of [samples], in decibels of full scale. */
private fun levels(samples: ShortArray, windowMs: Int = 50): List<Double> {
  val window = RATE * windowMs / 1000
  return (0 until samples.size / 2 / window).map { index ->
    var sum = 0.0
    for (frame in index * window until (index + 1) * window) {
      val left = samples[frame * 2] / 32768.0
      sum += left * left
    }
    10 * log10(sum / window)
  }
}

/**
 * The effects across a gapless join, as Media3's sink makes it: the stream
 * before is drained to its end, the same processors are configured again and
 * flushed, and the next song's samples follow.
 */
class JoinTest {
  private val stream = PlayingStream()
  private val processor = EffectsProcessor(stream).apply {
    configure(FORMAT)
    flush()
  }

  private fun play(samples: ShortArray): ShortArray {
    // Fed in buffers of the size a sink sends, as the reverb's lines are long enough to span several.
    val out = ArrayList<Short>()
    var at = 0
    while (at < samples.size) {
      val end = minOf(samples.size, at + 4096)
      processor.queueInput(bytes(samples.copyOfRange(at, end)))
      out += shorts(processor.output).toList()
      at = end
    }
    return out.toShortArray()
  }

  private fun join() {
    processor.queueEndOfStream()
    processor.output
    processor.configure(FORMAT)
    processor.flush()
  }

  @After
  fun plain() = Effects.given(Effects.Settings())

  @Test
  fun `the room rings on across a gapless join, unchanged in level`() {
    Effects.given(Effects.Settings(reverb = 0.5f))
    val before = play(noise(RATE * 2, 1))
    join()
    val after = play(noise(RATE, 2))
    val heard = levels(before).takeLast(10) + levels(after).take(10)
    println("reverb across a join, 50 ms windows: " + heard.joinToString { "%.1f".format(it) })
    val settled = heard.take(10).average()
    for ((index, level) in heard.withIndex()) {
      assertTrue("window $index at ${"%.1f".format(level)} dB against $settled", level > settled - 1.0)
    }
  }

  @Test
  fun `a seek empties the room`() {
    Effects.given(Effects.Settings(reverb = 0.5f))
    play(noise(RATE * 2, 1))
    stream.began(seek = true)
    processor.flush()
    // Silence in, and nothing ringing out of a song left behind.
    val after = play(ShortArray(RATE / 10 * 2))
    assertTrue(after.all { it.toInt() == 0 })
  }

  @Test
  fun `a join after the last song ended and a seek also starts from an empty room`() {
    Effects.given(Effects.Settings(reverb = 0.5f))
    play(noise(RATE * 2, 1))
    processor.queueEndOfStream()
    processor.output
    stream.began(seek = true)
    processor.flush()
    val after = play(ShortArray(RATE / 10 * 2))
    assertTrue(after.all { it.toInt() == 0 })
  }

  @Test
  fun `the room is built again for a new rate`() {
    Effects.given(Effects.Settings(reverb = 0.5f))
    play(noise(RATE, 1))
    processor.queueEndOfStream()
    processor.output
    processor.configure(AudioProcessor.AudioFormat(44_100, 2, C.ENCODING_PCM_16BIT))
    processor.flush()
    val after = play(ShortArray(4410 * 2))
    assertTrue(after.all { it.toInt() == 0 })
  }

  @Test
  fun `levels are steady with the room off`() {
    val before = play(noise(RATE, 1))
    join()
    val after = play(noise(RATE, 2))
    val heard = levels(before) + levels(after)
    assertTrue(heard.max() - heard.min() < 1.0)
    // Sanity: this noise is well above silence.
    assertTrue(sqrt(heard.average().let { Math.pow(10.0, it / 10) }) > 0.01)
  }
}
