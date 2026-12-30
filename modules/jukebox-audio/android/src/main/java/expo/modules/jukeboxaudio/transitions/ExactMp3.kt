package expo.modules.jukeboxaudio.transitions

import android.net.Uri
import android.util.Log
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.DataReader
import androidx.media3.common.Format
import androidx.media3.common.util.ParsableByteArray
import androidx.media3.common.util.UnstableApi
import androidx.media3.extractor.Extractor
import androidx.media3.extractor.ExtractorInput
import androidx.media3.extractor.ExtractorOutput
import androidx.media3.extractor.ExtractorsFactory
import androidx.media3.extractor.PositionHolder
import androidx.media3.extractor.SeekMap
import androidx.media3.extractor.SeekPoint
import androidx.media3.extractor.TrackOutput
import androidx.media3.extractor.mp3.Mp3Extractor
import androidx.media3.extractor.text.SubtitleParser

private const val TAG = "JukeboxCrossfade"

/** The largest file read through for its map: a song, and not an hour of anything (those are tapes, read as they come). */
private const val LARGEST_SCANNED = 64L * 1024 * 1024

/**
 * Media3's own MP3 extractor, found its way around exactly (see [Mp3Frames]).
 *
 * Before anything is played the file is read through once for where each
 * of its frames begins, and the player is given that as the map to seek by,
 * in place of the extractor's table; then the extractor reads the file from
 * its start as it always does. A seek lands on a frame the map knows the
 * time of, and the times the extractor gives what follows, which it works
 * out from its table and are as far off as the table is, are moved to that
 * time. The file it cannot read through, one of unknown length or too long,
 * or one with no frames found, is left to the extractor as it is.
 */
@OptIn(UnstableApi::class)
internal class ExactMp3Extractor(private val inner: Mp3Extractor) : Extractor {
  private var output: ExtractorOutput? = null
  private var frames: Mp3Frames? = null
  /** Whether the file has been read through for its map, whatever came of it. */
  private var scanned = false
  /** Where the next sample's time is to be moved to, after a seek; nothing to move while unset. */
  private var landedUs = C.TIME_UNSET
  /** How far every sample's time is moved, from the last seek. */
  private var shiftUs = 0L

  override fun sniff(input: ExtractorInput): Boolean = inner.sniff(input)

  override fun init(output: ExtractorOutput) {
    this.output = output
    inner.init(Rerouted(output))
  }

  override fun read(input: ExtractorInput, seekPosition: PositionHolder): Int {
    if (!scanned) {
      scanned = true
      val start = input.position
      val length = input.length
      if (length != C.LENGTH_UNSET.toLong() && length <= LARGEST_SCANNED) {
        val found = runCatching { Mp3Frames.scan(Scanned(input)) }.getOrNull()
        if (found != null) {
          frames = found
          output?.seekMap(Map(found))
        }
        // Read from the start again, by the extractor itself this time.
        seekPosition.position = start
        return Extractor.RESULT_SEEK
      }
    }
    return inner.read(input, seekPosition)
  }

  override fun seek(position: Long, timeUs: Long) {
    inner.seek(position, timeUs)
    val map = frames ?: return
    // Back to the start is from nothing, and needs no moving; anywhere else is the time the map has for that frame.
    landedUs = if (position <= 0L) C.TIME_UNSET else map.timeUsOf(map.frameFrom(position))
    if (position <= 0L) shiftUs = 0L
  }

  override fun release() = inner.release()

  /** The extractor's output with its own map left out where there is an exact one, and the times of its samples moved. */
  private inner class Rerouted(private val real: ExtractorOutput) : ExtractorOutput {
    override fun track(id: Int, type: Int): TrackOutput = Timed(real.track(id, type))
    override fun endTracks() = real.endTracks()
    override fun seekMap(seekMap: SeekMap) {
      if (frames == null) real.seekMap(seekMap)
    }
  }

  private inner class Timed(private val real: TrackOutput) : TrackOutput {
    override fun format(format: Format) = real.format(format)
    override fun durationUs(durationUs: Long) = real.durationUs(frames?.durationUs ?: durationUs)

    override fun sampleData(input: DataReader, length: Int, allowEndOfInput: Boolean, sampleDataPart: Int): Int =
      real.sampleData(input, length, allowEndOfInput, sampleDataPart)

    override fun sampleData(data: ParsableByteArray, length: Int, sampleDataPart: Int) =
      real.sampleData(data, length, sampleDataPart)

    override fun sampleMetadata(timeUs: Long, flags: Int, size: Int, offset: Int, cryptoData: TrackOutput.CryptoData?) {
      if (landedUs != C.TIME_UNSET) {
        shiftUs = landedUs - timeUs
        if (kotlin.math.abs(shiftUs) > 20_000L) Log.i(TAG, "mp3 seek: the table was ${shiftUs / 1000} ms off, put right")
        landedUs = C.TIME_UNSET
      }
      real.sampleMetadata(timeUs + shiftUs, flags, size, offset, cryptoData)
    }
  }

  /** The map to seek by: a frame's own place and time, a frame early so the decoder has the one before it to go on. */
  private class Map(private val frames: Mp3Frames) : SeekMap {
    override fun isSeekable() = true
    override fun getDurationUs() = frames.durationUs
    override fun getSeekPoints(timeUs: Long): SeekMap.SeekPoints {
      val at = maxOf(0, frames.frameAt(timeUs) - 1)
      val point = SeekPoint(frames.timeUsOf(at), frames.positionOf(at))
      return if (at + 1 < frames.count) SeekMap.SeekPoints(point, SeekPoint(frames.timeUsOf(at + 1), frames.positionOf(at + 1)))
      else SeekMap.SeekPoints(point)
    }
  }

  /** The extractor's input as the scan reads it: peeking ahead, then moving on past what was peeked. */
  private class Scanned(private val input: ExtractorInput) : Mp3Frames.Source {
    override val length: Long get() = input.length
    override val position: Long get() = input.position

    override fun peek(into: ByteArray, count: Int): Boolean {
      input.resetPeekPosition()
      return input.peekFully(into, 0, count, true)
    }

    override fun skip(count: Int): Boolean {
      input.resetPeekPosition()
      return input.skipFully(count, true)
    }
  }
}

/** Media3's extractors, with its MP3 one found its way around exactly ([ExactMp3Extractor]). */
@OptIn(UnstableApi::class)
internal class ExactMp3ExtractorsFactory(private val base: ExtractorsFactory) : ExtractorsFactory {
  private fun exact(extractors: Array<Extractor>): Array<Extractor> =
    extractors.map { if (it is Mp3Extractor) ExactMp3Extractor(it) else it }.toTypedArray()

  override fun createExtractors(): Array<Extractor> = exact(base.createExtractors())

  override fun createExtractors(uri: Uri, responseHeaders: Map<String, List<String>>): Array<Extractor> =
    exact(base.createExtractors(uri, responseHeaders))

  override fun setSubtitleParserFactory(subtitleParserFactory: SubtitleParser.Factory): ExtractorsFactory = apply {
    base.setSubtitleParserFactory(subtitleParserFactory)
  }

  override fun experimentalSetTextTrackTranscodingEnabled(textTrackTranscodingEnabled: Boolean): ExtractorsFactory = apply {
    base.experimentalSetTextTrackTranscodingEnabled(textTrackTranscodingEnabled)
  }

  override fun experimentalSetCodecsToParseWithinGopSampleDependencies(codecsToParseWithinGopReferenceInfo: Int): ExtractorsFactory = apply {
    base.experimentalSetCodecsToParseWithinGopSampleDependencies(codecsToParseWithinGopReferenceInfo)
  }
}
