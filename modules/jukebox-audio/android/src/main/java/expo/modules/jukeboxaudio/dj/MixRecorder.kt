package expo.modules.jukeboxaudio.dj

import android.content.ContentValues
import android.content.Context
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import android.os.Environment
import android.os.Process
import android.provider.MediaStore
import android.util.Log
import java.io.File
import java.nio.ByteOrder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.atomic.AtomicInteger

/** How good the mix is kept: AAC at this many bits a second, as good as anything else on the phone. */
private const val BITRATE = 256_000

/** How much of the mix waits between the mixer and the encoder at most, in seconds: far more than the encoder ever falls behind. */
private const val WAITING_S = 10

/** The folder under Music the mixes are kept in. */
private const val FOLDER = "DJ mixes"

/**
 * The DJ screen's mix kept (9 Dec, Kayra): everything that goes to the
 * speaker, both decks through the mixer and its effects, written as it is
 * played to an AAC file, and when it is stopped put among the phone's music
 * in Music/DJ mixes.
 *
 * The mixer's thread only copies each burst into a ring ([offer]), which
 * costs it nothing it could miss a burst for; a thread of its own takes from
 * the ring, encodes and writes. The file is made in the app's own cache and
 * copied into the media store when it is done, hidden there until it is
 * whole, so that nothing sees half a mix.
 */
internal object MixRecorder {
  @Volatile var recording = false
    private set
  /** How many frames have been kept, for the time shown beside the button. */
  @Volatile var frames = 0L
    private set
  @Volatile var rate = 48_000
    private set

  // The ring: stereo shorts, written by the mixer's thread at [written], read by the encoder's at [read].
  private var ring = ShortArray(0)
  private val written = AtomicInteger(0)
  private val read = AtomicInteger(0)
  private var worker: Thread? = null
  private var file: File? = null
  private var started = 0L

  /** Kept from now, the mixer playing at [outRate]. */
  @Synchronized
  fun start(context: Context, outRate: Int) {
    if (recording) return
    rate = outRate
    ring = ShortArray(WAITING_S * outRate * 2)
    written.set(0)
    read.set(0)
    frames = 0
    started = System.currentTimeMillis()
    val into = File(context.cacheDir, "dj-mix.m4a").also { it.delete() }
    file = into
    recording = true
    worker = Thread({ encode(into) }, "dj-mix-recorder").also { it.start() }
  }

  /** The burst the mixer has just played, [count] stereo frames of [out]: the mixer's thread only. */
  fun offer(out: FloatArray, count: Int) {
    if (!recording) return
    val size = ring.size
    var at = written.get()
    for (index in 0 until count * 2) {
      ring[at] = (out[index].coerceIn(-1f, 1f) * 32767).toInt().toShort()
      at = if (at + 1 == size) 0 else at + 1
    }
    written.set(at)
    frames += count
  }

  /**
   * Stopped, the file finished and put among the phone's music; its name, or
   * null where nothing was kept or it could not be written.
   */
  fun stop(context: Context): String? {
    val thread = synchronized(this) {
      if (!recording) return null
      recording = false
      worker
    }
    runCatching { thread?.join(5_000) }
    val made = file ?: return null
    if (!made.isFile || made.length() == 0L || frames < rate) {
      made.delete()
      return null
    }
    val name = "DJ mix " + SimpleDateFormat("yyyy-MM-dd HH.mm", Locale.ROOT).format(Date(started)) + ".m4a"
    val resolver = context.contentResolver
    val details = ContentValues().apply {
      put(MediaStore.Audio.Media.DISPLAY_NAME, name)
      put(MediaStore.Audio.Media.MIME_TYPE, "audio/mp4")
      put(MediaStore.Audio.Media.TITLE, name.removeSuffix(".m4a"))
      put(MediaStore.Audio.Media.RELATIVE_PATH, "${Environment.DIRECTORY_MUSIC}/$FOLDER")
      put(MediaStore.Audio.Media.IS_PENDING, 1)
    }
    val target = resolver.insert(MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), details) ?: return null
    return runCatching {
      resolver.openOutputStream(target).use { into -> made.inputStream().use { it.copyTo(into ?: error("no way in")) } }
      resolver.update(target, ContentValues().apply { put(MediaStore.Audio.Media.IS_PENDING, 0) }, null, null)
      made.delete()
      name
    }.getOrElse {
      // A half-written mix is worse than none: it would stand in the library as a song that cannot be played.
      Log.w(TAG, "mix: could not be kept", it)
      resolver.delete(target, null, null)
      null
    }
  }

  private fun encode(into: File) {
    Process.setThreadPriority(Process.THREAD_PRIORITY_AUDIO)
    val format = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, rate, 2).apply {
      setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
      setInteger(MediaFormat.KEY_BIT_RATE, BITRATE)
      setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16_384)
    }
    val codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
    val muxer = MediaMuxer(into.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
    var track = -1
    var muxing = false
    var fed = 0L
    val info = MediaCodec.BufferInfo()
    try {
      codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
      codec.start()
      var ended = false
      var done = false
      while (!done) {
        if (!ended) {
          val input = codec.dequeueInputBuffer(5_000)
          if (input >= 0) {
            // In the phone's own byte order, as the encoder reads samples; a buffer is big-endian until told.
            val buffer = codec.getInputBuffer(input)!!.order(ByteOrder.nativeOrder())
            buffer.clear()
            val size = ring.size
            val from = read.get()
            val to = written.get()
            val waiting = if (to >= from) to - from else to + size - from
            val take = minOf(waiting, buffer.capacity() / 2)
            if (take == 0 && !recording) {
              // Stopped and everything taken: the end of the mix.
              codec.queueInputBuffer(input, 0, 0, fed * 1_000_000 / rate, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
              ended = true
            } else {
              var at = from
              for (index in 0 until take) {
                buffer.putShort(ring[at])
                at = if (at + 1 == size) 0 else at + 1
              }
              read.set(at)
              codec.queueInputBuffer(input, 0, take * 2, fed * 1_000_000 / rate, 0)
              fed += take / 2
              if (take == 0) Thread.sleep(5)
            }
          }
        }
        val output = codec.dequeueOutputBuffer(info, 5_000)
        when {
          output == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
            track = muxer.addTrack(codec.outputFormat)
            muxer.start()
            muxing = true
          }
          output >= 0 -> {
            val data = codec.getOutputBuffer(output)!!
            if (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0) info.size = 0
            if (info.size > 0 && muxing) muxer.writeSampleData(track, data, info)
            codec.releaseOutputBuffer(output, false)
            if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) done = true
          }
        }
      }
    } catch (error: Throwable) {
      Log.w(TAG, "mix: encoding stopped", error)
    } finally {
      runCatching { codec.stop() }
      runCatching { codec.release() }
      runCatching { if (muxing) muxer.stop() }
      runCatching { muxer.release() }
    }
  }
}
