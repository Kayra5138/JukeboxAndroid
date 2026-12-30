package expo.modules.jukeboxaudio.dj

import expo.modules.jukeboxaudio.game.Pulse
import expo.modules.jukeboxaudio.game.Spectrum

/** The tempo a deck reads a song at is folded into this range, as DJ software does: 174 is read as 87. */
private const val SLOWEST_BPM = 78.0
private const val FASTEST_BPM = 156.0

/** What the onsets are measured at: mono, low enough to be quick. */
private const val RATE = 11_025
private const val WINDOW = 512
private const val HOP = 128

/**
 * A song's beat as a DJ deck wants it: one tempo for the whole song and
 * where its first beat falls, a straight grid laid from there.
 *
 * The step comes from the game's own reading of the pulse ([Pulse.step],
 * from the onset strength's autocorrelation), folded into the range a DJ
 * counts in. The grid is then fitted to the whole song: the tempo moved by
 * hundredths of a per cent and the start by a frame, until the lines sit on
 * as much of the onsets as they can. A straight grid and not the game's
 * followed one, because two decks are matched by one number each; songs
 * made to be mixed keep a steady tempo.
 */
internal object Beats {
  class Grid(val bpm: Double, val firstBeatMs: Double)

  /** The grid of the first [frames] frames of [pcm] (stereo shorts at [rate]), or null where no beat is found. */
  fun find(pcm: ShortArray, frames: Int, rate: Int): Grid? {
    val (mono, monoRate) = monoOf(pcm, frames, rate)
    return fromMono(mono, monoRate)
  }

  /** The first [frames] frames of [pcm] (stereo shorts at [rate]) down to mono at about the rate the onsets are measured at, each sample the mean of the ones it stands for; with its rate. */
  fun monoOf(pcm: ShortArray, frames: Int, rate: Int): Pair<FloatArray, Double> {
    val every = maxOf(1, rate / RATE)
    val count = frames / every
    val mono = FloatArray(count)
    for (at in 0 until count) {
      var sum = 0
      val from = at * every
      for (k in 0 until every) sum += pcm[(from + k) * 2] + pcm[(from + k) * 2 + 1]
      mono[at] = sum / (every * 2 * 32768f)
    }
    return mono to rate.toDouble() / every
  }

  /** The grid of [samples] (mono, full scale at one) at [rate], or null where no beat is found: what the library scan reads ([BpmScan]). */
  fun fromMono(samples: FloatArray, rate: Double): Grid? {
    // Brought to about the rate the onsets are measured at, where it is much above it.
    val every = maxOf(1, (rate / RATE).toInt())
    val heardRate = rate / every
    val count = samples.size / every
    if (count < WINDOW * 8) return null
    val mono = if (every == 1) samples else FloatArray(count) { at ->
      var sum = 0f
      for (k in 0 until every) sum += samples[at * every + k]
      sum / every
    }
    val window = Spectrum.hann(WINDOW)
    val steps = (count - WINDOW) / HOP
    val flux = FloatArray(steps)
    var previous = FloatArray(WINDOW / 2)
    val piece = FloatArray(WINDOW)
    for (step in 0 until steps) {
      val start = step * HOP
      for (k in 0 until WINDOW) piece[k] = mono[start + k] * window[k]
      val now = Spectrum.magnitudes(piece)
      var rise = 0f
      // Only what grows counts, and only below about 5 kHz, where the drums and the bass are.
      for (bin in 1 until minOf(now.size, WINDOW * 5000 / heardRate.toInt())) {
        val grown = now[bin] - previous[bin]
        if (grown > 0f) rise += grown
      }
      flux[step] = rise
      previous = now
    }
    val frameMs = HOP * 1000.0 / heardRate
    val envelope = Pulse.envelope(flux, frameMs)
    val stepMs = Pulse.step(envelope, frameMs)
    if (stepMs <= 0.0) return null
    var bpm = 60_000.0 / stepMs
    while (bpm >= FASTEST_BPM) bpm /= 2
    while (bpm < SLOWEST_BPM) bpm *= 2

    // The tempo and the start that put the grid on the most onset strength, the tempo a little either side of the step's.
    var best = Grid(bpm, 0.0)
    var bestScore = Double.NEGATIVE_INFINITY
    var change = -0.006
    while (change <= 0.006) {
      val tryBpm = bpm * (1 + change)
      val period = 60_000.0 / tryBpm / frameMs
      var phase = 0.0
      while (phase < period) {
        var score = 0.0
        var at = phase
        while (at < envelope.size - 1) {
          val low = at.toInt()
          val part = at - low
          score += envelope[low] * (1 - part) + envelope[low + 1] * part
          at += period
        }
        if (score > bestScore) {
          bestScore = score
          best = Grid(tryBpm, phase * frameMs)
        }
        phase += 1.0
      }
      change += 0.0002
    }
    // A grid that sits on nothing is no beat: silence, or a sound that never starts anything.
    if (bestScore <= 0.0) return null
    // Where the onsets were measured from is the middle of the first window, not its start.
    return Grid(best.bpm, best.firstBeatMs + WINDOW / 2 * 1000.0 / heardRate)
  }
}
