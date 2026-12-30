package expo.modules.jukeboxaudio.window

import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

/**
 * One fire, worked out as a single field of heat and coloured by how hot each
 * place in it is (29 Dec, Kayra: "one whole body, not flames side by side").
 * Nothing in it is a flame of its own: noise that drifts upwards lifts and
 * lowers the edge of one body.
 *
 * Along the combo's bar ([bar]), or one tongue under a finger ([tongue]).
 * Measured in points, a cell every [CELL], which the view draws larger.
 */
object FireField {
  const val CELL = 1.5f

  /** How a fire burns: how high in points, how quickly, how far it leans, how finely it is broken up, and its colours from cool to hot. */
  class Look(val high: Float, val speed: Float, val sway: Float, val fine: Float, ramp: Array<FloatArray>) {
    val colours = IntArray(256) { rampAt(ramp, it / 255f) }
  }

  /** By the combo's step: light, full, crimson, blue, black and red, pink and purple. */
  val LOOKS = arrayOf(
    Look(26f, 0.75f, 14f, 0.62f, arrayOf(
      floatArrayOf(0f, 255f, 90f, 10f, 0f), floatArrayOf(.12f, 255f, 110f, 15f, .35f), floatArrayOf(.35f, 255f, 150f, 30f, .6f),
      floatArrayOf(.65f, 255f, 200f, 80f, .75f), floatArrayOf(1f, 255f, 240f, 190f, .85f))),
    Look(38f, 1.1f, 18f, 0.6f, arrayOf(
      floatArrayOf(0f, 255f, 50f, 5f, 0f), floatArrayOf(.1f, 255f, 60f, 8f, .75f), floatArrayOf(.3f, 255f, 115f, 8f, .95f),
      floatArrayOf(.55f, 255f, 180f, 30f, 1f), floatArrayOf(.8f, 255f, 225f, 95f, 1f), floatArrayOf(1f, 255f, 250f, 220f, 1f))),
    Look(47f, 1.3f, 20f, 0.58f, arrayOf(
      floatArrayOf(0f, 130f, 0f, 8f, 0f), floatArrayOf(.1f, 165f, 0f, 10f, .8f), floatArrayOf(.32f, 222f, 8f, 14f, .97f),
      floatArrayOf(.6f, 250f, 36f, 22f, 1f), floatArrayOf(.85f, 255f, 96f, 52f, 1f), floatArrayOf(1f, 255f, 176f, 130f, 1f))),
    Look(55f, 1.9f, 12f, 0.68f, arrayOf(
      floatArrayOf(0f, 8f, 30f, 190f, 0f), floatArrayOf(.1f, 10f, 44f, 214f, .8f), floatArrayOf(.32f, 20f, 110f, 255f, .95f),
      floatArrayOf(.58f, 60f, 185f, 255f, 1f), floatArrayOf(.8f, 165f, 232f, 255f, 1f), floatArrayOf(1f, 255f, 255f, 255f, 1f))),
    // Black within and told by its crimson edge, on a board that is dark itself.
    Look(62f, 1.0f, 26f, 0.5f, arrayOf(
      floatArrayOf(0f, 255f, 10f, 34f, 0f), floatArrayOf(.07f, 255f, 22f, 42f, 1f), floatArrayOf(.17f, 205f, 0f, 24f, 1f),
      floatArrayOf(.3f, 70f, 0f, 9f, 1f), floatArrayOf(.48f, 14f, 2f, 4f, 1f), floatArrayOf(.7f, 48f, 0f, 8f, 1f),
      floatArrayOf(.86f, 150f, 0f, 18f, 1f), floatArrayOf(1f, 255f, 50f, 48f, 1f))),
    Look(68f, 1.6f, 24f, 0.54f, arrayOf(
      floatArrayOf(0f, 70f, 16f, 220f, 0f), floatArrayOf(.1f, 96f, 30f, 240f, .85f), floatArrayOf(.28f, 150f, 50f, 255f, .97f),
      floatArrayOf(.46f, 226f, 50f, 226f, 1f), floatArrayOf(.66f, 255f, 96f, 216f, 1f), floatArrayOf(.84f, 255f, 178f, 242f, 1f),
      floatArrayOf(1f, 255f, 255f, 255f, 1f))),
  )

  /** The fire along the bar: its picture, how far down it the fire's foot is, and the bar it stands on. */
  const val BAR_WIDE = 280f
  const val BAR_TALL = 162f
  const val BAR_FOOT = 138f
  const val BAR = 200f

  /** The one under a finger. */
  const val TONGUE_WIDE = 90f
  const val TONGUE_TALL = 150f
  private const val TONGUE_FOOT = 126f
  private const val TONGUE_HIGH = 104f
  private const val TONGUE_HALF = 34f

  fun cells(points: Float) = Math.ceil((points / CELL).toDouble()).toInt()

  /** Fills [into], a picture of [BAR_WIDE] by [BAR_TALL], as it is at [seconds]; [lit] is one for a whole fire and nought for one out. */
  fun bar(into: IntArray, look: Look, step: Int, seconds: Double, lit: Float) {
    val wide = cells(BAR_WIDE)
    val deep = 10f + step
    val cool = (1 - lit) * 0.9f
    val up = drift(seconds, look)
    val slow = drift(seconds * 0.55, look)
    for (j in 0 until cells(BAR_TALL)) {
      val uy = j * CELL
      val y = (BAR_FOOT - uy) / look.high
      val u = (uy - BAR_FOOT) / deep
      // Higher than the highest it can reach, or lower than its foot: nothing to work out.
      if (y > 1.6f || u > 1.35f) {
        into.fill(0, j * wide, (j + 1) * wide)
        continue
      }
      for (i in 0 until wide) {
        val ux = i * CELL
        val cx = ux - BAR_WIDE / 2
        val lean = (noise(ux * 0.35f + 40, uy * 0.3f + slow) - 0.5f) * look.sway
        val n = noise((ux + lean) * look.fine, uy * look.fine * 0.55f + up)
        val edge = smooth((BAR / 2 + 14 - abs(cx)) / 42)
        val top = edge * (0.34f + 1.2f * n) - 0.98f * max(0f, y) - (1 - edge) * 0.3f
        val heat = if (y >= 0) top else {
          // Under the bar it closes in a shallow bowl, so that its foot is not cut off straight.
          val q = (cx + lean * u * 0.6f) / (BAR / 2 + 10)
          val k = smooth(u * 2.2f)
          val body = min(0.5f, (1 - q * q * (1 + 0.9f * u) - u * u) * 1.25f) + (n - 0.5f) * 0.4f
          top * (1 - k) + body * k
        }
        into[j * wide + i] = colour(look, heat - cool)
      }
    }
  }

  /** Fills [into], a picture of [TONGUE_WIDE] by [TONGUE_TALL], with one tongue of the same fire. */
  fun tongue(into: IntArray, look: Look, seconds: Double) {
    val wide = cells(TONGUE_WIDE)
    val up = drift(seconds, look)
    val slow = drift(seconds * 0.55, look)
    for (j in 0 until cells(TONGUE_TALL)) for (i in 0 until wide) {
      val ux = i * CELL
      val uy = j * CELL
      val lean = (noise(ux * 0.35f + 40, uy * 0.3f + slow) - 0.5f) * look.sway
      val n = noise((ux + lean) * look.fine, uy * look.fine * 0.55f + up)
      val y = max(0f, (TONGUE_FOOT - uy) / TONGUE_HIGH)
      val under = max(0f, uy - TONGUE_FOOT) / (20 + 10 * n)
      val half = TONGUE_HALF * (1 - 0.5f * y) * (1 - 0.3f * min(1f, under))
      val q = (ux - TONGUE_WIDE / 2 + lean * y * 1.3f) / half
      into[j * wide + i] = colour(look, 1.02f - 0.85f * y - q * q * 0.75f + (n - 0.5f) * (0.45f + 0.8f * y) - under * under * 0.95f)
    }
  }

  private fun colour(look: Look, heat: Float) = if (heat <= 0) 0 else look.colours[min(255, (heat * 255).toInt())]

  /** How far the noise has risen, kept within its tile: counted from when the phone started, a float would have lost its fractions. */
  private fun drift(seconds: Double, look: Look) = (seconds * look.speed * 46).mod(TILE.toDouble()).toFloat()

  private fun smooth(v: Float) = if (v <= 0) 0f else if (v >= 1) 1f else v * v * (3 - 2 * v)

  private fun rampAt(ramp: Array<FloatArray>, at: Float): Int {
    var j = 0
    while (j < ramp.size - 2 && at > ramp[j + 1][0]) j++
    val from = ramp[j]
    val to = ramp[j + 1]
    val t = (at - from[0]) / (to[0] - from[0])
    fun mixed(k: Int) = from[k] + (to[k] - from[k]) * t
    return (Math.round(mixed(4) * 255) shl 24) or (Math.round(mixed(1)) shl 16) or (Math.round(mixed(2)) shl 8) or Math.round(mixed(3))
  }

  private const val TILE = 128

  /** A tile of soft noise from nought to one that goes on over its edges, the same every time. */
  private val noise = FloatArray(TILE * TILE).also { out ->
    var seed = 7L
    fun next(): Float {
      seed = seed * 16807 % 2147483647
      return seed / 2147483647f
    }
    for ((cells, much) in listOf(8 to 0.55f, 16 to 0.3f, 32 to 0.15f)) {
      val grid = FloatArray(cells * cells) { next() }
      for (y in 0 until TILE) for (x in 0 until TILE) {
        val gx = x * cells / TILE.toFloat()
        val gy = y * cells / TILE.toFloat()
        val i = gx.toInt()
        val j = gy.toInt()
        val u = smooth(gx - i)
        val v = smooth(gy - j)
        fun at(a: Int, b: Int) = grid[(b % cells) * cells + a % cells]
        out[y * TILE + x] += much * ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v)
      }
    }
    val low = out.min()
    val high = out.max()
    for (k in out.indices) out[k] = (out[k] - low) / (high - low)
  }

  private fun noise(x: Float, y: Float): Float {
    val fx = floor(x)
    val fy = floor(y)
    val u = x - fx
    val v = y - fy
    val i = fx.toInt() and (TILE - 1)
    val j = (fy.toInt() and (TILE - 1)) * TILE
    val i1 = (i + 1) and (TILE - 1)
    val j1 = (j + TILE) and (TILE * TILE - 1)
    return (noise[j + i] * (1 - u) + noise[j + i1] * u) * (1 - v) + (noise[j1 + i] * (1 - u) + noise[j1 + i1] * u) * v
  }
}
