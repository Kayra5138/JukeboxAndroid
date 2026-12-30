package expo.modules.jukeboxaudio.transitions

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class Mp3FramesTest {
  /** MPEG-1 Layer III, 128 kb/s, 48 kHz, stereo: 384 bytes and 1152 samples a frame. */
  private val header = byteArrayOf(0xFF.toByte(), 0xFB.toByte(), 0x94.toByte(), 0x00)
  private val frameSize = 384

  private fun frame(tag: String? = null): ByteArray {
    val bytes = ByteArray(frameSize)
    header.copyInto(bytes)
    tag?.forEachIndexed { at, char -> bytes[36 + at] = char.code.toByte() }
    return bytes
  }

  private fun id3(body: Int): ByteArray {
    val bytes = ByteArray(10 + body)
    "ID3".forEachIndexed { at, char -> bytes[at] = char.code.toByte() }
    bytes[3] = 4
    bytes[9] = body.toByte()
    return bytes
  }

  private class Bytes(private val data: ByteArray) : Mp3Frames.Source {
    override val length: Long get() = data.size.toLong()
    override var position: Long = 0
      private set

    override fun peek(into: ByteArray, count: Int): Boolean {
      if (position + count > data.size) return false
      data.copyInto(into, 0, position.toInt(), position.toInt() + count)
      return true
    }

    override fun skip(count: Int): Boolean {
      if (position + count > data.size) return false
      position += count
      return true
    }
  }

  private fun song(vararg parts: ByteArray) = Bytes(parts.fold(ByteArray(0)) { all, part -> all + part })

  @Test
  fun countsTheFramesAfterTheTagAndTheXingFrame() {
    val tag = id3(20)
    val frames = Mp3Frames.scan(song(tag, frame("Xing"), *Array(10) { frame() }, "TAG".toByteArray() + ByteArray(125)))!!
    assertEquals(10, frames.count)
    assertEquals(48000, frames.sampleRate)
    assertEquals(11520L, frames.samples)
    assertEquals(240_000L, frames.durationUs)
    // The first counted frame is the one after the Xing frame, at time nought, as Media3 counts.
    assertEquals((tag.size + frameSize).toLong(), frames.positionOf(0))
    assertEquals(0L, frames.timeUsOf(0))
    assertEquals((tag.size + 4 * frameSize).toLong(), frames.positionOf(3))
    assertEquals(72_000L, frames.timeUsOf(3))
  }

  @Test
  fun countsTheFirstFrameWhereItIsNoSeekFrame() {
    val frames = Mp3Frames.scan(song(*Array(5) { frame() }))!!
    assertEquals(5, frames.count)
    assertEquals(0L, frames.positionOf(0))
  }

  @Test
  fun findsTheFrameAtATimeAndAtAPlace() {
    val frames = Mp3Frames.scan(song(*Array(10) { frame() }))!!
    // Each frame is 24 ms long.
    assertEquals(0, frames.frameAt(0))
    assertEquals(0, frames.frameAt(23_999))
    assertEquals(1, frames.frameAt(24_000))
    assertEquals(9, frames.frameAt(10_000_000))
    assertEquals(2, frames.frameFrom(2L * frameSize))
    assertEquals(2, frames.frameFrom(2L * frameSize + 100))
  }

  @Test
  fun findsNothingInWhatIsNoMp3() {
    assertNull(Mp3Frames.scan(Bytes(ByteArray(4000) { 7 })))
  }
}
