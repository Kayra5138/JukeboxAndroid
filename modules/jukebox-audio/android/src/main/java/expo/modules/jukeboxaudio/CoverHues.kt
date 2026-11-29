package expo.modules.jukeboxaudio

import kotlin.math.atan2
import kotlin.math.cbrt
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.pow
import kotlin.math.sin

/**
 * The families of colour a cover holds, for a sky to be made of: each a hue
 * and how colourful it is there (OKLCH's chroma), most telling first.
 *
 * Only the cover's colourful pixels are counted, every one by how colourful
 * it is: a cover that is mostly black and white with a little red is the red
 * here, where by the colours it is mostly made of it was grey, and the sky
 * made of it was grey with it (29 Nov, Kayra: "if it is not wholly black and
 * white, towards a colour"). A wholly grey cover has none. Hues within
 * [APART] degrees of a stronger family's are that family.
 *
 * Nothing here knows about Android, so it can be tested.
 */
object CoverHues {
  /** How colourful a pixel has to be to be counted: below it, a grey. */
  const val GREY = 0.025

  /** How far round the wheel one family is from another, in degrees. */
  const val APART = 25.0

  /** The most families answered. */
  const val MOST = 4

  /** A family: its hue in degrees, how colourful its pixels are on the whole, and its share of the cover's colour. */
  data class Family(val hue: Double, val chroma: Double, val weight: Double)

  /** The families of [pixels], packed as 0xRRGGBB (or ARGB; the alpha is ignored). */
  fun of(pixels: IntArray): List<Family> {
    // Eighteen bins round the wheel, each summing its weight, its chroma and the way its hues point.
    val weight = DoubleArray(BINS)
    val chroma = DoubleArray(BINS)
    val x = DoubleArray(BINS)
    val y = DoubleArray(BINS)
    var total = 0.0
    for (pixel in pixels) {
      val (c, h) = chromaHue(pixel)
      if (c < GREY) continue
      val bin = ((h / (360.0 / BINS)).toInt()).coerceIn(0, BINS - 1)
      weight[bin] += c
      chroma[bin] += c * c
      x[bin] += cos(Math.toRadians(h)) * c
      y[bin] += sin(Math.toRadians(h)) * c
      total += c
    }
    if (total <= 0.0) return emptyList()
    val found = (0 until BINS)
      .filter { weight[it] > 0.0 }
      .map { Family(hue = (Math.toDegrees(atan2(y[it], x[it])) + 360.0) % 360.0, chroma = chroma[it] / weight[it], weight = weight[it] / total) }
      .sortedByDescending { it.weight }
    val out = mutableListOf<Family>()
    for (family in found) {
      if (out.all { apart(it.hue, family.hue) > APART }) out += family
      if (out.size >= MOST) break
    }
    return out
  }

  /** How far apart two hues are on a wheel that joins up at three hundred and sixty. */
  fun apart(a: Double, b: Double): Double {
    val gap = kotlin.math.abs(a - b) % 360.0
    return if (gap > 180.0) 360.0 - gap else gap
  }

  /** A pixel's chroma and hue in OKLCH. */
  fun chromaHue(pixel: Int): Pair<Double, Double> {
    val r = linear((pixel shr 16) and 0xFF)
    val g = linear((pixel shr 8) and 0xFF)
    val b = linear(pixel and 0xFF)
    val l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    val m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    val s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    val a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
    val bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    return hypot(a, bb) to (Math.toDegrees(atan2(bb, a)) + 360.0) % 360.0
  }

  private fun linear(channel: Int): Double {
    val c = channel / 255.0
    return if (c <= 0.04045) c / 12.92 else ((c + 0.055) / 1.055).pow(2.4)
  }

  private const val BINS = 18
}
