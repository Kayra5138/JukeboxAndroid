package expo.modules.jukeboxaudio

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import com.facebook.react.uimanager.PointerEvents
import com.facebook.react.uimanager.ReactPointerEventsView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.random.Random

/**
 * The patterns a recap card can be drawn on, over its gradient (3 Dec, Kayra
 * chose four): the grooves of a great record coming in from a corner; the
 * period as a sound wave, a thin bar to each stripe of it as tall as it was
 * listened to; large shapes of the card's colours; and a halftone screen of
 * dots. Each in [ink] (the card's accent) let through thinly, or in the
 * card's [shade] for the shapes, so that the white writing over it reads as
 * on the gradient alone.
 *
 * Drawn on a canvas, which a picture of the card taken in software keeps;
 * thousands of dots as views would have been too many to draw and to keep.
 * Where a pattern is placed comes from [seed], the card's album, so the same
 * card is the same picture every time.
 */
@SuppressLint("ViewConstructor")
class GroundView(context: Context, appContext: AppContext) : ExpoView(context, appContext), ReactPointerEventsView {
  override val pointerEvents: PointerEvents = PointerEvents.NONE

  private var kind = "grooves"
  private var ink = Color.WHITE
  private var shade = Color.BLACK
  private var deep = Color.BLACK
  private var values: List<Float> = emptyList()
  private var seed = 0

  private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
  private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeCap = Paint.Cap.ROUND
  }

  init {
    setWillNotDraw(false)
  }

  fun setKind(value: String?) {
    kind = value ?: "grooves"
    invalidate()
  }

  fun setInk(value: String?) {
    ink = parsed(value, ink)
    invalidate()
  }

  fun setShade(value: String?) {
    shade = parsed(value, shade)
    invalidate()
  }

  fun setDeep(value: String?) {
    deep = parsed(value, deep)
    invalidate()
  }

  fun setValues(value: List<Double>) {
    values = value.map { it.toFloat() }
    invalidate()
  }

  fun setSeed(value: String?) {
    // The same album, the same picture: a number made of its id.
    seed = (value ?: "").fold(7) { sum, char -> sum * 31 + char.code }
    invalidate()
  }

  private fun parsed(colour: String?, otherwise: Int): Int =
    try { if (colour == null) otherwise else Color.parseColor(colour) } catch (_: IllegalArgumentException) { otherwise }

  private fun alpha(colour: Int, share: Float) =
    Color.argb((share.coerceIn(0f, 1f) * 255).toInt(), Color.red(colour), Color.green(colour), Color.blue(colour))

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (width <= 0 || height <= 0) return
    when (kind) {
      "grooves" -> grooves(canvas)
      "wave" -> wave(canvas)
      "shapes" -> shapes(canvas)
      "dots" -> dots(canvas)
    }
  }

  /** A record far larger than the card, its middle off one of its lower corners, its grooves running across it. */
  private fun grooves(canvas: Canvas) {
    val random = Random(seed)
    val w = width.toFloat()
    val h = height.toFloat()
    val cx = if (random.nextBoolean()) w * 0.82f else w * 0.18f
    val cy = h * (0.86f + random.nextFloat() * 0.1f)
    val far = hypot(max(cx, w - cx), cy) * 1.05f
    val step = w / 70f
    line.color = alpha(ink, 0.08f)
    line.strokeWidth = max(1f, w / 900f)
    var r = w * 0.16f
    var at = 0
    while (r < far) {
      // Every fourth a little brighter, as the grooves between songs catch the light; clearer than at first (3 Dec, Kayra).
      line.color = alpha(ink, if (at % 4 == 0) 0.19f else 0.11f)
      canvas.drawCircle(cx, cy, r, line)
      r += step
      at += 1
    }
    // The label, and the light across the grooves at two places; the hole in it the card's own colour
    // a little darker, not a black that the eye went to first (3 Dec, Kayra).
    fill.color = alpha(ink, 0.12f)
    canvas.drawCircle(cx, cy, w * 0.13f, fill)
    fill.color = alpha(deep, 0.35f)
    canvas.drawCircle(cx, cy, w * 0.012f, fill)
    for (turn in listOf(-120.0, 60.0)) {
      val a = Math.toRadians(turn)
      val path = Path().apply {
        moveTo(cx, cy)
        lineTo(cx + (cos(a - 0.06) * far).toFloat(), cy + (sin(a - 0.06) * far).toFloat())
        lineTo(cx + (cos(a + 0.06) * far).toFloat(), cy + (sin(a + 0.06) * far).toFloat())
        close()
      }
      fill.color = alpha(ink, 0.035f)
      canvas.drawPath(path, fill)
    }
  }

  /** The period's listening as a sound wave across the card: a bar to each stripe, as tall as it was heard, mirrored about the middle. */
  private fun wave(canvas: Canvas) {
    val w = width.toFloat()
    val h = height.toFloat()
    val heard = if (values.isNotEmpty()) values else List(60) { 0f }
    val most = heard.maxOrNull()?.takeIf { it > 0f } ?: 1f
    val count = heard.size
    val pitch = w / count
    val bar = max(1.5f, pitch * 0.42f)
    val middle = h * 0.62f
    val reach = h * 0.3f
    line.strokeWidth = bar
    heard.forEachIndexed { at, value ->
      // Taller as more was heard, and never nothing, so that a quiet week is a tick and not a gap.
      val tall = reach * (0.04f + 0.96f * sqrt(value / most))
      val x = pitch * (at + 0.5f)
      line.color = alpha(ink, 0.1f + 0.12f * (value / most))
      canvas.drawLine(x, middle - tall, x, middle + tall, line)
    }
  }

  /**
   * Large shapes of the card's own colours, one of four ways of laying them
   * out chosen by the album, and placed and sized by it (3 Dec, Kayra: every
   * card's shapes came out alike): rounds rising from a corner, bands across
   * at a slant, arcs of rings, and a stack of turned squares.
   */
  private fun shapes(canvas: Canvas) {
    val random = Random(seed)
    val w = width.toFloat()
    val h = height.toFloat()
    val left = random.nextBoolean()
    // Mirrored about the middle for half of the albums, so that the same way of laying out is not always on the same side.
    fun x(share: Float) = if (left) w * share else w * (1f - share)
    line.strokeWidth = max(1.5f, w / 300f)
    when (Math.floorMod(seed, 4)) {
      0 -> {
        // Rounds of three sizes rising from a lower corner, one inside the other's edge.
        fill.color = alpha(shade, 0.85f)
        canvas.drawCircle(x(-0.1f + random.nextFloat() * 0.15f), h * (0.78f + random.nextFloat() * 0.15f), w * (0.8f + random.nextFloat() * 0.3f), fill)
        fill.color = alpha(ink, 0.12f)
        canvas.drawCircle(x(0.85f + random.nextFloat() * 0.2f), h * (0.05f + random.nextFloat() * 0.2f), w * (0.35f + random.nextFloat() * 0.25f), fill)
        line.color = alpha(ink, 0.2f)
        canvas.drawCircle(x(0.2f + random.nextFloat() * 0.2f), h * (0.12f + random.nextFloat() * 0.2f), w * (0.15f + random.nextFloat() * 0.12f), line)
      }
      1 -> {
        // Bands across the card at a slant, of the card's dark and its accent.
        canvas.save()
        canvas.rotate((if (left) -1 else 1) * (18f + random.nextFloat() * 22f), w / 2, h / 2)
        val band = h * (0.1f + random.nextFloat() * 0.06f)
        var y = -h * 0.2f + random.nextFloat() * band
        var at = 0
        while (y < h * 1.2f) {
          fill.color = if (at % 3 == 1) alpha(ink, 0.1f) else alpha(shade, if (at % 2 == 0) 0.7f else 0.35f)
          canvas.drawRect(-w, y, w * 2, y + band * (0.5f + random.nextFloat() * 0.7f), fill)
          y += band * 1.6f
          at += 1
        }
        canvas.restore()
      }
      2 -> {
        // Arcs of rings, as if from a great round off the card's side.
        val cx = x(-0.25f - random.nextFloat() * 0.2f)
        val cy = h * (0.3f + random.nextFloat() * 0.4f)
        var r = w * 0.3f
        var at = 0
        while (r < w * 1.8f) {
          line.strokeWidth = w * (if (at % 3 == 0) 0.05f else 0.018f)
          line.color = if (at % 3 == 0) alpha(shade, 0.7f) else alpha(ink, 0.09f)
          canvas.drawCircle(cx, cy, r, line)
          r += w * (0.11f + random.nextFloat() * 0.05f)
          at += 1
        }
      }
      else -> {
        // Squares turned and stacked down one side, larger to smaller.
        var side = w * (0.62f + random.nextFloat() * 0.2f)
        var y = h * (0.55f + random.nextFloat() * 0.2f)
        var at = 0
        while (side > w * 0.12f && at < 5) {
          canvas.save()
          val sx = x(0.82f - at * 0.05f)
          canvas.rotate((if (left) 1 else -1) * (10f + at * 12f + random.nextFloat() * 8f), sx, y)
          fill.color = if (at % 2 == 0) alpha(shade, 0.65f) else alpha(ink, 0.1f)
          canvas.drawRect(RectF(sx - side / 2, y - side / 2, sx + side / 2, y + side / 2), fill)
          canvas.restore()
          y -= side * 0.42f
          side *= 0.66f
          at += 1
        }
        line.color = alpha(ink, 0.18f)
        line.strokeWidth = max(1.5f, w / 300f)
        canvas.drawCircle(x(0.18f), h * (0.82f + random.nextFloat() * 0.1f), w * 0.2f, line)
      }
    }
  }

  /** A halftone screen across the card, its dots growing and shrinking across it in a slow swell placed by the album. */
  private fun dots(canvas: Canvas) {
    val random = Random(seed)
    val w = width.toFloat()
    val h = height.toFloat()
    val pitch = w / 34f
    val phaseX = random.nextFloat() * 6f
    val phaseY = random.nextFloat() * 6f
    // Where the dots are largest, as if a light were off one corner.
    val lx = if (random.nextBoolean()) 0f else w
    val ly = if (random.nextBoolean()) 0f else h
    val farthest = hypot(w, h)
    fill.color = alpha(ink, 0.15f)
    var row = 0
    var y = pitch / 2
    while (y < h) {
      // Every other row a half step along, as a printer's screen is set.
      var x = if (row % 2 == 0) pitch / 2 else pitch
      while (x < w) {
        val near = 1f - hypot(x - lx, y - ly) / farthest
        val swell = 0.5f + 0.25f * sin(x / w * 5f + phaseX) * cos(y / h * 4f + phaseY)
        val r = pitch * 0.42f * min(1f, max(0.08f, near * 0.8f + swell * 0.4f))
        canvas.drawCircle(x, y, r, fill)
        x += pitch
      }
      y += pitch * 0.87f
      row += 1
    }
  }
}
