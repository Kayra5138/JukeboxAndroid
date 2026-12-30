package expo.modules.jukeboxaudio.dj

import kotlin.math.PI
import kotlin.math.sin
import kotlin.math.sqrt

/** How long a piece of the song is, in seconds: long enough to hold a low note's waves, short enough not to smear a drum. */
private const val PIECE_S = 0.042

/** How far from where it should come from a piece may be taken, either way, in seconds, to fit the one before. */
private const val SEEK_S = 0.012

/** How many samples are skipped between those compared in the first, rough look for where a piece fits. */
private const val ROUGH = 8

/**
 * Key lock (8 Dec, Kayra; Pioneer's "Master Tempo"): a deck played faster or
 * slower without its pitch going up or down with it.
 *
 * WSOLA: the song is played as pieces of 42 ms laid half over each other,
 * each faded in and out (a Hann window, whose halves add to one), and taken
 * from as far on in the song as the tempo says it should have got, so that
 * faster takes pieces further apart and slower closer. Each is taken from
 * not exactly there but from wherever within 12 ms either way its start is
 * most like what would have followed the last one, so that the waves meet
 * and nothing beats where they are laid over each other.
 *
 * The song is in memory whole, so a piece is read from wherever it is
 * wanted ([Source]); nothing is queued, and a loop or a jump is no more than
 * the next piece coming from somewhere else.
 */
internal class KeyLock(outRate: Int) {
  /** The song, read at any place between two frames. */
  interface Source {
    fun sample(place: Double, channel: Int): Float
  }

  private val piece = Integer.highestOneBit((PIECE_S * outRate).toInt()).coerceAtLeast(256)
  private val hop = piece / 2
  private val seek = (SEEK_S * outRate).toInt()
  private val window = FloatArray(piece) { sin(PI * it / piece).let { s -> (s * s).toFloat() } }

  // Laid over each other: what is still to be played of the pieces laid so far, and of it what is ready.
  private val laid = FloatArray(piece * 2)
  private val ready = FloatArray(hop * 2)
  private var readyAt = hop
  /** Where in the song, in frames, what would have followed the last piece starts. */
  private var following = 0.0
  private var started = false

  // The last piece's going on and a candidate, as mono, for comparing.
  private val wanted = FloatArray(hop)

  /** From nothing: the next frame starts a fresh piece. */
  fun reset() {
    started = false
    readyAt = hop
    laid.fill(0f)
  }

  /**
   * The next frame of the song as it should sound at [place] (in frames of
   * the song) played at its own pitch, into [out] at [at] and the frame
   * after; [unit] is how many frames of the song go by in one frame played
   * at its own speed, and [step] how many go by at the tempo it is played at.
   */
  fun next(source: Source, place: Double, unit: Double, step: Double, out: FloatArray, at: Int) {
    if (!started) {
      // A piece laid before the first, as if it had been playing all along: the first frames are then whole, and not faded in.
      started = true
      following = place - hop * step
      lay(source, place - hop * step, unit)
      readyAt = hop
    }
    if (readyAt >= hop) {
      // Where this piece should come from is where the song has got to; it comes from wherever near there it fits best.
      val from = fit(source, place, unit)
      lay(source, from, unit)
      following = from + hop * unit
      readyAt = 0
    }
    out[at] = ready[readyAt * 2]
    out[at + 1] = ready[readyAt * 2 + 1]
    readyAt++
  }

  /** A piece from [from] laid over what is there, and the half that is now whole made ready. */
  private fun lay(source: Source, from: Double, unit: Double) {
    for (index in 0 until piece) {
      val place = from + index * unit
      val weight = window[index]
      laid[index * 2] += source.sample(place, 0) * weight
      laid[index * 2 + 1] += source.sample(place, 1) * weight
    }
    System.arraycopy(laid, 0, ready, 0, hop * 2)
    System.arraycopy(laid, hop * 2, laid, 0, hop * 2)
    laid.fill(0f, hop * 2, piece * 2)
  }

  /** Where near [place] a piece starts that is most like what follows the last one: roughly first, then to the frame. */
  private fun fit(source: Source, place: Double, unit: Double): Double {
    for (index in 0 until hop) wanted[index] = source.sample(following + index * unit, 0) + source.sample(following + index * unit, 1)
    var best = 0
    var bestScore = Double.NEGATIVE_INFINITY
    var shift = -seek
    while (shift <= seek) {
      val score = alike(source, place + shift * unit, unit, ROUGH)
      if (score > bestScore) {
        bestScore = score
        best = shift
      }
      shift += ROUGH
    }
    // Every frame near the rough best, each scored the same way as the best itself is again.
    val rough = best
    bestScore = alike(source, place + rough * unit, unit, 2)
    for (fine in rough - ROUGH + 1 until rough + ROUGH) {
      if (fine == rough) continue
      val score = alike(source, place + fine * unit, unit, 2)
      if (score > bestScore) {
        bestScore = score
        best = fine
      }
    }
    return place + best * unit
  }

  /** How alike the half piece from [start] is to [wanted], every [every]th sample: their product, as a share of its own size. */
  private fun alike(source: Source, start: Double, unit: Double, every: Int): Double {
    var product = 0.0
    var energy = 1e-9
    var index = 0
    while (index < hop) {
      val value = source.sample(start + index * unit, 0) + source.sample(start + index * unit, 1)
      product += value * wanted[index]
      energy += value * value
      index += every
    }
    return product / sqrt(energy)
  }
}
