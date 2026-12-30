package expo.modules.jukeboxaudio.transitions

import androidx.annotation.OptIn
import androidx.media3.common.util.UnstableApi
import androidx.media3.extractor.MpegAudioUtil

/**
 * Where every frame of an MP3 begins and how far into the song it is, found
 * by reading the file through once: the one exact map of an MP3 there is.
 *
 * Media3 finds its way around a variable-bitrate MP3 by the hundred-entry
 * table in its Xing frame, and calls wherever a seek lands by the time it
 * was asked for; the table is near, and a song came to by a seek was a few
 * hundred milliseconds to more than a second off from what was heard, for
 * the rest of it (7 Dec, measured: a crossfade 4.1 seconds long of the 3
 * booked, the lyrics as late). Its own flag for reading a file through is
 * only for a file with no table at all, and 866 of Kayra's 887 have one.
 *
 * Counted as Media3's own extractor counts them, so that the times agree:
 * from the first frame after any ID3 tag, the Xing, Info or VBRI frame left
 * out, each frame its samples.
 */
@OptIn(UnstableApi::class)
internal class Mp3Frames private constructor(
  /** The byte each counted frame begins at, in order. */
  private val positions: LongArray,
  /** How many samples come before each, in order. */
  private val before: LongArray,
  val sampleRate: Int,
  /** Every sample of the song. */
  val samples: Long
) {
  val count: Int get() = positions.size
  val durationUs: Long get() = samples * 1_000_000L / sampleRate

  fun positionOf(frame: Int): Long = positions[frame]

  fun timeUsOf(frame: Int): Long = before[frame] * 1_000_000L / sampleRate

  /** The last frame beginning at or before [timeUs]. */
  fun frameAt(timeUs: Long): Int {
    val sample = timeUs * sampleRate / 1_000_000L
    var low = 0
    var high = before.size - 1
    while (low < high) {
      val middle = (low + high + 1) ushr 1
      if (before[middle] <= sample) low = middle else high = middle - 1
    }
    return low
  }

  /** The frame beginning at [position], or the last before it. */
  fun frameFrom(position: Long): Int {
    var low = 0
    var high = positions.size - 1
    while (low < high) {
      val middle = (low + high + 1) ushr 1
      if (positions[middle] <= position) low = middle else high = middle - 1
    }
    return low
  }

  /** Where the bytes of a file are read from, a few at a time: the extractor's input, or an array in a test. */
  interface Source {
    /** How many bytes there are, or a negative number where that is not known. */
    val length: Long
    val position: Long

    /** The next [count] bytes into [into] without moving on, false where there are not as many. */
    fun peek(into: ByteArray, count: Int): Boolean

    /** On by [count] bytes, false where there are not as many. */
    fun skip(count: Int): Boolean
  }

  companion object {
    /** How far past a tag a song's first frame is looked for, as Media3 looks. */
    private const val SYNC_SEARCH = 128 * 1024

    /** The bits of a frame's header every frame of one stream has alike: version, layer, rate. */
    private const val SAME_STREAM = 0xFFFE0C00.toInt()

    /** The map of the MP3 [source] reads, from where it is, or null where no frames are found in it. */
    fun scan(source: Source): Mp3Frames? {
      val four = ByteArray(4)
      skipTags(source, four)
      val header = MpegAudioUtil.Header()
      val first = synchronize(source, four, header) ?: return null
      val rate = header.sampleRate
      // The first frame is the Xing, Info or VBRI frame where it is one, and not counted, as Media3 does not.
      if (isSeekFrame(source, header)) {
        if (!source.skip(header.frameSize)) return null
      }
      val positions = LongArrayBuilder()
      val before = LongArrayBuilder()
      var samples = 0L
      while (source.peek(four, 4)) {
        val data = intOf(four)
        if ((data and SAME_STREAM) != (first and SAME_STREAM) || !header.setForHeaderData(data)) break
        positions.add(source.position)
        before.add(samples)
        samples += header.samplesPerFrame
        if (!source.skip(header.frameSize)) break
      }
      if (positions.size == 0) return null
      return Mp3Frames(positions.done(), before.done(), rate, samples)
    }

    /** Past every ID3v2 tag at the start. */
    private fun skipTags(source: Source, four: ByteArray) {
      val ten = ByteArray(10)
      while (source.peek(ten, 10) && ten[0] == 'I'.code.toByte() && ten[1] == 'D'.code.toByte() && ten[2] == '3'.code.toByte()) {
        val size = ((ten[6].toInt() and 0x7F) shl 21) or ((ten[7].toInt() and 0x7F) shl 14) or
          ((ten[8].toInt() and 0x7F) shl 7) or (ten[9].toInt() and 0x7F)
        val footer = if ((ten[5].toInt() and 0x10) != 0) 10 else 0
        if (!source.skip(10 + size + footer)) return
      }
    }

    /**
     * On to the first frame whose header is good and is followed by another
     * of the same stream, as Media3 takes a song to begin; its header data,
     * [header] set for it, or null where none is found near enough.
     */
    private fun synchronize(source: Source, four: ByteArray, header: MpegAudioUtil.Header): Int? {
      val next = MpegAudioUtil.Header()
      repeat(SYNC_SEARCH) {
        if (!source.peek(four, 4)) return null
        val data = intOf(four)
        if (header.setForHeaderData(data)) {
          val after = ByteArray(header.frameSize + 4)
          // A frame at the very end of the file is taken alone; otherwise the next must be one of the same stream.
          if (!source.peek(after, after.size)) return data
          val following = intOf(after, header.frameSize)
          if ((following and SAME_STREAM) == (data and SAME_STREAM) && next.setForHeaderData(following)) return data
        }
        if (!source.skip(1)) return null
      }
      return null
    }

    /** Whether the frame [source] is at carries a Xing, Info or VBRI header, where Media3 looks for one. */
    private fun isSeekFrame(source: Source, header: MpegAudioUtil.Header): Boolean {
      val frame = ByteArray(header.frameSize)
      if (!source.peek(frame, frame.size)) return false
      val base = if ((header.version and 1) != 0) {
        if (header.channels != 1) 36 else 21
      } else {
        if (header.channels != 1) 21 else 13
      }
      return tagAt(frame, base, "Xing") || tagAt(frame, base, "Info") || tagAt(frame, 36, "VBRI")
    }

    private fun tagAt(frame: ByteArray, at: Int, tag: String): Boolean =
      frame.size >= at + 4 && (0 until 4).all { frame[at + it] == tag[it].code.toByte() }

    private fun intOf(bytes: ByteArray, at: Int = 0): Int =
      ((bytes[at].toInt() and 0xFF) shl 24) or ((bytes[at + 1].toInt() and 0xFF) shl 16) or
        ((bytes[at + 2].toInt() and 0xFF) shl 8) or (bytes[at + 3].toInt() and 0xFF)
  }
}

/** A growing list of longs without a box for each: a song has ten thousand frames and more. */
private class LongArrayBuilder {
  private var values = LongArray(4096)
  var size = 0
    private set

  fun add(value: Long) {
    if (size == values.size) values = values.copyOf(size * 2)
    values[size++] = value
  }

  fun done(): LongArray = values.copyOf(size)
}
