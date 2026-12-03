package expo.modules.jukeboxaudio

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.SweepGradient
import android.graphics.Typeface
import com.facebook.react.uimanager.PointerEvents
import com.facebook.react.uimanager.ReactPointerEventsView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin
import kotlin.random.Random

/**
 * The picture of a kind of listener on the recap's card (3 Dec, Kayra: "a
 * much more detailed, finer piece of work, made once and kept"): a crescent
 * moon holding the song of the nights among stars, the sun of the mornings
 * coming up over hills, a heart with the artist in it, the song of a day
 * inside the arrow of a repeat, a compass with the new artists going round
 * it, covers hurrying past a skip, a record played round to its end, and
 * the year's covers in a ring.
 *
 * Drawn on a canvas in a frame 270 by 220 scaled to the view, so the card
 * written out has every line of it; the pictures are the period's own, read
 * by [CoverBitmaps] and cut to their shapes here. [kind] is the listener's
 * kind as the recap names it, [pictures] its covers and photographs in order,
 * [share] how far round the record's ring goes, [accent] the card's.
 */
@SuppressLint("ViewConstructor")
class EmblemView(context: Context, appContext: AppContext) : ExpoView(context, appContext), ReactPointerEventsView {
  override val pointerEvents: PointerEvents = PointerEvents.NONE

  private var kind = "allRounder"
  private var pictures: List<String?> = emptyList()
  private var share = 1f
  private var accent = Color.WHITE

  private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
  private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeCap = Paint.Cap.ROUND
    strokeJoin = Paint.Join.ROUND
  }
  private val image = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
  private val matrix = Matrix()

  init {
    setWillNotDraw(false)
    // Blurs on a software layer, which is also how the card is written out.
    setLayerType(LAYER_TYPE_SOFTWARE, null)
  }

  fun setKind(value: String?) {
    kind = value ?: "allRounder"
    invalidate()
  }

  fun setPictures(value: List<String?>) {
    pictures = value
    invalidate()
  }

  fun setShare(value: Float) {
    share = value.coerceIn(0f, 1f)
    invalidate()
  }

  fun setAccent(value: String?) {
    accent = try { if (value == null) Color.WHITE else Color.parseColor(value) } catch (_: IllegalArgumentException) { Color.WHITE }
    invalidate()
  }

  // The frame everything is drawn in, and how many pixels one of its points is.
  private var k = 1f
  private fun u(points: Float) = points * k

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (width <= 0 || height <= 0) return
    k = min(width / FRAME_W, height / FRAME_H)
    canvas.save()
    // Centred in the view at the frame's own shape.
    canvas.translate((width - u(FRAME_W)) / 2f, (height - u(FRAME_H)) / 2f)
    when (kind) {
      "night" -> night(canvas)
      "early" -> early(canvas)
      "devoted" -> devoted(canvas)
      "repeat" -> repeat(canvas)
      "explorer" -> explorer(canvas)
      "restless" -> restless(canvas)
      "whole" -> whole(canvas)
      else -> allRounder(canvas)
    }
    canvas.restore()
  }

  // ---- the pictures ----

  /** Picture [at] of the period, read at the size it is drawn, or nothing while it is being read. */
  private fun picture(at: Int, side: Float): Bitmap? {
    val uri = pictures.getOrNull(at) ?: return null
    return CoverBitmaps.get(context, uri, side.toInt(), this)
  }

  /**
   * Picture [at] drawn to fill [clip], the middle of it as a cover is shown
   * everywhere; a soft fill while it is read. With a [face], the picture's
   * point at that share of its height is put at that share of the shape's
   * instead ([face] first, then where in the shape), larger if it must be to
   * still fill it: a photograph's face, near its top, kept where the shape is
   * widest (3 Dec, Kayra: a heart cut AURORA's face off at its dip).
   */
  private fun drawPicture(canvas: Canvas, at: Int, clip: Path, bounds: RectF, face: Pair<Float, Float>? = null) {
    canvas.save()
    canvas.clipPath(clip)
    val bitmap = picture(at, bounds.width())
    if (bitmap == null) {
      fill.shader = null
      fill.color = Color.argb(40, 255, 255, 255)
      canvas.drawRect(bounds, fill)
    } else {
      var scale = maxOf(bounds.width() / bitmap.width, bounds.height() / bitmap.height)
      var top = bounds.centerY() - bitmap.height * scale / 2f
      if (face != null) {
        val (from, to) = face
        // Large enough that, put there, it still covers the top and the foot of the shape.
        scale = maxOf(scale, bounds.height() * to / (bitmap.height * from), bounds.height() * (1 - to) / (bitmap.height * (1 - from)))
        top = bounds.top + bounds.height() * to - bitmap.height * scale * from
      }
      matrix.reset()
      matrix.postScale(scale, scale)
      matrix.postTranslate(bounds.centerX() - bitmap.width * scale / 2f, top)
      canvas.drawBitmap(bitmap, matrix, image)
    }
    canvas.restore()
  }

  private fun circle(cx: Float, cy: Float, r: Float) = Path().apply { addCircle(cx, cy, r, Path.Direction.CW) }
  private fun bounds(cx: Float, cy: Float, r: Float) = RectF(cx - r, cy - r, cx + r, cy + r)

  /** Picture [at] in a round, centred at ([cx], [cy]) in the frame's points. */
  private fun roundPicture(canvas: Canvas, at: Int, cx: Float, cy: Float, r: Float) =
    drawPicture(canvas, at, circle(u(cx), u(cy), u(r)), bounds(u(cx), u(cy), u(r)))

  /** Picture [at] in a square of rounded corners, turned [turn] degrees about its middle, faded to [alpha], with a shadow under it. */
  private fun squarePicture(canvas: Canvas, at: Int, cx: Float, cy: Float, side: Float, corner: Float, turn: Float = 0f, alpha: Int = 255, shadow: Boolean = true) {
    canvas.save()
    canvas.rotate(turn, u(cx), u(cy))
    val box = RectF(u(cx - side / 2), u(cy - side / 2), u(cx + side / 2), u(cy + side / 2))
    if (shadow) shadowUnder(canvas, Path().apply { addRoundRect(box, u(corner), u(corner), Path.Direction.CW) }, (alpha * 0.55f).toInt())
    image.alpha = alpha
    drawPicture(canvas, at, Path().apply { addRoundRect(box, u(corner), u(corner), Path.Direction.CW) }, box)
    image.alpha = 255
    canvas.restore()
  }

  private fun shadowUnder(canvas: Canvas, shape: Path, alpha: Int = 140) {
    canvas.save()
    canvas.translate(0f, u(6f))
    fill.shader = null
    fill.color = Color.argb(alpha, 0, 0, 0)
    fill.maskFilter = BlurMaskFilter(u(9f), BlurMaskFilter.Blur.NORMAL)
    canvas.drawPath(shape, fill)
    fill.maskFilter = null
    canvas.restore()
  }

  private fun glow(canvas: Canvas, cx: Float, cy: Float, r: Float, colour: Int, strength: Float) {
    fill.shader = RadialGradient(u(cx), u(cy), u(r), intArrayOf(withAlpha(colour, strength), withAlpha(colour, strength * 0.35f), withAlpha(colour, 0f)), floatArrayOf(0f, 0.55f, 1f), Shader.TileMode.CLAMP)
    canvas.drawCircle(u(cx), u(cy), u(r), fill)
    fill.shader = null
  }

  /** A star of four points, lit round. */
  private fun sparkle(canvas: Canvas, cx: Float, cy: Float, r: Float, colour: Int, alpha: Float = 1f) {
    val p = Path()
    val x = u(cx)
    val y = u(cy)
    val big = u(r)
    val small = big * 0.22f
    p.moveTo(x, y - big)
    p.quadTo(x + small * 0.3f, y - small * 0.3f, x + big, y)
    p.quadTo(x + small * 0.3f, y + small * 0.3f, x, y + big)
    p.quadTo(x - small * 0.3f, y + small * 0.3f, x - big, y)
    p.quadTo(x - small * 0.3f, y - small * 0.3f, x, y - big)
    p.close()
    fill.shader = null
    fill.color = withAlpha(colour, alpha * 0.6f)
    fill.maskFilter = BlurMaskFilter(big * 0.45f, BlurMaskFilter.Blur.NORMAL)
    canvas.drawPath(p, fill)
    fill.maskFilter = null
    fill.color = withAlpha(colour, alpha)
    canvas.drawPath(p, fill)
  }

  // ---- the kinds ----

  private fun night(canvas: Canvas) {
    // The sky's dust of stars, the same for every card.
    val random = Random(7)
    fill.shader = null
    repeat(52) {
      val x = random.nextFloat() * 262f + 4f
      val y = random.nextFloat() * 170f + 2f
      val r = listOf(0.5f, 0.7f, 0.9f, 1.2f)[random.nextInt(4)]
      fill.color = withAlpha(Color.WHITE, 0.3f + random.nextFloat() * 0.6f)
      canvas.drawCircle(u(x), u(y), u(r), fill)
    }
    // Two of the stars joined, as a chart of the sky would.
    line.shader = null
    line.color = withAlpha(Color.WHITE, 0.26f)
    line.strokeWidth = u(0.7f)
    canvas.drawPath(Path().apply { moveTo(u(30f), u(36f)); lineTo(u(62f), u(58f)); lineTo(u(96f), u(46f)); lineTo(u(122f), u(16f)) }, line)
    canvas.drawPath(Path().apply { moveTo(u(222f), u(24f)); lineTo(u(240f), u(66f)); lineTo(u(234f), u(128f)) }, line)
    sparkle(canvas, 30f, 36f, 8f, STARLIGHT)
    sparkle(canvas, 122f, 16f, 5f, STARLIGHT, 0.85f)
    sparkle(canvas, 222f, 24f, 7f, STARLIGHT, 0.9f)
    sparkle(canvas, 234f, 128f, 9f, STARLIGHT)
    sparkle(canvas, 24f, 150f, 5.5f, STARLIGHT, 0.8f)

    // The moon: lit round, and a crescent of it, its hollow on the right where the song sits.
    glow(canvas, 128f, 96f, 104f, MOON, 0.45f)
    val moon = circle(u(118f), u(96f), u(72f))
    val bite = circle(u(152f), u(84f), u(62f))
    val crescent = Path().apply { op(moon, bite, Path.Op.DIFFERENCE) }
    fill.shader = RadialGradient(u(90f), u(80f), u(90f), intArrayOf(MOON_LIGHT, MOON, MOON_DARK), floatArrayOf(0f, 0.6f, 1f), Shader.TileMode.CLAMP)
    canvas.drawPath(crescent, fill)
    fill.shader = null
    // Its seas, faint, on the crescent only.
    canvas.save()
    canvas.clipPath(crescent)
    fill.color = withAlpha(MOON_DARK, 0.55f)
    canvas.drawCircle(u(70f), u(78f), u(7f), fill)
    canvas.drawCircle(u(64f), u(118f), u(10f), fill)
    canvas.drawCircle(u(86f), u(146f), u(5f), fill)
    canvas.drawCircle(u(98f), u(36f), u(4f), fill)
    canvas.restore()
    // The song of the nights in its hollow, ringed in moonlight.
    glow(canvas, 156f, 86f, 64f, MOON, 0.35f)
    roundPicture(canvas, 0, 156f, 86f, 48f)
    line.color = MOON
    line.strokeWidth = u(3f)
    canvas.drawCircle(u(156f), u(86f), u(48f), line)

    // The hill at the foot and the owl on it.
    val hill = Path().apply {
      moveTo(0f, u(196f))
      cubicTo(u(40f), u(182f), u(80f), u(190f), u(120f), u(184f))
      cubicTo(u(160f), u(178f), u(200f), u(186f), u(FRAME_W), u(180f))
      lineTo(u(FRAME_W), u(FRAME_H)); lineTo(0f, u(FRAME_H)); close()
    }
    fill.color = SILHOUETTE
    canvas.drawPath(hill, fill)
    // Sat a little into the hill, where its line is, and not over it (3 Dec, Kayra: it hung in the air).
    owl(canvas, 212f, 187f)
  }

  /** An owl sitting at ([x], [y]), its feet there: a body, two ears, its feet gripping, and eyes catching the moon. */
  private fun owl(canvas: Canvas, x: Float, y: Float) {
    fill.shader = null
    fill.color = SILHOUETTE
    canvas.drawOval(RectF(u(x - 10f), u(y - 26f), u(x + 10f), u(y)), fill)
    // Its tail under it, and its feet, two and three toes each, holding on where it sits.
    canvas.drawPath(Path().apply { moveTo(u(x - 4f), u(y - 2f)); lineTo(u(x), u(y + 5f)); lineTo(u(x + 4f), u(y - 2f)); close() }, fill)
    line.shader = null
    line.color = SILHOUETTE
    line.strokeWidth = u(1.4f)
    for (side in listOf(-1f, 1f)) {
      val fx = x + side * 4.5f
      for (toe in listOf(-1.6f, 0f, 1.6f)) canvas.drawLine(u(fx), u(y - 1f), u(fx + toe), u(y + 2.5f), line)
    }
    canvas.drawCircle(u(x), u(y - 26f), u(9f), fill)
    val ears = Path().apply {
      moveTo(u(x - 8f), u(y - 30f)); lineTo(u(x - 10f), u(y - 39f)); lineTo(u(x - 3f), u(y - 33f)); close()
      moveTo(u(x + 8f), u(y - 30f)); lineTo(u(x + 10f), u(y - 39f)); lineTo(u(x + 3f), u(y - 33f)); close()
    }
    canvas.drawPath(ears, fill)
    fill.color = MOON_LIGHT
    canvas.drawCircle(u(x - 3.6f), u(y - 27f), u(2.3f), fill)
    canvas.drawCircle(u(x + 3.6f), u(y - 27f), u(2.3f), fill)
    fill.color = SILHOUETTE
    canvas.drawCircle(u(x - 3.6f), u(y - 27f), u(1f), fill)
    canvas.drawCircle(u(x + 3.6f), u(y - 27f), u(1f), fill)
  }

  private fun early(canvas: Canvas) {
    canvas.save()
    canvas.clipRect(0f, 0f, u(FRAME_W), u(FRAME_H))
    glow(canvas, 135f, 170f, 150f, SUN_LIGHT, 0.55f)
    // The rays, longer and shorter by turns, fading out from the sun.
    for (i in 0 until 15) {
      val turn = Math.toRadians((-84 + i * 12).toDouble() - 90)
      val near = 76f
      val far = if (i % 2 == 0) 124f else 106f
      val x0 = 135f + (cos(turn) * near).toFloat()
      val y0 = 132f + (sin(turn) * near).toFloat()
      val x1 = 135f + (cos(turn) * far).toFloat()
      val y1 = 132f + (sin(turn) * far).toFloat()
      line.shader = LinearGradient(u(x0), u(y0), u(x1), u(y1), SUN, withAlpha(SUN, 0f), Shader.TileMode.CLAMP)
      line.strokeWidth = u(if (i % 2 == 0) 4f else 3f)
      canvas.drawLine(u(x0), u(y0), u(x1), u(y1), line)
    }
    line.shader = null
    // The sun: the song of the mornings, in a ring of light.
    glow(canvas, 135f, 132f, 82f, SUN, 0.6f)
    roundPicture(canvas, 0, 135f, 132f, 58f)
    line.color = SUN_LIGHT
    line.strokeWidth = u(3f)
    canvas.drawCircle(u(135f), u(132f), u(58f), line)
    // The hills it comes up over, nearer and darker, the sun behind them.
    hills(canvas)
    // Birds going over.
    line.color = Color.rgb(58, 26, 58)
    line.strokeWidth = u(1.6f)
    for ((bx, by, bw) in listOf(Triple(36f, 40f, 18f), Triple(60f, 28f, 12f), Triple(202f, 50f, 16f), Triple(224f, 36f, 10f))) {
      val bird = Path().apply {
        moveTo(u(bx), u(by + bw / 4))
        quadTo(u(bx + bw / 4), u(by), u(bx + bw / 2), u(by + bw / 4))
        quadTo(u(bx + 3 * bw / 4), u(by), u(bx + bw), u(by + bw / 4))
      }
      canvas.drawPath(bird, line)
    }
    canvas.restore()
  }

  private fun hills(canvas: Canvas) {
    val layers = listOf(
      Triple(150f, intArrayOf(Color.argb(220, 194, 87, 122), Color.argb(220, 160, 70, 110)), floatArrayOf(40f, 20f, 80f, 36f, 120f, 28f, 170f, 18f, 210f, 36f)),
      Triple(166f, intArrayOf(Color.rgb(122, 47, 94), Color.rgb(100, 38, 80)), floatArrayOf(50f, 30f, 100f, 48f, 150f, 38f, 200f, 28f, 230f, 42f)),
      Triple(182f, intArrayOf(Color.rgb(62, 26, 64), Color.rgb(46, 20, 50)), floatArrayOf(60f, 52f, 120f, 66f, 180f, 56f, 220f, 50f, 250f, 58f)),
    )
    for ((top, colours, wave) in layers) {
      val p = Path().apply {
        moveTo(0f, u(top))
        cubicTo(u(wave[0]), u(top - 14f), u(wave[2]), u(top + 8f), u(135f), u(top - 2f))
        cubicTo(u(190f), u(top - 12f), u(wave[8]), u(top + 6f), u(FRAME_W), u(top - 6f))
        lineTo(u(FRAME_W), u(FRAME_H)); lineTo(0f, u(FRAME_H)); close()
      }
      fill.shader = LinearGradient(0f, u(top - 14f), 0f, u(FRAME_H), colours[0], colours[1], Shader.TileMode.CLAMP)
      canvas.drawPath(p, fill)
    }
    fill.shader = null
  }

  /** A heart [w] wide whose top middle is at ([cx], [top]). */
  private fun heart(cx: Float, top: Float, w: Float): Path {
    val h = w * 0.92f
    return Path().apply {
      moveTo(u(cx), u(top + h * 0.26f))
      cubicTo(u(cx), u(top + h * 0.02f), u(cx - w * 0.5f), u(top - h * 0.06f), u(cx - w * 0.5f), u(top + h * 0.3f))
      cubicTo(u(cx - w * 0.5f), u(top + h * 0.6f), u(cx - w * 0.18f), u(top + h * 0.78f), u(cx), u(top + h))
      cubicTo(u(cx + w * 0.18f), u(top + h * 0.78f), u(cx + w * 0.5f), u(top + h * 0.6f), u(cx + w * 0.5f), u(top + h * 0.3f))
      cubicTo(u(cx + w * 0.5f), u(top - h * 0.06f), u(cx), u(top + h * 0.02f), u(cx), u(top + h * 0.26f))
      close()
    }
  }

  private fun devoted(canvas: Canvas) {
    // Small hearts round it.
    for ((x, y, w, a) in listOf(listOf(36f, 40f, 16f, 0.7f), listOf(230f, 62f, 12f, 0.6f), listOf(222f, 170f, 18f, 0.7f), listOf(48f, 164f, 10f, 0.5f))) {
      fill.shader = null
      fill.color = withAlpha(Color.rgb(255, 143, 168), a)
      canvas.drawPath(heart(x, y, w), fill)
    }
    val outer = heart(135f, 14f, 184f)
    shadowUnder(canvas, outer, 150)
    fill.shader = LinearGradient(u(70f), u(14f), u(200f), u(190f), intArrayOf(Color.rgb(255, 122, 152), Color.rgb(224, 48, 90), Color.rgb(160, 24, 66)), floatArrayOf(0f, 0.6f, 1f), Shader.TileMode.CLAMP)
    canvas.drawPath(outer, fill)
    fill.shader = null
    // The artist inside, cut to the heart, and a gloss over its upper left.
    val inner = heart(135f, 26f, 158f)
    val box = RectF(u(135f - 79f), u(26f), u(135f + 79f), u(26f + 158f * 0.92f))
    // A face near the top of a photograph, put a little under the middle of the heart, below its dip and where it is widest.
    drawPicture(canvas, 0, inner, box, face = 0.3f to 0.44f)
    canvas.save()
    canvas.clipPath(inner)
    glow(canvas, 96f, 58f, 52f, Color.WHITE, 0.32f)
    canvas.restore()
    sparkle(canvas, 226f, 28f, 8f, Color.rgb(255, 208, 220))
    sparkle(canvas, 34f, 116f, 6f, Color.rgb(255, 208, 220), 0.9f)
  }

  private fun repeat(canvas: Canvas) {
    val cx = 135f
    val cy = 105f
    // The track a song goes round on, dashed, and the arrow going round on it.
    line.shader = null
    line.color = withAlpha(accent, 0.35f)
    line.strokeWidth = u(1f)
    line.pathEffect = DashPathEffect(floatArrayOf(u(4f), u(4f)), 0f)
    canvas.drawCircle(u(cx), u(cy), u(104f), line)
    line.pathEffect = null
    val r = 86f
    val start = -50f
    val sweep = 290f
    line.shader = SweepGradient(u(cx), u(cy), intArrayOf(withAlpha(accent, 0.15f), accent, accent), floatArrayOf(0f, 0.25f, 1f)).also {
      it.setLocalMatrix(Matrix().apply { setRotate(start, u(cx), u(cy)) })
    }
    line.strokeWidth = u(13f)
    canvas.drawArc(bounds(u(cx), u(cy), u(r)), start, sweep, false, line)
    line.shader = null
    // Its head, pointing on round, where the arrow ends.
    val end = Math.toRadians((start + sweep).toDouble())
    val ex = cx + (cos(end) * r).toFloat()
    val ey = cy + (sin(end) * r).toFloat()
    val along = end + Math.PI / 2
    val ax = cos(along).toFloat()
    val ay = sin(along).toFloat()
    val outx = cos(end).toFloat()
    val outy = sin(end).toFloat()
    val head = Path().apply {
      moveTo(u(ex + ax * 16f), u(ey + ay * 16f))
      lineTo(u(ex - ax * 4f + outx * 15f), u(ey - ay * 4f + outy * 15f))
      lineTo(u(ex - ax * 4f - outx * 15f), u(ey - ay * 4f - outy * 15f))
      close()
    }
    fill.shader = null
    fill.color = accent
    canvas.drawPath(head, fill)
    // The song of the day in the middle, turned a little.
    squarePicture(canvas, 0, cx, cy, 104f, 14f, turn = -4f)
  }

  private fun explorer(canvas: Canvas) {
    val cx = 135f
    val cy = 105f
    // The orbit the new artists go round on.
    line.shader = null
    line.color = withAlpha(accent, 0.4f)
    line.strokeWidth = u(1.5f)
    line.pathEffect = DashPathEffect(floatArrayOf(u(5f), u(5f)), 0f)
    canvas.drawCircle(u(cx), u(cy), u(ORBIT), line)
    line.pathEffect = null
    // The compass: its face, its rim and the inner rim, small enough for the artists round it to sit on its rim and not over its marks.
    shadowUnder(canvas, circle(u(cx), u(cy), u(72f)), 120)
    fill.shader = RadialGradient(u(cx), u(cy), u(72f), Color.rgb(29, 58, 94), Color.rgb(15, 36, 64), Shader.TileMode.CLAMP)
    canvas.drawCircle(u(cx), u(cy), u(72f), fill)
    fill.shader = null
    line.color = accent
    line.strokeWidth = u(3f)
    canvas.drawCircle(u(cx), u(cy), u(72f), line)
    line.color = withAlpha(accent, 0.35f)
    line.strokeWidth = u(1f)
    canvas.drawCircle(u(cx), u(cy), u(65f), line)
    // Its marks, larger at the four quarters and the four between.
    line.color = accent
    for (a in 0 until 360 step 15) {
      val turn = Math.toRadians(a.toDouble() - 90)
      val long = a % 45 == 0
      val r0 = if (long) 54f else 59f
      line.strokeWidth = u(if (long) 2.5f else 1.5f)
      canvas.drawLine(u(cx + (cos(turn) * r0).toFloat()), u(cy + (sin(turn) * r0).toFloat()), u(cx + (cos(turn) * 64f).toFloat()), u(cy + (sin(turn) * 64f).toFloat()), line)
    }
    // The rose behind the needle, faint.
    val rose = Path().apply {
      for (i in 0 until 8) {
        val a = Math.toRadians(i * 45.0 - 90)
        val far = if (i % 2 == 0) 44f else 29f
        val side = Math.toRadians(i * 45.0 - 90 + 22.5)
        val x = cx + (cos(a) * far).toFloat()
        val y = cy + (sin(a) * far).toFloat()
        val sx = cx + (cos(side) * 8f).toFloat()
        val sy = cy + (sin(side) * 8f).toFloat()
        if (i == 0) moveTo(u(x), u(y)) else lineTo(u(x), u(y))
        lineTo(u(sx), u(sy))
      }
      close()
    }
    fill.color = withAlpha(Color.rgb(207, 230, 255), 0.22f)
    canvas.drawPath(rose, fill)
    // The needle: north red, south pale.
    val north = Path().apply { moveTo(u(cx), u(cy - 53f)); lineTo(u(cx + 7f), u(cy)); lineTo(u(cx - 7f), u(cy)); close() }
    val south = Path().apply { moveTo(u(cx), u(cy + 53f)); lineTo(u(cx + 7f), u(cy)); lineTo(u(cx - 7f), u(cy)); close() }
    fill.color = Color.rgb(255, 106, 106)
    canvas.drawPath(north, fill)
    fill.color = Color.rgb(240, 244, 255)
    canvas.drawPath(south, fill)
    fill.color = accent
    canvas.drawCircle(u(cx), u(cy), u(6f), fill)
    fill.color = Color.rgb(15, 36, 64)
    canvas.drawCircle(u(cx), u(cy), u(2.5f), fill)
    // North, said.
    fill.color = accent
    fill.textAlign = Paint.Align.CENTER
    fill.textSize = u(11f)
    fill.typeface = Typeface.DEFAULT_BOLD
    canvas.drawText("N", u(cx), u(cy - 42f), fill)
    // The new artists on the orbit.
    // Each where it is wholly inside the frame: the orbit came off its foot, and the second of them with it (3 Dec).
    for ((i, at) in listOf(Triple(50.0, 30f, 0), Triple(235.0, 27f, 1), Triple(130.0, 24f, 2)).withIndex()) {
      if (i >= pictures.size) break
      val turn = Math.toRadians(at.first - 90)
      val x = cx + (cos(turn) * ORBIT).toFloat()
      val y = cy + (sin(turn) * ORBIT).toFloat()
      shadowUnder(canvas, circle(u(x), u(y), u(at.second)), 110)
      roundPicture(canvas, at.third, x, y, at.second)
      line.color = accent
      line.strokeWidth = u(3f)
      canvas.drawCircle(u(x), u(y), u(at.second), line)
    }
  }

  private fun restless(canvas: Canvas) {
    // The lines it goes by on.
    for ((x, y, w) in listOf(Triple(4f, 76f, 64f), Triple(12f, 104f, 86f), Triple(0f, 132f, 74f), Triple(18f, 160f, 54f), Triple(30f, 186f, 40f))) {
      line.shader = LinearGradient(u(x), 0f, u(x + w), 0f, withAlpha(accent, 0f), withAlpha(accent, 0.65f), Shader.TileMode.CLAMP)
      line.strokeWidth = u(2f)
      canvas.drawLine(u(x), u(y), u(x + w), u(y), line)
    }
    line.shader = null
    // The covers going by, each nearer and larger and clearer than the last.
    val sizes = listOf(56f, 70f, 86f, 104f)
    val xs = listOf(58f, 98f, 146f, 202f)
    for (i in sizes.indices) {
      if (i >= pictures.size) continue
      squarePicture(canvas, i, xs[i], 112f, sizes[i], 8f + i, turn = -12f + i * 5f, alpha = (90 + i * 55).coerceAtMost(255), shadow = i == sizes.lastIndex)
    }
    // The skip, lit.
    glow(canvas, 224f, 188f, 36f, accent, 0.5f)
    fill.shader = null
    fill.color = accent
    canvas.drawCircle(u(224f), u(188f), u(24f), fill)
    fill.color = Color.rgb(42, 26, 10)
    val skip = Path().apply {
      moveTo(u(212f), u(178f)); lineTo(u(224f), u(188f)); lineTo(u(212f), u(198f)); close()
      moveTo(u(223f), u(178f)); lineTo(u(235f), u(188f)); lineTo(u(223f), u(198f)); close()
    }
    canvas.drawPath(skip, fill)
    canvas.drawRect(u(235.5f), u(178f), u(238.5f), u(198f), fill)
  }

  private fun whole(canvas: Canvas) {
    val cx = 126f
    val cy = 108f
    // The ring round it, as far as the songs went through to their end.
    line.shader = null
    line.color = withAlpha(accent, 0.22f)
    line.strokeWidth = u(7f)
    canvas.drawCircle(u(cx), u(cy), u(100f), line)
    line.color = accent
    canvas.drawArc(bounds(u(cx), u(cy), u(100f)), -90f, 360f * share, false, line)
    // The record, its grooves catching the light at two places.
    shadowUnder(canvas, circle(u(cx), u(cy), u(90f)), 170)
    fill.shader = RadialGradient(u(cx), u(cy), u(90f), Color.rgb(32, 32, 32), Color.rgb(10, 10, 10), Shader.TileMode.CLAMP)
    canvas.drawCircle(u(cx), u(cy), u(90f), fill)
    fill.shader = null
    line.strokeWidth = u(0.6f)
    var r = 40f
    while (r <= 86f) {
      line.color = withAlpha(Color.WHITE, if (r.toInt() % 8 == 0) 0.1f else 0.055f)
      canvas.drawCircle(u(cx), u(cy), u(r), line)
      r += 3f
    }
    fill.shader = SweepGradient(u(cx), u(cy), intArrayOf(0, withAlpha(Color.WHITE, 0.12f), 0, 0, withAlpha(Color.WHITE, 0.08f), 0, 0), floatArrayOf(0f, 0.08f, 0.16f, 0.5f, 0.58f, 0.66f, 1f))
    canvas.drawCircle(u(cx), u(cy), u(90f), fill)
    fill.shader = null
    // Its label, the song heard longest, and the hole through it.
    roundPicture(canvas, 0, cx, cy, 33f)
    fill.color = Color.rgb(10, 10, 10)
    canvas.drawCircle(u(cx), u(cy), u(4f), fill)
    // The arm, come in to the last groove.
    fill.color = Color.rgb(140, 140, 140)
    canvas.drawCircle(u(236f), u(14f), u(11f), fill)
    fill.color = Color.rgb(200, 200, 200)
    canvas.drawCircle(u(236f), u(14f), u(6f), fill)
    line.shader = LinearGradient(u(236f), u(14f), u(176f), u(160f), Color.rgb(220, 220, 220), Color.rgb(130, 130, 130), Shader.TileMode.CLAMP)
    line.strokeWidth = u(5f)
    canvas.drawLine(u(236f), u(14f), u(180f), u(150f), line)
    line.shader = null
    canvas.save()
    canvas.rotate(22f, u(178f), u(156f))
    fill.color = Color.rgb(150, 150, 150)
    canvas.drawRoundRect(RectF(u(170f), u(146f), u(188f), u(170f)), u(3f), u(3f), fill)
    canvas.restore()
  }

  private fun allRounder(canvas: Canvas) {
    val cx = 135f
    val cy = 105f
    // A ring of every colour round the year's covers.
    line.shader = SweepGradient(u(cx), u(cy), intArrayOf(Color.rgb(255, 106, 106), Color.rgb(255, 207, 74), Color.rgb(184, 245, 160), Color.rgb(154, 208, 255), Color.rgb(229, 184, 255), Color.rgb(255, 106, 106)), null)
    line.strokeWidth = u(4f)
    canvas.drawCircle(u(cx), u(cy), u(104f), line)
    line.shader = null
    for (i in 0 until 9) {
      if (i >= pictures.size) break
      val x = cx + ((i % 3) - 1) * 56f
      val y = cy + ((i / 3) - 1) * 56f
      if (i % 2 == 0) {
        shadowUnder(canvas, circle(u(x), u(y), u(25f)), 120)
        roundPicture(canvas, i, x, y, 25f)
      } else {
        squarePicture(canvas, i, x, y, 50f, 9f)
      }
    }
  }

  private fun withAlpha(colour: Int, alpha: Float) = Color.argb((alpha.coerceIn(0f, 1f) * 255).toInt(), Color.red(colour), Color.green(colour), Color.blue(colour))

  private companion object {
    const val FRAME_W = 270f
    const val FRAME_H = 220f
    /** The radius the new artists go round the compass on, which keeps the largest of them inside the frame. */
    const val ORBIT = 96f
    val STARLIGHT = Color.rgb(255, 248, 220)
    val MOON = Color.rgb(243, 226, 166)
    val MOON_LIGHT = Color.rgb(255, 251, 232)
    val MOON_DARK = Color.rgb(212, 190, 120)
    val SUN = Color.rgb(255, 201, 90)
    val SUN_LIGHT = Color.rgb(255, 231, 160)
    val SILHOUETTE = Color.rgb(10, 14, 36)
  }
}
