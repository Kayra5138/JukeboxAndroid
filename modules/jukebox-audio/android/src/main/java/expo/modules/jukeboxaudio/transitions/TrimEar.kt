package expo.modules.jukeboxaudio.transitions

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Process
import expo.modules.jukeboxaudio.dj.Deck

/**
 * The trim card's ear (29 Dec): the song whole in memory, as a deck of the DJ
 * screen holds it, and played from wherever a finger takes one of its ends.
 *
 * Not the player's own machinery, nor a preview's: those open a file at a
 * place, which takes a fifth of a second or more each time, and a finger
 * moves sixty times in one. See [TrimReader] for what is heard when.
 *
 * It asks for the speaker as a preview does, when something is first heard
 * and not when the card opens, so the player pauses then; and stops when the
 * speaker is taken from it, or the headphones come out.
 */
internal class TrimEar(context: Context, trackId: String, lengthMs: Double, private val told: (Boolean) -> Unit) {
  companion object {
    /** The one there is, for the card's drawing of it. */
    @Volatile var open: TrimEar? = null
  }

  private val app = context.applicationContext
  private val manager = app.getSystemService(Context.AUDIO_SERVICE) as AudioManager
  private val outRate = manager.getProperty(AudioManager.PROPERTY_OUTPUT_SAMPLE_RATE)?.toIntOrNull() ?: 48_000
  private val burst = manager.getProperty(AudioManager.PROPERTY_OUTPUT_FRAMES_PER_BUFFER)?.toIntOrNull()?.takeIf { it > 0 } ?: 256

  val deck = Deck(app, trackId, listens = false)
  val reader = TrimReader(outRate, lengthMs)

  private val sound = object : TrimSound {
    override fun at(ms: Double, channel: Int): Float {
      val frame = ms * deck.songRate / 1000
      // Not decoded yet, or past the end of the file.
      return if (frame < 0 || frame >= deck.ready - 1) 0f else deck.sample(frame, channel) * deck.level
    }
  }

  private val lock = Object()
  @Volatile private var running = true
  private var hasSpeaker = false

  private val focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
    .setAudioAttributes(attributes())
    .setOnAudioFocusChangeListener { change ->
      if (change < 0) {
        // Asked for again at the next touch.
        if (change == AudioManager.AUDIOFOCUS_LOSS) hasSpeaker = false
        reader.stop()
      }
    }
    .build()

  private val unplugged = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) = reader.stop()
  }

  private val writer = Thread({ write() }, "trim-ear")

  init {
    app.registerReceiver(unplugged, IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY))
    writer.start()
  }

  /** Does [what] to what is heard, the speaker asked for first. Nothing where it is not given, as in a call. */
  fun hear(what: TrimReader.() -> Unit) {
    if (!hasSpeaker) {
      hasSpeaker = manager.requestAudioFocus(focus) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
      if (!hasSpeaker) return
    }
    reader.what()
    synchronized(lock) { lock.notifyAll() }
  }

  fun close() {
    running = false
    synchronized(lock) { lock.notifyAll() }
    runCatching { writer.join(500) }
    runCatching { app.unregisterReceiver(unplugged) }
    manager.abandonAudioFocusRequest(focus)
    deck.release()
  }

  private fun attributes() =
    AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build()

  private fun write() {
    Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_AUDIO)
    val least = AudioTrack.getMinBufferSize(outRate, AudioFormat.CHANNEL_OUT_STEREO, AudioFormat.ENCODING_PCM_FLOAT)
    val track = try {
      AudioTrack.Builder()
        .setAudioAttributes(attributes())
        .setAudioFormat(
          AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_FLOAT).setSampleRate(outRate)
            .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO).build()
        )
        .setPerformanceMode(AudioTrack.PERFORMANCE_MODE_LOW_LATENCY)
        .setTransferMode(AudioTrack.MODE_STREAM)
        .setBufferSizeInBytes(maxOf(least, burst * 8 * 2 * 4))
        .build()
    } catch (_: Exception) {
      // No output to be had: the ends are still moved, unheard.
      return
    }
    // Little enough waiting before the speaker that a finger is not behind what it hears, and more than the decks', as nothing is played in time to it.
    track.setBufferSizeInFrames(burst * 4)
    val out = FloatArray(burst * 2)
    var busy = false
    try {
      while (running) {
        if (reader.still) {
          // Nothing to play: what is in the buffer is let out by silence, and the output rests until something is.
          out.fill(0f)
          if (track.playState == AudioTrack.PLAYSTATE_PLAYING) {
            repeat(6) { track.write(out, 0, out.size, AudioTrack.WRITE_BLOCKING) }
            track.pause()
            track.flush()
          }
          if (busy) { busy = false; told(false) }
          synchronized(lock) { if (running && reader.still) lock.wait(500) }
          continue
        }
        if (track.playState != AudioTrack.PLAYSTATE_PLAYING) track.play()
        reader.render(sound, out, burst)
        if (reader.busy != busy) { busy = !busy; told(busy) }
        // An output that is gone, as when the sound service dies, is not written to for ever.
        if (track.write(out, 0, out.size, AudioTrack.WRITE_BLOCKING) < 0) break
      }
    } finally {
      if (busy) told(false)
      runCatching { track.release() }
    }
  }
}
