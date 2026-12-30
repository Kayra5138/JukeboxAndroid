package expo.modules.jukeboxaudio.transitions

import android.content.Context
import android.media.MediaCodec
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.Format
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackParameters
import androidx.media3.common.Player
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.RenderersFactory
import androidx.media3.exoplayer.audio.AudioOutput
import androidx.media3.exoplayer.audio.AudioOutputProvider
import androidx.media3.exoplayer.audio.AudioTrackAudioOutputProvider
import androidx.media3.exoplayer.audio.DefaultAudioSink
import androidx.media3.exoplayer.audio.ForwardingAudioOutputProvider
import androidx.media3.exoplayer.audio.MediaCodecAudioRenderer
import androidx.media3.exoplayer.audio.TeeAudioProcessor
import androidx.media3.exoplayer.mediacodec.MediaCodecAdapter
import androidx.media3.exoplayer.mediacodec.MediaCodecSelector
import java.nio.ByteBuffer
import java.nio.ByteOrder

/*
  The opening of the next song, decoded ahead of time, for a crossfade made
  on one output (3 Dec, Kayra: no change of speed, the recordings lined up
  exactly). The song coming in is mixed into the one going out sample by
  sample from this, and the main player then carries on with it from the
  frame after the last one mixed. That holds only if the opening decoded here
  is, sample for sample, what the main player decodes when it gets there: the
  same extractor, the same trimming of the encoder's delay, the same
  conversion to sixteen bits.

  Which was checked while this was being made (3 Dec), each opening compared
  with what the player then played; the check itself is gone since 24 Dec.
*/

private const val TAG = "JukeboxCrossfade"

/** How much of the next song's opening is decoded: the longest crossfade, and a second and a half to spare. */
private const val PREFIX_SECONDS = 9.5

/** How long after a song starts its successor's opening is decoded, out of the way of the start itself. */
private const val DECODE_AFTER_MS = 2_000L

/** A decode that has not finished by now is given up. */
private const val DECODE_AT_MOST_MS = 15_000L

/**
 * The opening of one song, as sixteen-bit frames, channels interleaved, the
 * first of them [startUs] into its file: nought but for a trimmed song.
 */
class Prefix(val id: String, val rate: Int, val channels: Int, val samples: ShortArray, val decodedInMs: Long, val startUs: Long = 0L) {
  val frames: Int get() = samples.size / channels
}

/** The prefix ready for the song the main player goes to next, read by its processor on the playback thread. */
internal object Prefixes {
  @Volatile var ready: Prefix? = null
}

/**
 * Decodes the opening of [item] as fast as the phone can, through the same
 * extractor and the same sink as the main player but with nothing played:
 * its output takes every buffer at once and says it has played it.
 */
@OptIn(UnstableApi::class)
internal class PrefixDecoder(
  private val context: Context,
  private val item: MediaItem,
  private val done: (Prefix?) -> Unit
) {
  private val handler = Handler(Looper.getMainLooper())
  private var player: ExoPlayer? = null
  private val startedAt = SystemClock.elapsedRealtime()
  private var finished = false

  /** Where in the file the first piece kept begins, told by the renderer as it hands it on. */
  @Volatile private var startUs = -1L

  private val recorder = object : TeeAudioProcessor.AudioBufferSink {
    var rate = 0
    var channels = 0
    var usable = true
    var samples = ShortArray(0)
    var count = 0
    var full = false

    override fun flush(sampleRateHz: Int, channelCount: Int, encoding: Int) {
      if (count > 0) return
      rate = sampleRateHz
      channels = channelCount
      usable = encoding == C.ENCODING_PCM_16BIT
      samples = ShortArray((PREFIX_SECONDS * sampleRateHz).toInt() * channelCount)
    }

    override fun handleBuffer(buffer: ByteBuffer) {
      if (full || !usable || samples.isEmpty()) return
      val shorts = buffer.duplicate().order(ByteOrder.nativeOrder()).asShortBuffer()
      val take = minOf(shorts.remaining(), samples.size - count)
      shorts.get(samples, count, take)
      count += take
      if (count >= samples.size) {
        full = true
        handler.post { finish() }
      }
    }
  }

  fun start() {
    val sink = DefaultAudioSink.Builder(context)
      .setEnableAudioTrackPlaybackParams(true)
      .setAudioProcessors(arrayOf<AudioProcessor>(TeeAudioProcessor(recorder)))
      .setAudioOutputProvider(Discarding(AudioTrackAudioOutputProvider.Builder(context).build()))
      .build()
    val renderers = RenderersFactory { eventHandler, _, audioListener, _, _ ->
      arrayOf(object : MediaCodecAudioRenderer(context, MediaCodecSelector.DEFAULT, eventHandler, audioListener, sink) {
        override fun processOutputBuffer(
          positionUs: Long, elapsedRealtimeUs: Long, codec: MediaCodecAdapter?, buffer: ByteBuffer?, bufferIndex: Int,
          bufferFlags: Int, sampleCount: Int, bufferPresentationTimeUs: Long, isDecodeOnlyBuffer: Boolean, isLastBuffer: Boolean, format: Format
        ): Boolean {
          if (startUs < 0 && buffer != null && !isDecodeOnlyBuffer && (bufferFlags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0) {
            startUs = (bufferPresentationTimeUs - outputStreamOffsetUs).coerceAtLeast(0L)
          }
          return super.processOutputBuffer(
            positionUs, elapsedRealtimeUs, codec, buffer, bufferIndex, bufferFlags, sampleCount,
            bufferPresentationTimeUs, isDecodeOnlyBuffer, isLastBuffer, format
          )
        }
      })
    }
    val made = runCatching {
      ExoPlayer.Builder(context, renderers)
        .setMediaSourceFactory(ExactSeeking.songs(context))
        .build()
    }.getOrNull()
    if (made == null) {
      Log.w(TAG, "prefix: no player for ${item.mediaId}")
      done(null)
      return
    }
    player = made
    made.addListener(object : Player.Listener {
      override fun onPlaybackStateChanged(state: Int) {
        // A song shorter than the prefix: what there is of it.
        if (state == Player.STATE_ENDED) finish()
      }

      override fun onPlayerError(error: androidx.media3.common.PlaybackException) {
        Log.w(TAG, "prefix: ${item.mediaId} could not be decoded: ${error.errorCodeName}")
        finish()
      }
    })
    made.setMediaItem(item)
    made.prepare()
    made.playWhenReady = true
    handler.postDelayed({ if (!finished) {
      Log.w(TAG, "prefix: ${item.mediaId} not decoded in $DECODE_AT_MOST_MS ms")
      finish()
    } }, DECODE_AT_MOST_MS)
  }

  fun cancel() {
    finished = true
    release()
  }

  private fun finish() {
    if (finished) return
    finished = true
    release()
    val took = SystemClock.elapsedRealtime() - startedAt
    val r = recorder
    if (!r.usable || r.count == 0 || r.channels == 0) {
      done(null)
      return
    }
    done(Prefix(item.mediaId, r.rate, r.channels, r.samples.copyOf(r.count), took, startUs.coerceAtLeast(0L)))
  }

  private fun release() {
    val p = player ?: return
    player = null
    runCatching { p.release() }
  }
}

/**
 * A way out for the sink that goes nowhere: every write taken whole at once,
 * and the time said to be as far as has been written. The player's clock is
 * this output's, so it runs as fast as the decoder does.
 */
@OptIn(UnstableApi::class)
private class Discarding(real: AudioOutputProvider) : ForwardingAudioOutputProvider(real) {
  override fun getAudioOutput(config: AudioOutputProvider.OutputConfig): AudioOutput = Nowhere(config)
}

@OptIn(UnstableApi::class)
private class Nowhere(private val config: AudioOutputProvider.OutputConfig) : AudioOutput {
  private val frameBytes = maxOf(1, Integer.bitCount(config.channelMask)) * 2
  private var frames = 0L
  private var parameters = PlaybackParameters.DEFAULT

  override fun play() {}
  override fun pause() {}

  override fun write(buffer: ByteBuffer, encodedAccessUnitCount: Int, presentationTimeUs: Long): Boolean {
    frames += buffer.remaining() / frameBytes
    buffer.position(buffer.limit())
    return true
  }

  override fun flush() {}
  override fun stop() {}
  override fun release() {}
  override fun setVolume(volume: Float) {}
  override fun isOffloadedPlayback(): Boolean = false
  override fun getAudioSessionId(): Int = config.audioSessionId
  override fun getSampleRate(): Int = config.sampleRate
  override fun getBufferSizeInFrames(): Long = (config.bufferSize / frameBytes).toLong()
  override fun getPositionUs(): Long = if (config.sampleRate > 0) frames * 1_000_000L / config.sampleRate else 0L
  override fun getPlaybackParameters(): PlaybackParameters = parameters
  override fun isStalled(): Boolean = false
  override fun addListener(listener: AudioOutput.Listener) {}
  override fun removeListener(listener: AudioOutput.Listener) {}
  override fun setPlaybackParameters(playbackParameters: PlaybackParameters) {
    parameters = playbackParameters
  }
  override fun setOffloadDelayPadding(delayInFrames: Int, paddingInFrames: Int) {}
  override fun setOffloadEndOfStream() {}
  override fun attachAuxEffect(effectId: Int) {}
  override fun setAuxEffectSendLevel(level: Float) {}
  override fun setPreferredDevice(device: android.media.AudioDeviceInfo?) {}
}

/**
 * Has the opening of the next song decoded, a little after a crossfade into
 * it is booked, which is as the song before it starts. Only then: with
 * crossfade off, on the last song and wherever else one song is not to run
 * into the next, there is nothing to mix, and ten seconds of a song were
 * decoded and held for nobody. On the main thread, as the booking is.
 */
@OptIn(UnstableApi::class)
internal class PrefixWatch(private val context: Context, private val main: ExoPlayer) {
  private val handler = Handler(Looper.getMainLooper())
  private var decoder: PrefixDecoder? = null
  private var decoding: String? = null
  private val later = Runnable { decodeNext() }

  /** [ids] are trimmed otherwise than they were: an opening decoded of one of them is of the wrong place. */
  fun forget(ids: Set<String>) {
    if (Prefixes.ready?.id in ids) Prefixes.ready = null
    if (decoding in ids) {
      decoder?.cancel()
      decoder = null
      decoding = null
    }
    booked(Mixing.plan)
  }

  /** What the crossfader has booked now, if anything. */
  fun booked(plan: MixPlan?) {
    handler.removeCallbacks(later)
    if (plan != null && Prefixes.ready?.id != plan.to && decoding != plan.to) handler.postDelayed(later, DECODE_AFTER_MS)
  }

  private fun decodeNext() {
    val index = main.nextMediaItemIndex
    if (index == C.INDEX_UNSET) return
    val item = main.getMediaItemAt(index)
    if (item.mediaId != Mixing.plan?.to) return
    decoder?.cancel()
    decoding = item.mediaId
    val made = PrefixDecoder(context, item) { prefix ->
      decoding = null
      decoder = null
      if (prefix == null) return@PrefixDecoder
      Prefixes.ready = prefix
      Log.i(TAG, "prefix ${prefix.id}: ${prefix.rate}/${prefix.channels}, ${prefix.frames} frames in ${prefix.decodedInMs} ms")
    }
    decoder = made
    made.start()
  }

  fun release() {
    handler.removeCallbacks(later)
    decoder?.cancel()
    decoder = null
    Prefixes.ready = null
  }
}
