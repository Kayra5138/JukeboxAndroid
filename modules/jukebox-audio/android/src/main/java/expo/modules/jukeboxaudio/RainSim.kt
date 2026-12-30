package expo.modules.jukeboxaudio

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.random.Random

/**
 * Rain on a window pane, as the agreed preview has it (`.local/drawn/
 * rain_window.py`, 5 Dec, Kayra), with nothing of drawing in it, so that it
 * can be tested. Everything is measured as in the preview, in points of
 * which the screen's shorter side has [SHORT] (540): a pane [w] by [h] of
 * them; [RainView] draws it as large as the screen is.
 *
 * Kayra's rules, each of which the preview was changed to keep:
 * - Nothing comes or goes at once: a drop lands as a quick swell, one taken
 *   up by another drains into it, and only a very old one dries away, over a
 *   few seconds.
 * - A drop runs only once it is heavy enough, gathered from the drops it has
 *   touched, rain landing near drops more often than not; and it runs
 *   faster and slower, never a stop and a start, slowing to a rest as it
 *   thins by the beads it leaves.
 * - Its slant is what it started with, and gravity only takes it away: a run
 *   grows straighter, never more crooked. Taking up another makes it the
 *   straighter, and a wet track just ahead of it straightens it onto it.
 * - Two running drops that meet are one, and larger.
 *
 * And the pane: wiped clear where a drop has run, misting over again in a
 * few seconds ([clear]), and wet there for a good while after ([wet]), which
 * later drops keep to and rain gathers on.
 */
internal class RainSim(val w: Float, val h: Float, seed: Int = 9) {
  /** Each drop its own: its shape (squashed, turned, uneven, sometimes two run together), its slant, its pace. */
  class Drop(var x: Float, var y: Float, var r: Float, var age: Float, random: Random) {
    var v = 0f
    /** Long: drying away is rare, the pane mostly cleared by the drops that run (Kayra). */
    var life = between(random, 60f, 150f)
    val squash = between(random, 0.8f, 1.3f)
    val turn = between(random, -15f, 15f)
    /** A smaller drop run into it, where (a share of its size), how big, or none. */
    val twin: FloatArray? = if (random.nextFloat() < 0.3f) {
      floatArrayOf(between(random, -0.6f, 0.6f), between(random, -0.5f, 0.5f), between(random, 0.4f, 0.75f))
    } else {
      null
    }
    var lean = (normal(random) * 0.035f).coerceIn(-0.08f, 0.08f)
    val pace = between(random, 0.6f, 1.3f)
    val freqs = FloatArray(3) { between(random, 0.15f, 0.6f) }
    val phases = FloatArray(3) { between(random, 0f, TAU) }
    /** Which of the uneven outlines it has. */
    val outline = random.nextInt(OUTLINES)
    /** Where the water it took up is putting it, or nowhere. */
    var toX = Float.NaN
    var toY = Float.NaN
    /** The running drop it is draining into, or none. */
    var into: Drop? = null

    /** How much of it is there: swelling in as it lands, drying away when old. */
    fun shown(): Float {
      val come = 1f - (1f - min(1f, age / LAND_S)).let { it * it * it }
      val go = if (into != null) 1f else ((life + DRY_S - age) / DRY_S).coerceIn(0f, 1f)
      return come * go
    }

    /** How far it has drawn out downward with running, nought to one. */
    fun run() = min(1f, v / 70f)

    /** How far it is still splayed from landing, nought once drawn together. */
    fun splay() = exp(-age / 0.07f)

    /** How far from its middle it reaches, drawn out, splayed and with its twin. */
    fun reach() = r * (1.3f * (1f + 1.6f * splay()) * (1f + 0.45f * run()) * squash + 1.2f) + 2f
  }

  val statics = ArrayList<Drop>()
  val sliders = ArrayList<Drop>()
  val draining = ArrayList<Drop>()
  private val random = Random(seed)
  /** How long it has rained, for the gusts and each running drop's pace. */
  var time = 0f
    private set

  /** The pane in cells of [CELL] points: how clear it is wiped, and how wet. */
  val columns = (w / CELL).toInt() + 1
  val rows = (h / CELL).toInt() + 1
  val clear = FloatArray(columns * rows)
  val wet = FloatArray(columns * rows)

  /** Raining a while first, unseen, so that the pane is as it would be after raining a while. */
  fun warm() {
    repeat(STARTING) { land(between(random, 0f, 20f)) }
    repeat((WARM_S / STEP_S).toInt()) { step(STEP_S) }
  }

  /** Some rain more, [dt] seconds of it. */
  fun step(dt: Float) {
    time += dt
    // In gusts: the rain comes harder and softer.
    val gust = 1f + 0.9f * sin(time * 1.3f) + 0.5f * sin(time * 3.7f + 1f)
    repeat(poisson(max(0.45f, 1.8f * gust) * HARDER * dt)) { land(0f) }
    for (drop in statics) drop.age += dt
    for (drop in sliders) drop.age += dt
    for (drop in draining) drop.age += dt
    statics.removeAll { it.age >= it.life + DRY_S }
    gather(dt)
    slide(dt)
    meet()
    drain(dt)
    fade(dt)
  }

  private fun land(age: Float) {
    // Mostly small drops, now and then a big one; none so small it is only a glint, none huge (Kayra).
    val r = exp(1.75f + 0.3f * normal(random)).coerceIn(3.6f, 10f)
    var x = between(random, 0f, w)
    var y = between(random, 0f, h)
    // Fewer running than there should be: more of the rain falls where drops already are, and they gather.
    val near = 0.25f + 0.35f * max(0f, 1f - sliders.size / RUNNING.toFloat())
    if (statics.isNotEmpty() && age == 0f && random.nextFloat() < near) {
      val at = heavyPick()
      val angle = between(random, 0f, TAU)
      val reach = (at.r + r) * between(random, 0.5f, 0.9f)
      x = at.x + cos(angle) * reach
      y = at.y + sin(angle) * reach
    }
    statics.add(Drop(x, y, r, age, random))
  }

  /** A drop on the pane, the larger and the wetter where it is the likelier. */
  private fun heavyPick(): Drop {
    var total = 0f
    for (drop in statics) total += weight(drop)
    var left = random.nextFloat() * total
    for (drop in statics) {
      left -= weight(drop)
      if (left <= 0f) return drop
    }
    return statics.last()
  }

  private fun weight(drop: Drop) = drop.r * drop.r * (1f + 3f * wetAt(drop.x, drop.y))

  /** Drops that touch on the pane are one: the smaller drains into the larger, which eases a little toward it; heavy enough, it runs. */
  private fun gather(dt: Float) {
    val order = statics.sortedByDescending { it.r }
    // A drop taken up is draining into another, which is how it is known to be gone from the pane.
    for (d in order) {
      if (d.into != null) continue
      for (e in order) {
        if (e === d || e.into != null || e.r > d.r || e.age < LAND_S) continue
        if (hypot(e.x - d.x, e.y - d.y) < (d.r + e.r) * 0.85f) {
          val share = e.r * e.r / (d.r * d.r + e.r * e.r)
          d.toX = d.x + (e.x - d.x) * share
          d.toY = d.y + (e.y - d.y) * share
          d.r = min(BIGGEST, sqrt(d.r * d.r + e.r * e.r))
          d.life = max(d.life, d.age + 60f)
          statics.remove(e)
          e.into = d
          draining.add(e)
        }
      }
    }
    val ease = 1f - Math.pow(0.75, (dt / STEP_S).toDouble()).toFloat()
    val iterator = statics.iterator()
    while (iterator.hasNext()) {
      val d = iterator.next()
      // Eased to where the water it took up has put it, never moved at once.
      if (!d.toX.isNaN()) {
        d.x += (d.toX - d.x) * ease
        d.y += (d.toY - d.y) * ease
        if (abs(d.toX - d.x) < 0.1f && abs(d.toY - d.y) < 0.1f) {
          d.toX = Float.NaN
          d.toY = Float.NaN
        }
      }
      // Heavy enough, it runs: from rest, easing into it.
      if (d.r >= HEAVY) {
        iterator.remove()
        d.toX = Float.NaN
        d.toY = Float.NaN
        sliders.add(d)
      }
    }
  }

  private fun slide(dt: Float) {
    val straighten = exp(-dt * ln(2f) / STRAIGHTEN_S)
    val iterator = sliders.listIterator()
    val beads = ArrayList<Drop>()
    while (iterator.hasNext()) {
      val d = iterator.next()
      // Its pace wanders smoothly, slower and faster, never a stop and a start: a slow mix of a few waves of its own.
      var waves = 0f
      for (k in 0 until 3) waves += sin(time * d.freqs[k] * TAU + d.phases[k])
      val swell = 0.5f + 0.5f * waves / 3f
      // Heavier is faster; one grown too light to run, by the beads it leaves, comes to rest.
      val target = if (d.r > STALL) (16f + 6.5f * d.r) * d.pace * (0.35f + 0.8f * swell) * QUICKER else 0f
      // With weight to it: it eases toward that pace, and never jumps to it.
      d.v += (target - d.v) * min(1f, dt * 2.2f)
      // Gravity straightens it: its slant only ever grows less.
      d.lean *= straighten
      keepToWet(d)
      val x0 = d.x
      val y0 = d.y
      d.y += d.v * dt
      d.x += d.v * dt * d.lean
      track(x0, y0 - d.r, d.x, d.y - d.r, max(2f, d.r * 1.1f))
      // Takes up what it meets: they drain into it.
      val met = statics.iterator()
      while (met.hasNext()) {
        val s = met.next()
        if (abs(s.x - d.x) < d.r + s.r && abs(s.y - d.y) < d.r + s.r) {
          met.remove()
          s.into = d
          draining.add(s)
          d.r = min(BIGGEST, sqrt(d.r * d.r + s.r * s.r))
          // Taking up another, it is heavier and gives way a little faster.
          d.v += 3f * s.r
        }
      }
      // Leaves a few beads behind, now and then, the more the faster it goes; small ones dry sooner.
      if (random.nextFloat() < 0.036f * d.v * dt) {
        val bead = Drop(
          d.x + between(random, -d.r * 0.4f, d.r * 0.4f),
          d.y - d.r * between(random, 1.5f, 3f),
          between(random, 2f, 3.4f),
          0f,
          random,
        )
        bead.life = between(random, 20f, 45f)
        beads.add(bead)
        d.r -= 0.12f
      }
      if (d.r <= STALL && d.v < 1.5f) {
        // Come to rest, a drop on the pane like any other, until another runs into it.
        iterator.remove()
        d.v = 0f
        statics.add(d)
      } else if (d.y - d.r * 2f > h) {
        iterator.remove()
      }
    }
    statics.addAll(beads)
  }

  /**
   * A wet track just below and beside it: it keeps to it, as water runs
   * where water ran. Straightened onto it, never turned off its way, and
   * drawn sideways only a little.
   */
  private fun keepToWet(d: Drop) {
    if (d.v <= 5f) return
    val ahead = d.y + d.r * 1.5f
    var best = 0f
    var bestX = 0f
    var x = d.x - d.r
    while (x <= d.x + d.r) {
      val here = wetAt(x, ahead)
      if (here > best) {
        best = here
        bestX = x
      }
      x += CELL
    }
    if (best > 0.3f) {
      d.lean = 0f
      d.x += ((bestX - d.x) * 0.15f).coerceIn(-0.4f, 0.4f)
    }
  }

  /** Two running drops that meet are one: the smaller drains into the larger, which is the heavier and the straighter for it. */
  private fun meet() {
    var i = 0
    outer@ while (i < sliders.size) {
      var j = i + 1
      while (j < sliders.size) {
        val a = sliders[i]
        val b = sliders[j]
        if (abs(a.x - b.x) < (a.r + b.r) * 0.8f && abs(a.y - b.y) < (a.r + b.r) * 0.9f) {
          val big = if (a.r >= b.r) a else b
          val small = if (big === a) b else a
          val share = big.r * big.r / (big.r * big.r + small.r * small.r)
          big.r = min(BIGGEST, sqrt(big.r * big.r + small.r * small.r))
          big.v = max(big.v, small.v) + 2f * small.r
          // Its slant only ever less, as gravity has it: the heavier water goes straighter.
          big.lean *= share
          sliders.remove(small)
          small.into = big
          draining.add(small)
          // Gone from where it was in the list, the next one is there now: looked at in its place.
          if (small === a) continue@outer
          continue
        }
        j++
      }
      i++
    }
  }

  /** Drawn into the drop that met it, and smaller as it goes. */
  private fun drain(dt: Float) {
    val k = min(1f, dt / 0.12f)
    val iterator = draining.iterator()
    while (iterator.hasNext()) {
      val s = iterator.next()
      val into = s.into
      if (into == null) {
        iterator.remove()
        continue
      }
      s.x += (into.x - s.x) * k
      s.y += (into.y - s.y) * k
      s.r *= 1f - k * 0.8f
      if (s.r < 0.3f) iterator.remove()
    }
  }

  /** The pane mists over again where it was wiped, in a few seconds, and dries where it was wet, in half a minute. */
  private fun fade(dt: Float) {
    val mist = exp(dt * MIST_BACK_PER_S)
    val dry = exp(-dt * ln(2f) / WET_HALF_S)
    for (k in clear.indices) {
      if (clear[k] > 0f) clear[k] = if (clear[k] < 0.004f) 0f else clear[k] * mist
      if (wet[k] > 0f) wet[k] = if (wet[k] < 0.004f) 0f else wet[k] * dry
    }
  }

  /** Where a drop ran, from ([x0], [y0]) to ([x1], [y1]), [width] wide: wiped clear, and wet. */
  private fun track(x0: Float, y0: Float, x1: Float, y1: Float, width: Float) {
    val half = width / 2f
    val c0 = max(0, ((min(x0, x1) - half) / CELL).toInt())
    val c1 = min(columns - 1, ((max(x0, x1) + half) / CELL).toInt())
    val r0 = max(0, ((min(y0, y1) - half) / CELL).toInt())
    val r1 = min(rows - 1, ((max(y0, y1) + half) / CELL).toInt())
    val dx = x1 - x0
    val dy = y1 - y0
    val length = dx * dx + dy * dy
    for (row in r0..r1) for (column in c0..c1) {
      val px = (column + 0.5f) * CELL
      val py = (row + 0.5f) * CELL
      val along = if (length > 0f) (((px - x0) * dx + (py - y0) * dy) / length).coerceIn(0f, 1f) else 0f
      val far = hypot(px - (x0 + dx * along), py - (y0 + dy * along))
      // Soft at its sides, as the preview's wiped track is blurred a little.
      val how = ((half + 1.5f - far) / 3f).coerceIn(0f, 1f)
      if (how <= 0f) continue
      val k = row * columns + column
      if (how > clear[k]) clear[k] = how
      if (how > wet[k]) wet[k] = how
    }
  }

  fun wetAt(x: Float, y: Float): Float {
    val column = (x / CELL).toInt()
    val row = (y / CELL).toInt()
    if (column < 0 || row < 0 || column >= columns || row >= rows) return 0f
    return wet[row * columns + column]
  }

  private fun poisson(mean: Float): Int {
    // Few enough a step that counting arrivals one by one is plenty.
    val limit = exp(-mean)
    var count = 0
    var product = random.nextFloat()
    while (product > limit) {
      count++
      product *= random.nextFloat()
    }
    return count
  }

  companion object {
    /** The preview's width, which is the screen's shorter side, in its points: every size here is a share of it. */
    const val SHORT = 540f
    /** How many outlines there are to choose from: see [RainView]. */
    const val OUTLINES = 8
    /** How big a cell of the wiped and wet pane is. */
    const val CELL = 2f
    /** How long a landing drop takes to swell to its size, and an old one to dry away. */
    const val LAND_S = 0.12f
    const val DRY_S = 3f
    /** As heavy as this, a drop on the pane runs; lighter than [STALL] a running one slows to a rest. */
    const val HEAVY = 9.5f
    const val STALL = 6.3f
    /** About how many drops are running down the pane at once. */
    const val RUNNING = 6
    /** No drop grows past this, however many it takes up. */
    const val BIGGEST = 15f
    /** How much more rain lands than in the preview: a little (5 Dec, Kayra, trying it on the phone). */
    const val HARDER = 1.4f
    /** How much quicker a drop runs than in the preview: a little (5 Dec, Kayra, trying it on the phone). */
    const val QUICKER = 1.25f
    /** How fast gravity straightens a run: its slant halves in about this many seconds. */
    const val STRAIGHTEN_S = 2.5f
    /** The wiped pane mists over as the preview's did, by 1.5% a frame at thirty a second. */
    val MIST_BACK_PER_S = (30.0 * ln(0.985)).toFloat()
    const val WET_HALF_S = 25f
    /** How the preview stepped, and began: fifty drops, then twelve seconds of rain. */
    const val STEP_S = 1f / 30f
    const val STARTING = 50
    const val WARM_S = 12f
    const val TAU = (2 * PI).toFloat()

    fun between(random: Random, low: Float, high: Float) = low + random.nextFloat() * (high - low)

    fun normal(random: Random): Float {
      val u = max(1e-9, random.nextDouble())
      return (sqrt(-2.0 * ln(u)) * cos(2.0 * PI * random.nextDouble())).toFloat()
    }
  }
}
