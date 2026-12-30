package expo.modules.jukeboxaudio.transitions

import kotlin.math.sqrt

/**
 * What the trim card proposes by: where the silence at a song's two ends
 * stops.
 *
 * The computer's app finds the silence by the same figures, so that both
 * propose the same places for the same song (28 Dec).
 */
internal object SongShape {
  /** A stretch this quiet, its root mean square against full scale, is silence: fifty decibels under. */
  private const val SILENT = 0.00316f

  /** The song is listened to this much at a time. */
  private const val PIECE_MS = 10

  /** So many pieces together are sound: fewer is a click, which a song does not begin with. */
  private const val PIECES = 3

  /** Kept before the first sound and after the last: a note begins softly, and dies away longer. */
  private const val BEFORE_MS = 50L
  private const val AFTER_MS = 250L

  /** Where the sound begins and ends, in milliseconds, a little left at both; null for a song that is silent all through. */
  fun sound(samples: FloatArray, rate: Int): Pair<Long, Long>? {
    val size = (rate * PIECE_MS / 1000).coerceAtLeast(1)
    val pieces = samples.size / size
    fun loud(piece: Int): Boolean {
      var sum = 0.0
      for (at in piece * size until (piece + 1) * size) sum += samples[at].toDouble() * samples[at]
      return sqrt(sum / size) > SILENT
    }
    var first = -1
    var run = 0
    for (piece in 0 until pieces) {
      run = if (loud(piece)) run + 1 else 0
      if (run == PIECES) {
        first = piece - PIECES + 1
        break
      }
    }
    if (first < 0) return null
    var last = first
    run = 0
    for (piece in pieces - 1 downTo first) {
      run = if (loud(piece)) run + 1 else 0
      if (run == PIECES) {
        last = piece + PIECES - 1
        break
      }
    }
    // By the samples and not by the pieces: a piece is a whole number of samples and so not quite its ten milliseconds, which over a song comes to half a second.
    fun ms(sample: Long) = sample * 1000 / rate
    return (ms(first.toLong() * size) - BEFORE_MS).coerceAtLeast(0L) to (ms((last + 1).toLong() * size) + AFTER_MS).coerceAtMost(ms(samples.size.toLong()))
  }
}
