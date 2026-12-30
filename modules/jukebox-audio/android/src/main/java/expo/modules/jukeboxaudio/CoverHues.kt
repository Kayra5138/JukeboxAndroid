package expo.modules.jukeboxaudio

import kotlin.math.atan2
import kotlin.math.cbrt
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.pow
import kotlin.math.roundToInt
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

  /*
    The colour a cover shows most of, for what moves with the music to be
    drawn in (11 Dec, Kayra chose it, "B", over four others tried on the
    whole library): its colourful pixels only, each counted once whatever
    its strength, put in [HUE_BINS] slices of the wheel; the slice with the
    most, with half of each slice beside it, and that slice and its two
    neighbours' pixels made one colour: the way their hues point, their
    middle chroma, their middle lightness. The colour the cover's swatches
    led with ([CoverColour]'s `main`) was grey for one colourful cover in
    five, a field of black or white outweighing the colour on it. Null for a
    cover with too little colour to have one, [MOST_GREY] of it or more.
  */
  /** The colour [pixels] show most of, as 0xRRGGBB, or null for a cover that is all but colourless. */
  fun dominant(pixels: IntArray): Int? {
    if (pixels.isEmpty()) return null
    val count = IntArray(HUE_BINS)
    val bins = IntArray(pixels.size) { -1 }
    val labs = Array(pixels.size) { DoubleArray(0) }
    var colourful = 0
    for ((i, pixel) in pixels.withIndex()) {
      val lab = oklab(pixel)
      val c = hypot(lab[1], lab[2])
      if (c < LEAST_CHROMA || lab[0] <= DARKEST || lab[0] >= LIGHTEST) continue
      val h = (Math.toDegrees(atan2(lab[2], lab[1])) + 360.0) % 360.0
      val bin = (h / (360.0 / HUE_BINS)).toInt().coerceIn(0, HUE_BINS - 1)
      count[bin]++
      bins[i] = bin
      labs[i] = lab
      colourful++
    }
    if (colourful < pixels.size * (1 - MOST_GREY)) return null
    var top = 0
    var best = -1.0
    for (bin in 0 until HUE_BINS) {
      val smooth = count[bin] + 0.5 * count[(bin + 1) % HUE_BINS] + 0.5 * count[(bin + HUE_BINS - 1) % HUE_BINS]
      if (smooth > best) {
        best = smooth
        top = bin
      }
    }
    var sumA = 0.0
    var sumB = 0.0
    val chromas = ArrayList<Double>()
    val lights = ArrayList<Double>()
    for (i in pixels.indices) {
      val bin = bins[i]
      if (bin < 0) continue
      val gap = ((bin - top + HUE_BINS + HUE_BINS / 2) % HUE_BINS) - HUE_BINS / 2
      if (kotlin.math.abs(gap) > 1) continue
      val lab = labs[i]
      sumA += lab[1]
      sumB += lab[2]
      chromas += hypot(lab[1], lab[2])
      lights += lab[0]
    }
    val hue = atan2(sumB, sumA)
    return rgbOf(middle(lights), middle(chromas), hue)
  }

  private fun middle(values: MutableList<Double>): Double {
    values.sort()
    return values[values.size / 2]
  }

  /** A pixel in OKLab: lightness, a, b. */
  private fun oklab(pixel: Int): DoubleArray {
    val r = linear((pixel shr 16) and 0xFF)
    val g = linear((pixel shr 8) and 0xFF)
    val b = linear(pixel and 0xFF)
    val l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    val m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    val s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    return doubleArrayOf(
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    )
  }

  /** [lightness], [chroma] and [hue] (radians) in OKLCH as 0xRRGGBB, its chroma lowered until it is a colour a screen has. */
  private fun rgbOf(lightness: Double, chroma: Double, hue: Double): Int {
    var c = chroma
    repeat(40) {
      val a = c * cos(hue)
      val bb = c * sin(hue)
      val l = (lightness + 0.3963377774 * a + 0.2158037573 * bb).pow(3)
      val m = (lightness - 0.1055613458 * a - 0.0638541728 * bb).pow(3)
      val s = (lightness - 0.0894841775 * a - 1.291485548 * bb).pow(3)
      val r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
      val g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
      val b = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
      if ((r >= -0.001 && r <= 1.001 && g >= -0.001 && g <= 1.001 && b >= -0.001 && b <= 1.001) || it == 39) {
        return (gamma(r) shl 16) or (gamma(g) shl 8) or gamma(b)
      }
      c *= 0.93
    }
    return 0
  }

  private fun gamma(linear: Double): Int {
    val c = linear.coerceIn(0.0, 1.0)
    val v = if (c <= 0.0031308) c * 12.92 else 1.055 * c.pow(1 / 2.4) - 0.055
    return (v * 255).roundToInt().coerceIn(0, 255)
  }

  /** How far round the wheel one slice of [dominant] reaches: fifteen degrees. */
  private const val HUE_BINS = 24
  /** How colourful, and between what darkness and what lightness, a pixel has to be for [dominant] to count it. */
  private const val LEAST_CHROMA = 0.045
  private const val DARKEST = 0.18
  private const val LIGHTEST = 0.97
  /** As much of a cover as may be grey and [dominant] still find it a colour. */
  private const val MOST_GREY = 0.96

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
