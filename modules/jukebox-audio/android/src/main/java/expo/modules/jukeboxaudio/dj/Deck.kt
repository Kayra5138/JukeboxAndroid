package expo.modules.jukeboxaudio.dj

import android.content.ContentUris
import android.content.Context
import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.provider.MediaStore
import android.util.Log
import expo.modules.jukeboxaudio.loudness.FileGain
import expo.modules.jukeboxaudio.loudness.LoudnessMeter
import expo.modules.jukeboxaudio.loudness.LoudnessStore
import expo.modules.jukeboxaudio.loudness.Measure
import expo.modules.jukeboxaudio.loudness.REFERENCE_LUFS
import expo.modules.jukeboxaudio.loudness.appliedDb
import expo.modules.jukeboxaudio.loudness.factor
import java.nio.ByteOrder
import kotlin.math.abs
import kotlin.math.floor

internal const val TAG = "JukeboxDj"

/** Longer than a song played on a deck; what it takes in memory is two shorts a frame. */
private const val MOST_SECONDS = 12 * 60

/** How quickly the platter's motor brings the record to its speed, or to a stop: a time constant, in seconds. */
internal const val MOTOR_S = 0.06

/** How closely the record follows a finger on it: the time it takes to close most of the gap, in seconds. */
internal const val FOLLOW_S = 0.012

/** How much of the way to the speed the finger asks for the record goes in one block, smoothing the steps between touches. */
private const val FOLLOW_SMOOTH = 0.45

/** The fastest a finger turns the record, as many times its own speed. */
private const val FASTEST = 12.0

/** How far the tempo fader goes either way at first, as a share of the song's own speed: a turntable's narrower range, ±8 %. */
internal const val TEMPO_RANGE = 0.08

/** How far a press of a bend button pushes the record faster or holds it back, as a share of its tempo. */
private const val BEND = 0.04

/** How long the record's own sound and the key-locked one are faded across when one gives way to the other, in seconds. */
private const val LOCK_BLEND_S = 0.01

/** How long a loop's end is faded into its start, in seconds: long enough that the join is not a click, short enough not to be heard as a fade. */
private const val LOOP_JOIN_S = 0.004

/** The shortest loop, in seconds, so that a region drawn by mistake as a sliver does not buzz. */
private const val SHORTEST_LOOP_S = 0.1

/** How finely the song's loudness is kept for its waveform: a value every hundredth of a second. */
internal const val PEAKS_A_SECOND = 100

/**
 * One deck of the DJ screen: a song held whole in memory, and its place in
 * it, moved by a motor or by a finger. Played by the [Mixer], which asks
 * each deck for a burst at a time and puts the two together.
 *
 * The player plays a song forward at one speed and has no way of playing it
 * backward or at whatever speed a hand moves, which is what a record under
 * a finger is. So the song is decoded here, to stereo samples, from the
 * front as it plays, and read at a place that moves by a speed of its own:
 * the motor's, which eases to the record's speed or to a stop as a
 * turntable's does, or a finger's, the speed that keeps the place where the
 * finger has turned the record to (8 Dec: the first prototype, one deck,
 * felt right and was 8 ms behind the finger).
 */
internal class Deck(
  context: Context,
  private val trackId: String,
  /** Whether its tempo and key are listened for once it is decoded: not for a song only being trimmed (`TrimEar`). */
  private val listens: Boolean = true
) : KeyLock.Source {
  private val app = context.applicationContext

  // The song, filled from the front by the decoder: stereo, a frame two shorts.
  @Volatile private var pcm = ShortArray(0)
  /** How many frames of it are there to be played. */
  @Volatile var ready = 0
    private set
  /** How long the song is: what the file says, then, once it is all decoded, what it was. */
  @Volatile var durationMs = 0L
    private set
  @Volatile var songRate = 44_100
    private set
  @Volatile var decoded = false
    private set
  @Volatile var failed = false
    private set
  /** How loud each hundredth of a second is, 0 to 255, filled as the song is decoded: its waveform. */
  @Volatile var peaks = ByteArray(0)
    private set
  @Volatile var peaksReady = 0
    private set

  /** The song's tempo and where its first beat falls, once it is decoded and listened to ([Beats]); 0 until then, or where none was found. */
  @Volatile var bpm = 0.0
    private set
  @Volatile var firstBeatMs = 0.0
    private set
  /** The song's key, 0 to 11 major from C and 12 to 23 minor, once it is listened to ([Keys]); -1 until then or where none was heard. */
  @Volatile var key = -1
    private set

  /** The song's tempo as somebody has said it is, over what was found: a song read at half its speed or twice it, put right. */
  @Volatile private var saidBpm = 0.0
  /** Where somebody has said its first beat is, over what was found; negative while nobody has. */
  @Volatile private var saidFirstBeat = -1.0

  /**
   * A bend button held: -1 holding the record back, 1 pushing it on, 0
   * neither (8 Dec, Kayra). For as long as it is held the record turns that
   * much slower or faster than its tempo, to bring its beat back in step by
   * ear, as a DJ's hand on the platter's edge does.
   */
  @Volatile var bend = 0

  /**
   * What an effect pad does to the record itself (8 Dec, Kayra's list),
   * while a finger is on it: 1 brake, the record slowing to a stop over
   * [brakeS] seconds as a turntable switched off does; 2 reverse, the record
   * played backwards and, let go, on from where it would have been had it
   * gone on forwards all along (slip, as a DJ's censor). 0 neither.
   */
  @Volatile var motion = 0
  @Volatile var brakeS = 1.0

  // Asked for, from the screen and the platter.
  @Volatile var playing = false
  /** Whether the deck keeps to the other's tempo ([Mixer]). */
  @Volatile var synced = false
  /**
   * The speed the motor turns the record at, as a share of its own: the
   * pitch fader. Never past its ends ([Mixer.range]), whatever sets it: a
   * sync to a song far off in tempo once played one nearly half again as
   * fast, off the end of its fader and no longer itself (8 Dec, Kayra).
   */
  @Volatile var tempo = 1.0
    set(value) {
      field = value.coerceIn(1 - Mixer.range, 1 + Mixer.range)
    }
  /** Whether a finger is on the record, and how far it has turned it since it took hold, in frames of the song. */
  @Volatile var held = false
    private set
  @Volatile var turned = 0.0
  /** Counted at each new hold, so that a finger lifted and put down again between two bursts is a new hold. */
  @Volatile private var holds = 0
  @Volatile private var jumpTo = 0.0
  @Volatile private var jumps = 0
  @Volatile private var stopAtJump = false
  @Volatile private var shiftBy = 0.0
  @Volatile private var shifts = 0

  /** The loop, in frames of the song, where there is one: played on past its end, the deck goes back to its start. */
  @Volatile var looping = false
    private set
  @Volatile var loopStart = 0.0
    private set
  @Volatile var loopEnd = 0.0
    private set

  // Where it is, for the screen and the platter: the place in the song, in frames, and the speed, as a share of its own.
  @Volatile var at = 0.0
    private set
  @Volatile var speed = 0.0
    private set

  @Volatile private var running = true
  private val decoder = Thread({ decode() }, "dj-decode").also { it.start() }

  // Kept by the mixer's thread alone, between one burst and the next.
  private var place = 0.0
  private var pace = 0.0
  private var holding = -1
  private var grabbedAt = 0.0
  private var jumped = 0
  private var shifted = 0
  // Reverse's slip, kept by the mixer's thread: what it was doing, and where the song would be had it gone on forwards.
  private var motionWas = 0
  private var slipAt = 0.0

  // Key lock, made when the mixer's rate is first known, and how far over to it the sound is: 0 the record's own, 1 key-locked.
  private var keyLock: KeyLock? = null
  private var lockedShare = 0f
  private val lockedFrame = FloatArray(2)
  // Where the song would have gone on past the loop's end, faded out over the join, and for how many frames more.
  private var ghost = 0.0
  private var ghostLeft = 0

  /** A finger on the record. */
  fun hold() {
    turned = 0.0
    holds++
    held = true
  }

  fun letGo() {
    held = false
  }

  /**
   * What the song is multiplied by to be as loud as every other: the
   * player's own measure, ReplayGain 2.0's -18 LUFS, and never past its
   * loudest sample (8 Dec, Kayra: two songs on the decks were not as loud).
   * 1 until it is known.
   */
  @Volatile var level = 1f
    private set
  // The level as it is played, moved towards [level] a little every frame: a level learned while the song plays is not a jump.
  private var levelNow = 1f

  /** The song's tempo put right by hand, kept over what is found when it is listened to. */
  fun setBpm(value: Double) {
    if (value <= 0) return
    saidBpm = value
    bpm = value
  }

  /** The first beat put [byMs] later (earlier where it is less than nought), kept over what is found; where it is now. */
  fun shiftGrid(byMs: Double): Double {
    if (bpm <= 0) return firstBeatMs
    val beat = 60_000.0 / bpm
    val moved = (firstBeatMs + byMs) % beat
    return setFirstBeat(if (moved < 0) moved + beat else moved)
  }

  /** Where the deck is now said to be the first beat of a bar, kept over what is found; where the grid's first beat is now. */
  fun gridHere(): Double {
    if (bpm <= 0) return firstBeatMs
    val bar = 4 * 60_000.0 / bpm
    val here = at * 1000 / songRate
    return setFirstBeat(here - bar * kotlin.math.floor(here / bar))
  }

  /** The first beat where somebody said it is, kept over what is found when the song is listened to; where it is. */
  fun setFirstBeat(ms: Double): Double {
    saidFirstBeat = ms
    firstBeatMs = ms
    return ms
  }

  /** Played at [target] beats a minute, as far as its tempo goes either way. */
  fun playAt(target: Double) {
    if (bpm <= 0 || target <= 0) return
    tempo = target / bpm
  }

  /** Its tempo as it plays now, or 0 where its beat is not known. */
  val playingBpm: Double get() = if (bpm > 0) bpm * tempo else 0.0

  /** How far through a beat it is, 0 to 1, from [atMs] into the song; only where the beat is known. */
  fun beatShare(atMs: Double): Double {
    val beats = (atMs - firstBeatMs) / (60_000.0 / bpm)
    return beats - kotlin.math.floor(beats)
  }

  /** Which beat of four it is on, from the first beat of the song, or -1 where the beat is not known. */
  fun beatOfBar(atMs: Double): Int {
    if (bpm <= 0) return -1
    val beats = kotlin.math.floor((atMs - firstBeatMs) / (60_000.0 / bpm)).toLong()
    return Math.floorMod(beats, 4L).toInt()
  }

  /**
   * A loop of [beats] beats from the beat nearest where the deck is (two
   * seconds from where it is, where the beat is not known): the Loop button
   * (8 Dec, Kayra).
   */
  fun loopHere(beats: Int) {
    val here = at
    if (bpm > 0 && Mixer.quantize) {
      val beat = 60.0 / bpm * songRate
      val first = firstBeatMs / 1000 * songRate
      val start = first + Math.round((here - first) / beat) * beat
      loop(maxOf(0.0, start), maxOf(0.0, start) + beats * beat, jump = false)
    } else loop(here, here + 2.0 * songRate, jump = false)
  }

  /**
   * A loop from [startFrames] to [endFrames], its ends put on the nearest
   * beats where the beat is known: drawn on the whole song (8 Dec, Kayra).
   * Played from its start where [jump].
   */
  fun loopBetween(startFrames: Double, endFrames: Double, jump: Boolean) {
    var start = minOf(startFrames, endFrames)
    var end = maxOf(startFrames, endFrames)
    if (bpm > 0 && Mixer.quantize) {
      val beat = 60.0 / bpm * songRate
      val first = firstBeatMs / 1000 * songRate
      start = first + Math.round((start - first) / beat) * beat
      end = first + Math.round((end - first) / beat) * beat
      if (end <= start) end = start + beat
    }
    loop(maxOf(0.0, start), end, jump)
  }

  private fun loop(start: Double, end: Double, jump: Boolean) {
    if (end - start < SHORTEST_LOOP_S * songRate) return
    loopStart = start
    loopEnd = minOf(end, maxOf(start + 1, ready - 2.0))
    looping = true
    if (jump) jump(start, stop = false)
  }

  fun endLoop() {
    looping = false
  }

  /**
   * Where a hot cue goes if set now, in milliseconds: where the deck is, or
   * with [Mixer.quantize] the nearest beat to it (8 Dec, Kayra).
   */
  fun cueHere(): Double {
    val here = at * 1000 / songRate
    if (!Mixer.quantize || bpm <= 0) return here
    val beat = 60_000.0 / bpm
    return maxOf(0.0, firstBeatMs + Math.round((here - firstBeatMs) / beat) * beat)
  }

  /**
   * To the hot cue at [ms], playing on if it was. With [Mixer.quantize] and
   * the beat known, as far into its beat as the deck is into the beat it is
   * on now, so that the beat goes on unbroken and in step with the other deck.
   */
  fun toCue(ms: Double) {
    var to = ms
    if (Mixer.quantize && bpm > 0) to += beatShare(at * 1000 / songRate) * 60_000.0 / bpm
    seek(to / 1000 * songRate)
  }

  /** To [frames] into the song, playing on if it was. */
  fun seek(frames: Double) = jump(frames.coerceIn(0.0, (ready - 1).coerceAtLeast(0).toDouble()), stop = false)

  /** On by [frames] from wherever it is when the next burst is played: a beat put in step with another's, exactly. */
  fun shift(frames: Double) {
    shiftBy = frames
    shifts++
  }

  private fun jump(frames: Double, stop: Boolean) {
    jumpTo = frames
    stopAtJump = stop
    jumps++
  }

  fun release() {
    running = false
    runCatching { decoder.join(500) }
  }

  /**
   * The next [frames] of the deck at [outRate], times [gain], added into
   * [out] (stereo). Called by the mixer's thread only.
   */
  fun render(out: FloatArray, frames: Int, outRate: Int, gain: Float, motor: Double) {
    val normal = songRate.toDouble() / outRate
    if (jumps != jumped) {
      jumped = jumps
      place = jumpTo
      if (stopAtJump) pace = 0.0
    }
    if (shifts != shifted) {
      shifted = shifts
      place = (place + shiftBy).coerceAtLeast(0.0)
    }
    val next = if (held) {
      val hold = holds
      if (hold != holding) {
        holding = hold
        grabbedAt = place
      }
      val follow = 1.0 / (FOLLOW_S * outRate)
      val wanted = ((grabbedAt + turned - place) * follow).coerceIn(-FASTEST * normal, FASTEST * normal)
      pace + (wanted - pace) * FOLLOW_SMOOTH
    } else {
      holding = -1
      val moving = motion
      // Reverse let go of: on from where the song would have got to, going forwards, at once.
      if (motionWas == 2 && moving != 2) {
        place = slipAt.coerceIn(0.0, (ready - 1).coerceAtLeast(0).toDouble())
        pace = normal * tempo
      }
      if (moving == 2 && motionWas != 2) slipAt = place
      motionWas = moving
      when {
        !playing -> pace + (0.0 - pace) * motor
        // Slowing at an even rate, to a stop in the time asked for, as a turntable switched off.
        moving == 1 -> maxOf(0.0, pace - normal * tempo * frames / (brakeS * outRate))
        moving == 2 -> pace + (-normal * tempo - pace) * motor
        else -> pace + (normal * tempo * (1 + bend * BEND) - pace) * motor
      }
    }
    // Under reverse, where the song would be going forwards goes on all the same.
    if (motionWas == 2) slipAt += normal * tempo * frames
    val sound = pcm
    val last = ready - 1
    /*
      Key-locked only while the motor turns the record at its tempo: a
      finger on it, or the record coming up to speed or slowing to a stop,
      is the record's own sound, pitch and all, as it is on a turntable with
      Master Tempo. At its own speed there is nothing to keep.
    */
    val target = normal * tempo * (1 + bend * BEND)
    val keyed = Mixer.keyLock && playing && !held && kotlin.math.abs(target / normal - 1) > 1e-4 &&
      kotlin.math.abs(next - target) <= target * 1e-3
    val lock = keyLock ?: KeyLock(outRate).also { keyLock = it }
    if (keyed && lockedShare == 0f) lock.reset()
    val blendStep = 1f / (LOCK_BLEND_S * outRate).toFloat()
    if (last >= 3) {
      for (frame in 0 until frames) {
        val step = pace + (next - pace) * (frame + 1) / frames
        val whole = floor(place).toInt()
        val part = (place - whole).toFloat()
        var left = hermite(sound, whole, last, 0, part)
        var right = hermite(sound, whole, last, 1, part)
        lockedShare = if (keyed) minOf(1f, lockedShare + blendStep) else maxOf(0f, lockedShare - blendStep)
        if (lockedShare > 0f) {
          lock.next(this, place, normal, step, lockedFrame, 0)
          left += (lockedFrame[0] - left) * lockedShare
          right += (lockedFrame[1] - right) * lockedShare
        }
        if (ghostLeft > 0) {
          // Over the join, the start of the loop faded in under its end faded out.
          val share = ghostLeft.toFloat() / (LOOP_JOIN_S * outRate).toFloat()
          val ghostWhole = floor(ghost).toInt()
          val ghostPart = (ghost - ghostWhole).toFloat()
          left = left * (1 - share) + hermite(sound, ghostWhole, last, 0, ghostPart) * share
          right = right * (1 - share) + hermite(sound, ghostWhole, last, 1, ghostPart) * share
          ghost += step
          ghostLeft--
        }
        levelNow += (level - levelNow) * 0.0005f
        out[frame * 2] += gain * levelNow * left
        out[frame * 2 + 1] += gain * levelNow * right
        place += step
        // Played on past the loop's end, back to its start; not where a finger takes it back, which goes where the finger does.
        if (looping && step > 0 && place >= loopEnd && place - step < loopEnd) {
          ghost = place
          ghostLeft = (LOOP_JOIN_S * outRate).toInt()
          place -= loopEnd - loopStart
        }
        if (place < 0) place = 0.0
        if (place > last) {
          place = last.toDouble()
          if (decoded) playing = false
        }
      }
    }
    pace = next
    at = place
    speed = pace / normal
  }

  /** The song at [place], for [KeyLock]: the mixer's thread only, while it renders. */
  override fun sample(place: Double, channel: Int): Float {
    val last = ready - 1
    if (last < 3) return 0f
    val whole = floor(place).toInt()
    return hermite(pcm, whole, last, channel, (place - whole).toFloat())
  }

  /** One channel of the song at a place between two frames, read from the four round it on a curve. */
  private fun hermite(sound: ShortArray, whole: Int, last: Int, channel: Int, t: Float): Float {
    val a = sound[(whole - 1).coerceIn(0, last) * 2 + channel] / 32768f
    val b = sound[whole.coerceIn(0, last) * 2 + channel] / 32768f
    val c = sound[(whole + 1).coerceIn(0, last) * 2 + channel] / 32768f
    val d = sound[(whole + 2).coerceIn(0, last) * 2 + channel] / 32768f
    val c1 = 0.5f * (c - a)
    val c2 = a - 2.5f * b + 2f * c - 0.5f * d
    val c3 = 0.5f * (d - a) + 1.5f * (b - c)
    return ((c3 * t + c2) * t + c1) * t + b
  }

  private fun decode() {
    val id = trackId.toLongOrNull()
    if (id == null) {
      failed = true
      return
    }
    val uri = ContentUris.withAppendedId(MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL), id)
    val extractor = MediaExtractor()
    var codec: MediaCodec? = null
    try {
      extractor.setDataSource(app, uri, null)
      val index = (0 until extractor.trackCount).firstOrNull {
        extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
      } ?: throw IllegalStateException("no sound in it")
      val format = extractor.getTrackFormat(index)
      extractor.selectTrack(index)
      // The song's level as the player knows it: written down when it was last met, or in its own tags.
      val fingerprint = runCatching { Measure.fingerprint(app, uri) }.getOrNull()
      val known = fingerprint?.let { print ->
        runCatching { LoudnessStore.get(app, print) ?: Measure.tags(app, uri)?.also { LoudnessStore.put(app, print, it) } }.getOrNull()
      }
      if (known != null) level = factor(appliedDb(known.trackDb, known.trackPeak))
      val micros = if (format.containsKey(MediaFormat.KEY_DURATION)) format.getLong(MediaFormat.KEY_DURATION) else 0L
      durationMs = micros / 1000
      codec = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME)!!)
      codec.configure(format, null, null, 0)
      codec.start()
      val info = MediaCodec.BufferInfo()
      var channels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
      var floats = false
      var fed = false
      var filled = 0
      var sound: ShortArray? = null
      var loudest = 0
      var peaked = 0
      var framesAPeak = 441
      while (running) {
        if (!fed) {
          val input = codec.dequeueInputBuffer(10_000)
          if (input >= 0) {
            val read = extractor.readSampleData(codec.getInputBuffer(input)!!, 0)
            if (read < 0) {
              codec.queueInputBuffer(input, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
              fed = true
            } else {
              codec.queueInputBuffer(input, 0, read, extractor.sampleTime, 0)
              extractor.advance()
            }
          }
        }
        val output = codec.dequeueOutputBuffer(info, 10_000)
        if (output == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
          val now = codec.outputFormat
          channels = now.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
          floats = now.containsKey(MediaFormat.KEY_PCM_ENCODING) &&
            now.getInteger(MediaFormat.KEY_PCM_ENCODING) == AudioFormat.ENCODING_PCM_FLOAT
          if (sound == null) songRate = now.getInteger(MediaFormat.KEY_SAMPLE_RATE)
          continue
        }
        if (output < 0) continue
        // Made when the first sound comes, at the rate it comes at, which is not always the one the file says.
        if (sound == null) {
          val seconds = if (micros > 0) micros / 1_000_000.0 + 2 else MOST_SECONDS.toDouble()
          val frames = (minOf(seconds, MOST_SECONDS.toDouble()) * songRate).toInt()
          sound = ShortArray(frames * 2)
          framesAPeak = songRate / PEAKS_A_SECOND
          peaks = ByteArray(frames / framesAPeak + 1)
          pcm = sound
        }
        val buffer = codec.getOutputBuffer(output)!!.order(ByteOrder.nativeOrder())
        buffer.position(info.offset)
        buffer.limit(info.offset + info.size)
        val each = channels.coerceAtLeast(1)
        val shorts = if (floats) null else buffer.asShortBuffer()
        val floatsIn = if (floats) buffer.asFloatBuffer() else null
        val frames = (shorts?.remaining() ?: floatsIn!!.remaining()) / each
        val peakOf = peaks
        for (frame in 0 until frames) {
          if (filled >= sound.size / 2) break
          val left: Short
          val right: Short
          if (floatsIn != null) {
            left = (floatsIn.get(frame * each).coerceIn(-1f, 1f) * 32767).toInt().toShort()
            right = if (each > 1) (floatsIn.get(frame * each + 1).coerceIn(-1f, 1f) * 32767).toInt().toShort() else left
          } else {
            left = shorts!!.get(frame * each)
            right = if (each > 1) shorts.get(frame * each + 1) else left
          }
          sound[filled * 2] = left
          sound[filled * 2 + 1] = right
          filled++
          loudest = maxOf(loudest, abs(left.toInt()), abs(right.toInt()))
          if (filled % framesAPeak == 0 && peaked < peakOf.size) {
            peakOf[peaked++] = (loudest shr 7).coerceAtMost(255).toByte()
            loudest = 0
          }
        }
        ready = filled
        peaksReady = peaked
        codec.releaseOutputBuffer(output, false)
        if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0 || filled >= sound.size / 2) break
      }
      // Let go of before any sound came is nothing to say; a song that gave none is one that could not be read.
      if (sound == null) {
        if (running) throw IllegalStateException("no sound came out of it")
        return
      }
      durationMs = filled * 1000L / songRate
      decoded = true
      // Met for the first time: measured from what is decoded already, as the player would, and written down for it too.
      if (known == null && running) {
        val meter = LoudnessMeter(songRate, 2)
        meter.add(sound, filled * 2)
        val lufs = meter.loudness()
        val gain = if (lufs.isInfinite() || lufs.isNaN()) 0f else (REFERENCE_LUFS - lufs).toFloat()
        val measured = FileGain(trackDb = gain, trackPeak = meter.peak, measured = true)
        if (fingerprint != null) runCatching { LoudnessStore.put(app, fingerprint, measured) }
        level = factor(appliedDb(measured.trackDb, measured.trackPeak))
        Log.i(TAG, "deck: measured ${"%.1f".format(lufs)} LUFS, ${"%+.1f".format(appliedDb(measured.trackDb, measured.trackPeak))} dB")
      }
      Log.i(TAG, "deck: ${filled / songRate} s decoded at $songRate Hz")
      if (running && listens) {
        val started = System.currentTimeMillis()
        val (mono, monoRate) = Beats.monoOf(sound, filled, songRate)
        val grid = Beats.fromMono(mono, monoRate)
        key = Keys.fromMono(mono, monoRate)
        if (grid != null) firstBeatMs = if (saidFirstBeat >= 0) saidFirstBeat else grid.firstBeatMs
        // Heard whole and in stereo, which is better than the library scan's quick listen: kept over it.
        BpmScan.remember(app, trackId, grid?.bpm ?: 0.0, key)
        // What somebody said the tempo was stands over what was found; where it was a half or twice, the first beat found is still a beat.
        bpm = if (saidBpm > 0) saidBpm else grid?.bpm ?: 0.0
        Log.i(TAG, "deck: ${"%.2f".format(bpm)} bpm, first beat at ${firstBeatMs.toInt()} ms, in ${System.currentTimeMillis() - started} ms")
      }
    } catch (error: Throwable) {
      // Throwable: a song too long for the memory there is ends here too, as a deck with nothing on it.
      Log.w(TAG, "deck: the song could not be read", error)
      failed = true
    } finally {
      runCatching { codec?.stop() }
      runCatching { codec?.release() }
      runCatching { extractor.release() }
    }
  }
}
