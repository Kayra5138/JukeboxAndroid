package expo.modules.jukeboxaudio.dj

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/** Where a knob all the way down takes its band: as good as gone, as a DJ mixer's kill does. */
private const val KILL_DB = -30.0
/** And all the way up. */
private const val BOOST_DB = 6.0

/** How far a knob value moves towards where it was turned to in one burst, so that a turn is a sweep and not a step. */
private const val EASE = 0.25

/**
 * A deck's three knobs on the mixer: bass, mid and the filter, each 0 to 1
 * with the middle where it does nothing.
 *
 * Bass is a shelf under 250 Hz and mid a bell round 1.2 kHz, from the kill
 * at the bottom to six decibels up at the top, as a DJ mixer's are. The
 * filter is one knob for two: turned left a low-pass closing from the top
 * of hearing down to 100 Hz, turned right a high-pass opening up to 8 kHz,
 * a little peak at its edge so a sweep is heard; in the middle nothing.
 * Biquads by Robert Bristow-Johnson's cookbook.
 */
internal class DeckEq {
  @Volatile var bass = 0.5
  @Volatile var mid = 0.5
  @Volatile var filter = 0.5

  private var bassNow = 0.5
  private var midNow = 0.5
  private var filterNow = 0.5
  private var rate = 0

  private val low = Biquad()
  private val bell = Biquad()
  private val sweep = Biquad()

  /** The stereo [out], its first [frames] frames, through the knobs as they are. */
  fun process(out: FloatArray, frames: Int, outRate: Int) {
    val fresh = rate != outRate
    rate = outRate
    val wasBass = bassNow
    val wasMid = midNow
    val wasFilter = filterNow
    bassNow += (bass - bassNow) * EASE
    midNow += (mid - midNow) * EASE
    filterNow += (filter - filterNow) * EASE
    if (fresh || abs(bassNow - wasBass) > 1e-4) low.lowShelf(250.0, gainDb(bassNow), outRate)
    if (fresh || abs(midNow - wasMid) > 1e-4) bell.peak(1200.0, 0.7, gainDb(midNow), outRate)
    if (fresh || abs(filterNow - wasFilter) > 1e-4) {
      val turned = filterNow - 0.5
      when {
        abs(turned) < 0.02 -> sweep.off()
        turned < 0 -> sweep.lowPass(20_000.0 * (100.0 / 20_000.0).pow(-turned * 2), 1.2, outRate)
        else -> sweep.highPass(20.0 * (8_000.0 / 20.0).pow(turned * 2), 1.2, outRate)
      }
    }
    if (abs(bassNow - 0.5) > 1e-3 || low.on) low.run(out, frames)
    if (abs(midNow - 0.5) > 1e-3 || bell.on) bell.run(out, frames)
    sweep.run(out, frames)
  }

  private fun gainDb(value: Double) = if (value < 0.5) KILL_DB * (0.5 - value) * 2 else BOOST_DB * (value - 0.5) * 2
}

/** One biquad filter over stereo, its state kept for each side; off, it lets everything through. */
private class Biquad {
  private var b0 = 1.0
  private var b1 = 0.0
  private var b2 = 0.0
  private var a1 = 0.0
  private var a2 = 0.0
  // Transposed direct form II: two of state for each channel.
  private val z1 = DoubleArray(2)
  private val z2 = DoubleArray(2)
  var on = false
    private set

  fun off() {
    on = false
  }

  private fun set(b0: Double, b1: Double, b2: Double, a0: Double, a1: Double, a2: Double) {
    this.b0 = b0 / a0
    this.b1 = b1 / a0
    this.b2 = b2 / a0
    this.a1 = a1 / a0
    this.a2 = a2 / a0
    if (!on) {
      z1.fill(0.0)
      z2.fill(0.0)
    }
    on = true
  }

  fun lowShelf(hz: Double, db: Double, rate: Int) {
    val a = 10.0.pow(db / 40)
    val w = 2 * PI * hz / rate
    val alpha = sin(w) / 2 * sqrt(2.0)
    val c = cos(w)
    val root = 2 * sqrt(a) * alpha
    set(
      a * ((a + 1) - (a - 1) * c + root), 2 * a * ((a - 1) - (a + 1) * c), a * ((a + 1) - (a - 1) * c - root),
      (a + 1) + (a - 1) * c + root, -2 * ((a - 1) + (a + 1) * c), (a + 1) + (a - 1) * c - root
    )
  }

  fun peak(hz: Double, q: Double, db: Double, rate: Int) {
    val a = 10.0.pow(db / 40)
    val w = 2 * PI * hz / rate
    val alpha = sin(w) / (2 * q)
    val c = cos(w)
    set(1 + alpha * a, -2 * c, 1 - alpha * a, 1 + alpha / a, -2 * c, 1 - alpha / a)
  }

  fun lowPass(hz: Double, q: Double, rate: Int) {
    val w = 2 * PI * minOf(hz, rate * 0.45) / rate
    val alpha = sin(w) / (2 * q)
    val c = cos(w)
    set((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + alpha, -2 * c, 1 - alpha)
  }

  fun highPass(hz: Double, q: Double, rate: Int) {
    val w = 2 * PI * minOf(hz, rate * 0.45) / rate
    val alpha = sin(w) / (2 * q)
    val c = cos(w)
    set((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + alpha, -2 * c, 1 - alpha)
  }

  fun run(out: FloatArray, frames: Int) {
    if (!on) return
    for (channel in 0..1) {
      var s1 = z1[channel]
      var s2 = z2[channel]
      var at = channel
      for (frame in 0 until frames) {
        val x = out[at].toDouble()
        val y = b0 * x + s1
        s1 = b1 * x - a1 * y + s2
        s2 = b2 * x - a2 * y
        out[at] = y.toFloat()
        at += 2
      }
      z1[channel] = s1
      z2[channel] = s2
    }
  }
}
