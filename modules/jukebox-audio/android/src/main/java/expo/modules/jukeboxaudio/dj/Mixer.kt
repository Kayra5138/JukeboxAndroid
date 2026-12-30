package expo.modules.jukeboxaudio.dj

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Process
import android.util.Log
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.sin

/**
 * The tempo a song of [bpm] plays at to keep to one playing at [theirs], as
 * a share of its own, or null where it cannot: either not known, or the two
 * too far apart. Counted to the nearer of their tempo, half of it or twice
 * it, as DJ software does (an 87 to a 174 is the one tempo), and only where
 * that is within the reach of the tempo fader ([range]): kept to
 * whatever the other was, a song was once played nearly half again as fast,
 * off the end of its fader and no longer itself (8 Dec, Kayra).
 */
internal fun syncShare(bpm: Double, theirs: Double, range: Double = Mixer.range): Double? {
  if (bpm <= 0 || theirs <= 0) return null
  var share = theirs / bpm
  while (share > kotlin.math.sqrt(2.0)) share /= 2
  while (share < 1 / kotlin.math.sqrt(2.0)) share *= 2
  return if (kotlin.math.abs(share - 1) <= range + 1e-9) share else null
}

/**
 * The DJ screen's sound: its two decks put together through the faders and
 * the crossfader, and written to the speaker a burst at a time through an
 * audio track of its own, on the system's fast path where it gives one.
 *
 * One output for both decks rather than one each, so that the two are mixed
 * sample by sample in step, as a mixer does, and not by the system at
 * whatever moment each of two tracks happened to be written.
 */
internal object Mixer {
  /** The decks, A and B; empty until a song is put on one. */
  val decks = java.util.concurrent.atomic.AtomicReferenceArray<Deck?>(2)
  /** Each deck's channel fader, 0 to 1. */
  val volumes = doubleArrayOf(1.0, 1.0)
  /** Each channel's knobs: the mixer's, which stay where they are turned whatever song is put on the deck. */
  val eqs = arrayOf(DeckEq(), DeckEq())
  /** Each channel's effect, played on its pad, after its knobs and before its fader. */
  val fxs = arrayOf(DeckFx(), DeckFx())
  /** How far either deck's tempo goes either way, as a share of its own speed: ±8 %, ±16 % or ±50 % (8 Dec, Kayra). */
  @Volatile var range = TEMPO_RANGE
    private set
  /**
   * Tempo blend (8 Dec, Kayra; djay's "Sync + Tempo blend"): both decks at
   * one tempo, which goes from deck A's own to deck B's as the crossfader
   * goes from A to B, so that the song coming in ends at its own tempo and
   * the one going out has gone there with it. Within the reach of the tempo
   * faders; B's tempo counted to the nearer of itself, half or twice it.
   */
  @Volatile var blend = false
    private set

  fun setBlend(on: Boolean) {
    blend = on
    // Both at one tempo from now on, and B's beat put where A's falls.
    if (on) {
      blendTempos()
      val a = decks.get(0)
      val b = decks.get(1)
      if (a != null && b != null && a.bpm > 0 && b.bpm > 0) {
        val mine = b.beatShare(b.at * 1000 / b.songRate)
        val theirs = a.beatShare(a.at * 1000 / a.songRate)
        var by = theirs - mine
        if (by > 0.5) by -= 1
        if (by < -0.5) by += 1
        b.shift(by * 60_000.0 / b.bpm / 1000 * b.songRate)
      }
    }
  }

  /** Each deck's tempo for the crossfader where it is, under [blend]. */
  private fun blendTempos() {
    val a = decks.get(0) ?: return
    val b = decks.get(1) ?: return
    if (a.bpm <= 0 || b.bpm <= 0) return
    var bOwn = b.bpm
    while (bOwn / a.bpm > kotlin.math.sqrt(2.0)) bOwn /= 2
    while (bOwn / a.bpm < 1 / kotlin.math.sqrt(2.0)) bOwn *= 2
    val x = across.coerceIn(0.0, 1.0)
    val now = a.bpm + (bOwn - a.bpm) * x
    a.tempo = now / a.bpm
    b.tempo = now / bOwn
  }

  /** Whether loops and hot cues are put on the beat, and hot cues jumped to in step (quantize). */
  @Volatile var quantize = true

  /** Whether a deck played faster or slower keeps its pitch ([KeyLock]). */
  @Volatile var keyLock = true

  /** The tempo fader's reach, both decks' tempos brought inside it. */
  fun setRange(value: Double) {
    range = value.coerceIn(0.02, 0.5)
    for (side in 0 until decks.length()) decks.get(side)?.let { it.tempo = it.tempo }
  }

  /** The crossfader, from all A (0) to all B (1). */
  @Volatile var across = 0.5

  @Volatile var outRate = 48_000
    private set
  @Volatile var burst = 256
    private set
  @Volatile var bufferFrames = 0
    private set
  @Volatile var fast = false
    private set
  @Volatile var underruns = 0
    private set

  private var track: AudioTrack? = null
  private var writer: Thread? = null
  @Volatile private var running = false

  /** The output opened and playing (silence, until a deck plays): once, when the screen opens. */
  @Synchronized
  fun open(context: Context) {
    if (running) return
    // A mixer as it is found: faders up, crossfader in the middle, knobs straight.
    volumes.fill(1.0)
    across = 0.5
    blend = false
    for (fx in fxs) {
      fx.on = false
      // The slicer first, as the pads open (9 Dec, Kayra).
      fx.kind = DeckFx.Kind.SLICER
    }
    for (eq in eqs) {
      eq.bass = 0.5
      eq.mid = 0.5
      eq.filter = 0.5
    }
    val manager = context.applicationContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    outRate = manager.getProperty(AudioManager.PROPERTY_OUTPUT_SAMPLE_RATE)?.toIntOrNull() ?: 48_000
    burst = manager.getProperty(AudioManager.PROPERTY_OUTPUT_FRAMES_PER_BUFFER)?.toIntOrNull()?.takeIf { it > 0 } ?: 256
    val least = AudioTrack.getMinBufferSize(outRate, AudioFormat.CHANNEL_OUT_STEREO, AudioFormat.ENCODING_PCM_FLOAT)
    val made = AudioTrack.Builder()
      .setAudioAttributes(
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build()
      )
      .setAudioFormat(
        AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_FLOAT).setSampleRate(outRate)
          .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO).build()
      )
      .setPerformanceMode(AudioTrack.PERFORMANCE_MODE_LOW_LATENCY)
      .setTransferMode(AudioTrack.MODE_STREAM)
      .setBufferSizeInBytes(maxOf(least, burst * 8 * 2 * 4))
      .build()
    fast = made.performanceMode == AudioTrack.PERFORMANCE_MODE_LOW_LATENCY
    // As little waiting in front of the speaker as it plays without gaps: two bursts, more as gaps are heard.
    bufferFrames = made.setBufferSizeInFrames(burst * 2).takeIf { it > 0 } ?: made.bufferSizeInFrames
    track = made
    running = true
    writer = Thread({ write(made) }, "dj-mixer").also { it.start() }
    Log.i(TAG, "mixer: $outRate Hz, burst $burst, buffer $bufferFrames frames, fast $fast")
  }

  /** Everything let go of: the output, and both decks with their songs. */
  @Synchronized
  fun close() {
    running = false
    runCatching { writer?.join(500) }
    writer = null
    track?.let {
      runCatching { it.stop() }
      runCatching { it.release() }
    }
    track = null
    for (side in 0 until decks.length()) decks.getAndSet(side, null)?.release()
  }

  /** A song on deck [side], in place of whatever was on it. */
  fun load(context: Context, side: Int, trackId: String): Deck {
    val deck = Deck(context, trackId)
    decks.getAndSet(side, deck)?.release()
    return deck
  }

  /** The tempo [deck] plays at to keep to [other], or null where it cannot: see [syncShare]. */
  fun keepingTo(deck: Deck, other: Deck): Double? = syncShare(deck.bpm, other.playingBpm)

  /**
   * Deck [side] put in step with the other: its tempo to the other's
   * ([keepingTo]; kept there while [Deck.synced]), and its beat moved to
   * fall where the other's does, by the least it can be. False, and nothing
   * done, where it cannot keep to the other.
   */
  fun align(side: Int): Boolean {
    val deck = decks.get(side) ?: return false
    val other = decks.get(1 - side) ?: return false
    deck.tempo = keepingTo(deck, other) ?: return false
    val mine = deck.beatShare(deck.at * 1000 / deck.songRate)
    val theirs = other.beatShare(other.at * 1000 / other.songRate)
    var by = theirs - mine
    if (by > 0.5) by -= 1
    if (by < -0.5) by += 1
    deck.shift(by * 60_000.0 / deck.bpm / 1000 * deck.songRate)
    return true
  }

  // Both decks played or stopped at once, asked for here and done by the mixer's thread at the start of a burst.
  @Volatile private var bothOn = false
  @Volatile private var bothAsked = 0
  private var bothDone = 0

  /**
   * Both decks played or stopped together (9 Dec, Kayra): at the start of
   * the same burst, so that neither is a burst ahead of the other, which the
   * two set one after the other from JavaScript could be. One kept to the
   * other, or both under [blend], starts in step with it.
   */
  fun playBoth(on: Boolean) {
    bothOn = on
    bothAsked++
  }

  /** Deck [side] played or stopped; played while it keeps to the other, or under [blend], it starts in step with it. */
  fun play(side: Int, on: Boolean) {
    val deck = decks.get(side) ?: return
    if (on && (deck.synced || blend) && decks.get(1 - side)?.playing == true) align(side)
    deck.playing = on
  }

  /** Deck [side] emptied, after its song could not be read. */
  fun unload(side: Int, deck: Deck) {
    decks.compareAndSet(side, deck, null)
    deck.release()
  }

  private fun write(track: AudioTrack) {
    Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_AUDIO)
    val out = FloatArray(burst * 2)
    val one = FloatArray(burst * 2)
    val motor = 1 - exp(-burst.toDouble() / outRate / MOTOR_S)
    var blocks = 0
    var gaps = 0
    track.play()
    while (running) {
      out.fill(0f)
      // Equal power across the crossfader: as loud in the middle, both halfway, as at either end.
      val x = across.coerceIn(0.0, 1.0)
      val gains = doubleArrayOf(cos(x * PI / 2) * volumes[0], sin(x * PI / 2) * volumes[1])
      if (bothAsked != bothDone) {
        bothDone = bothAsked
        val a = decks.get(0)
        val b = decks.get(1)
        if (bothOn && a != null && b != null) {
          // The one kept to the other put in step first, then both set going in this same burst.
          if (b.synced || blend) align(1) else if (a.synced) align(0)
        }
        a?.playing = bothOn
        b?.playing = bothOn
      }
      if (blend) blendTempos()
      for (side in 0 until decks.length()) {
        val deck = decks.get(side) ?: continue
        // A deck kept to the other's tempo follows it as it changes.
        val other = decks.get(1 - side)
        // Where the other goes past what this one can keep to, it stays at the end of its fader.
        if (!blend && deck.synced && other != null) keepingTo(deck, other)?.let { deck.tempo = it }
        val fx = fxs[side]
        // The record's own effects: braked or reversed while the finger is on the pad.
        deck.motion = if (!fx.on) 0 else when (fx.kind) {
          DeckFx.Kind.BRAKE -> 1
          DeckFx.Kind.REVERSE -> 2
          else -> 0
        }
        deck.brakeS = 0.3 + fx.x * 2.7
        // Where in its beats the burst starts, and how far each frame goes, for the slicer.
        val beatAt = if (deck.bpm > 0) (deck.at * 1000 / deck.songRate - deck.firstBeatMs) / (60_000.0 / deck.bpm) else Double.NaN
        val beatStep = if (deck.playingBpm > 0) deck.playingBpm / 60.0 / outRate else Double.NaN
        one.fill(0f)
        deck.render(one, burst, outRate, 1f, motor)
        eqs[side].process(one, burst, outRate)
        fx.process(one, burst, outRate, if (deck.playingBpm > 0) 60.0 / deck.playingBpm else 0.0, beatAt, beatStep)
        val gain = gains[side].toFloat()
        for (at in out.indices) out[at] += one[at] * gain
      }
      // Two songs at full can add up to more than the speaker takes: what goes over is rounded off rather than cut.
      for (at in out.indices) {
        val s = out[at]
        if (abs(s) > 0.8f) out[at] = (if (s > 0) 1f else -1f) * (0.8f + 0.2f * kotlin.math.tanh((abs(s) - 0.8f) / 0.2f))
      }
      // What is heard, kept where the mix is being recorded.
      MixRecorder.offer(out, burst)
      track.write(out, 0, out.size, AudioTrack.WRITE_BLOCKING)
      // Every second or so, a burst more of waiting for every gap heard since.
      if (++blocks % 200 == 0) {
        val now = track.underrunCount
        if (now > gaps && bufferFrames < track.bufferCapacityInFrames) {
          bufferFrames = track.setBufferSizeInFrames(bufferFrames + burst)
          Log.i(TAG, "mixer: gaps heard, buffer now $bufferFrames frames")
        }
        gaps = now
        underruns = now
      }
    }
  }
}
