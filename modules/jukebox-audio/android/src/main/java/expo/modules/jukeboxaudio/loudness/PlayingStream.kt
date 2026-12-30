package expo.modules.jukeboxaudio.loudness

import android.content.Context
import android.media.MediaCodec
import android.media.MediaFormat
import android.os.Handler
import androidx.media3.common.C
import androidx.media3.common.Format
import androidx.media3.common.Timeline
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.Renderer
import androidx.media3.exoplayer.audio.AudioRendererEventListener
import androidx.media3.exoplayer.audio.AudioSink
import androidx.media3.exoplayer.audio.MediaCodecAudioRenderer
import androidx.media3.exoplayer.mediacodec.MediaCodecAdapter
import androidx.media3.exoplayer.mediacodec.MediaCodecSelector
import androidx.media3.exoplayer.source.MediaSource
import expo.modules.jukeboxaudio.spectrum.Spectrum
import expo.modules.jukeboxaudio.spectrum.SpectrumAnalyzer
import java.nio.ByteBuffer

/**
 * Which track the samples now reaching one player's processors belong to.
 *
 * The id of the queue entry, or null where it could not be found out. Written
 * by that player's renderer and read by that player's processor, both on its
 * playback thread; volatile all the same, because nothing promises that will
 * always be one thread.
 */
class PlayingStream {
  /** Null while the renderer has not said, or could not: taken to be whatever the player is on. */
  @Volatile var id: String? = null

  /**
   * Counts the streams the processors have been handed, one more each time
   * what reaches them starts over: a new track taken up, gaplessly or after a
   * seek, and a seek within the same one. A processor that sees it change
   * knows the samples after it are from somewhere else (see
   * `transitions/Prefix.kt`, which needs to know where a song begins).
   */
  @Volatile var generation = 0L
    private set

  /** Counts the seeks alone, so that a new stream can be told from one a seek began. */
  @Volatile var resets = 0L
    private set

  /**
   * Where in its track the buffer last handed to the sink begins, in
   * microseconds of the track's own time. Near enough for the processors to
   * know where in a song they are, a buffer or two behind at most.
   */
  @Volatile var mediaUs = 0L

  /** Where in its file the song begins, in microseconds: past nought only for one that is trimmed, whose [mediaUs] still counts from the file's start. */
  @Volatile var startUs = 0L

  /** A new stream from here on; [seek] where a seek is the reason. */
  fun began(seek: Boolean) {
    if (seek) resets += 1
    generation += 1
  }
}

/**
 * Tells the flush Media3 makes at a gapless join from every other flush.
 *
 * The sink is configured afresh for every song, and when the next one takes
 * over it drains the processors to the end of the stream before and flushes
 * them, though not a sample goes missing between the two songs. A processor
 * that empties what it remembers on every flush empties it there too: a
 * reverb's room went silent at each join and took most of a second to ring
 * up again, heard through a crossfade as the music dipping and rising
 * (21 Dec, Kayra).
 *
 * A join is a flush that follows the stream being drained to its end, with
 * no seek between. One after a seek, a stop or a new start is not, and there
 * a processor starts from nothing as before. One per processor, asked from
 * its own `onQueueEndOfStream` and `onFlush`.
 */
class Joins(private val stream: PlayingStream) {
  private var ended = false
  private var resets = 0L

  /** The stream before has been played to its end. */
  fun ended() {
    ended = true
    resets = stream.resets
  }

  /** Asked once by each flush: whether the music carries straight on from before it. */
  fun carriesOn(): Boolean {
    val on = ended && stream.resets == resets
    ended = false
    return on
  }
}

/**
 * The stock audio renderer, saying whose samples it is handing on.
 *
 * An audio processor is given buffers and nothing else: it cannot tell where
 * one song ends and the next begins, and when a track runs straight into the
 * one after it there is no flush, no reconfiguration and no other sign. The
 * player does announce the change -- but to the main thread, and when the new
 * track is *heard*, which is after it has been through the processors and
 * sat in the audio track's buffer for some hundreds of milliseconds. A gain
 * changed on that announcement would land that far into the new song, having
 * played its opening at the last song's level.
 *
 * The renderer is the one thing that knows exactly, because it is what feeds
 * the sink: Media3 tells it the moment the last buffer of one stream has been
 * handed over and the next buffer will be from another. So this notes, as
 * each stream is taken up, which queue entry it is, and moves [stream] on at
 * the handover. It changes nothing about how audio is rendered.
 *
 * It follows the bookkeeping in `MediaCodecRenderer` step for step, which is
 * one more reason the Media3 version is pinned: there, the first stream after
 * the renderer is enabled takes effect at once, a later one waits in a queue
 * until the output of the one before it has all been processed, and a reset
 * of position jumps to the newest. If an upgrade changes that order the
 * failure is a gain applied a track early or late, not a crash.
 */
@UnstableApi
class NamingAudioRenderer(
  context: Context,
  codecAdapterFactory: MediaCodecAdapter.Factory,
  mediaCodecSelector: MediaCodecSelector,
  enableDecoderFallback: Boolean,
  eventHandler: Handler?,
  eventListener: AudioRendererEventListener?,
  audioSink: AudioSink,
  private val stream: PlayingStream
) : MediaCodecAudioRenderer(
  context, codecAdapterFactory, mediaCodecSelector, enableDecoderFallback, eventHandler, eventListener, audioSink
) {
  /** Streams being read ahead of, whose samples have not started coming out yet. */
  private val waiting = ArrayDeque<Taken>()
  private var first = true

  /**
   * What the player draws of the music as it is heard: given each piece the
   * decoder hands on with the time it is heard at, and where playback has got
   * to. Looks at nothing unless something is drawing it; see [SpectrumAnalyzer].
   */
  private val spectrum = SpectrumAnalyzer().also { Spectrum.add(it) }

  override fun onOutputFormatChanged(format: Format, mediaFormat: MediaFormat?) {
    super.onOutputFormatChanged(format, mediaFormat)
    if (mediaFormat != null) {
      val encoding =
        if (mediaFormat.containsKey(MediaFormat.KEY_PCM_ENCODING)) mediaFormat.getInteger(MediaFormat.KEY_PCM_ENCODING)
        else C.ENCODING_PCM_16BIT
      spectrum.format(
        mediaFormat.getInteger(MediaFormat.KEY_SAMPLE_RATE),
        mediaFormat.getInteger(MediaFormat.KEY_CHANNEL_COUNT),
        encoding
      )
    } else {
      // Handed on without a decoder: as it came.
      spectrum.format(format.sampleRate, format.channelCount, format.pcmEncoding)
    }
  }

  override fun processOutputBuffer(
    positionUs: Long,
    elapsedRealtimeUs: Long,
    codec: MediaCodecAdapter?,
    buffer: ByteBuffer?,
    bufferIndex: Int,
    bufferFlags: Int,
    sampleCount: Int,
    bufferPresentationTimeUs: Long,
    isDecodeOnlyBuffer: Boolean,
    isLastBuffer: Boolean,
    format: Format
  ): Boolean {
    // Before the sink takes it, which moves it on; read once, however many goes the sink takes.
    if (buffer != null && !isDecodeOnlyBuffer && (bufferFlags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0) {
      spectrum.feed(buffer, bufferPresentationTimeUs)
      stream.mediaUs = bufferPresentationTimeUs - outputStreamOffsetUs
    }
    return super.processOutputBuffer(
      positionUs, elapsedRealtimeUs, codec, buffer, bufferIndex, bufferFlags, sampleCount,
      bufferPresentationTimeUs, isDecodeOnlyBuffer, isLastBuffer, format
    )
  }

  // Where what is heard has got to, as the player is told: the time the pieces above were given.
  override fun getPositionUs(): Long {
    val position = super.getPositionUs()
    spectrum.clock(position, state == Renderer.STATE_STARTED, playbackParameters.speed)
    return position
  }

  override fun onStarted() {
    super.onStarted()
    spectrum.playing(true)
  }

  override fun onStopped() {
    spectrum.playing(false)
    super.onStopped()
  }

  override fun onRelease() {
    Spectrum.remove(spectrum)
    super.onRelease()
  }

  override fun onEnabled(joining: Boolean, mayRenderStartOfStream: Boolean) {
    first = true
    waiting.clear()
    super.onEnabled(joining, mayRenderStartOfStream)
  }

  override fun onStreamChanged(
    formats: Array<Format>,
    startPositionUs: Long,
    offsetUs: Long,
    mediaPeriodId: MediaSource.MediaPeriodId
  ) {
    val taken = named(mediaPeriodId)
    if (first) {
      first = false
      name(taken)
      stream.began(seek = false)
    } else {
      waiting.addLast(taken)
    }
    // May call onProcessedStreamChange itself, where nothing of the stream
    // before is still on its way out -- hence noting the id first.
    super.onStreamChanged(formats, startPositionUs, offsetUs, mediaPeriodId)
  }

  override fun onProcessedStreamChange() {
    // Empty for the very first stream on builds of Media3 that announce that
    // one too; it was named when it was taken up.
    if (waiting.isNotEmpty()) {
      name(waiting.removeFirst())
      stream.began(seek = false)
    }
    super.onProcessedStreamChange()
  }

  override fun onPositionReset(positionUs: Long, joining: Boolean, sampleStreamIsResetToKeyFrame: Boolean) {
    spectrum.reset()
    if (waiting.isNotEmpty()) {
      name(waiting.last())
      waiting.clear()
    }
    stream.began(seek = true)
    super.onPositionReset(positionUs, joining, sampleStreamIsResetToKeyFrame)
  }

  override fun onDisabled() {
    spectrum.reset()
    spectrum.playing(false)
    waiting.clear()
    first = true
    super.onDisabled()
  }

  /** The queue entry a stream is part of, and where in its file that begins. */
  private class Taken(val id: String?, val startUs: Long)

  private fun name(taken: Taken) {
    stream.id = taken.id
    stream.startUs = taken.startUs
  }

  /**
   * The queue entry a stream is part of.
   *
   * Media3 names a stream by its period, and the timeline says which window
   * -- which queue entry -- a period is in. Null where the timeline does not
   * know the period, which is taken downstream to mean "whatever the player
   * says it is on": right for everything but the instant of a gapless join.
   */
  private fun named(period: MediaSource.MediaPeriodId): Taken = runCatching {
    val timeline = timeline
    val index = timeline.getIndexOfPeriod(period.periodUid)
    if (index == C.INDEX_UNSET) return Taken(null, 0L)
    val at = timeline.getPeriod(index, Timeline.Period()).windowIndex
    val window = timeline.getWindow(at, Timeline.Window())
    Taken(window.mediaItem.mediaId.takeIf { it.isNotEmpty() }, window.positionInFirstPeriodUs.coerceAtLeast(0L))
  }.getOrDefault(Taken(null, 0L))
}
