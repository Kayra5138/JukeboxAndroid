package expo.modules.jukeboxaudio.dj

import expo.modules.jukeboxaudio.game.Spectrum
import kotlin.math.abs
import kotlin.math.ln
import kotlin.math.roundToInt
import kotlin.math.sqrt

/** How long a piece of the song each look at its notes is, in samples: a third of a second or so at the rate it is heard at. */
private const val WINDOW = 4096

/** The notes are told apart between these, where the instruments and voices that carry a key are, above the drums' boom. */
private const val FROM_HZ = 110.0
private const val TO_HZ = 2_000.0

/**
 * How much each note of a key is heard in music in it, from its first note:
 * Krumhansl and Kessler's profiles of major and of minor, from listeners
 * asked how well each note fitted after a key had been set.
 */
private val MAJOR = doubleArrayOf(6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88)
private val MINOR = doubleArrayOf(6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17)

/**
 * A song's key (9 Dec, Kayra: harmonic mixing), as the DJ screen wants it:
 * 0 to 11 the major keys from C, 12 to 23 the minor ones, which the screen
 * shows in the Camelot wheel's numbers (`lib/dj/keys.ts`).
 *
 * How much of each of the twelve notes sounds over the whole song, in any
 * octave, each look at it counted alike however loud, is laid against each
 * of the twenty-four keys' profiles; the key it is most like is the song's.
 * A song in one key all through, as most made to be mixed are, is read
 * right most of the time; one that changes key is read as where it spends
 * longest.
 */
internal object Keys {
  /** The key of [samples] (mono, full scale at one) at [rate], or -1 where there is too little sound to say. */
  fun fromMono(samples: FloatArray, rate: Double): Int {
    if (samples.size < WINDOW * 8) return -1
    val window = Spectrum.hann(WINDOW)
    val piece = FloatArray(WINDOW)
    val notes = DoubleArray(12)
    // Each bin of the spectrum belongs to the note it is nearest, and counts for less the further it is from that note's middle.
    val noteOf = IntArray(WINDOW / 2) { -1 }
    val weightOf = DoubleArray(WINDOW / 2)
    for (bin in 1 until WINDOW / 2) {
      val hz = bin * rate / WINDOW
      if (hz < FROM_HZ || hz > TO_HZ) continue
      val midi = 69 + 12 * ln(hz / 440) / ln(2.0)
      val nearest = midi.roundToInt()
      noteOf[bin] = Math.floorMod(nearest, 12)
      weightOf[bin] = maxOf(0.0, 1 - 2 * abs(midi - nearest))
    }
    var start = 0
    val frame = DoubleArray(12)
    while (start + WINDOW <= samples.size) {
      for (k in 0 until WINDOW) piece[k] = samples[start + k] * window[k]
      val magnitudes = Spectrum.magnitudes(piece)
      frame.fill(0.0)
      var total = 0.0
      for (bin in magnitudes.indices) {
        val note = noteOf.getOrElse(bin) { -1 }
        if (note < 0) continue
        val heard = magnitudes[bin] * weightOf[bin]
        frame[note] += heard
        total += heard
      }
      // Each look counted alike, so that a loud chorus does not outvote the verses; a near silent one not at all.
      if (total > 1e-3) for (note in 0 until 12) notes[note] += frame[note] / total
      start += WINDOW
    }
    if (notes.sum() <= 0.0) return -1
    var best = -1
    var bestScore = Double.NEGATIVE_INFINITY
    for (key in 0 until 24) {
      val profile = if (key < 12) MAJOR else MINOR
      val tonic = key % 12
      val score = correlation(notes) { note -> profile[Math.floorMod(note - tonic, 12)] }
      if (score > bestScore) {
        bestScore = score
        best = key
      }
    }
    return best
  }

  /** How alike [heard] is to [profile] across the twelve notes: Pearson's correlation. */
  private fun correlation(heard: DoubleArray, profile: (Int) -> Double): Double {
    val heardMean = heard.average()
    var profileMean = 0.0
    for (note in 0 until 12) profileMean += profile(note)
    profileMean /= 12
    var product = 0.0
    var heardSpread = 0.0
    var profileSpread = 0.0
    for (note in 0 until 12) {
      val a = heard[note] - heardMean
      val b = profile(note) - profileMean
      product += a * b
      heardSpread += a * a
      profileSpread += b * b
    }
    return product / (sqrt(heardSpread * profileSpread) + 1e-12)
  }
}
