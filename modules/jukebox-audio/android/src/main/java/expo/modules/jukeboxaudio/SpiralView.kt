package expo.modules.jukeboxaudio

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import com.facebook.react.uimanager.PointerEvents
import com.facebook.react.uimanager.ReactPointerEventsView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

/**
 * The golden spiral over the recap's golden rectangle (2 Dec, Kayra), as one
 * line: drawn in quarters, one to a square, a quarter was cut where the
 * squares met and its glow laid twice at every corner. The rectangle is the
 * view less [inset] on every side, which is room for the glow; its squares
 * are cut from its top, its right, its foot and its left, and round again,
 * as the recap's are (`goldenTiles`), each quarter turning about the corner
 * the next square is cut beside, for [turns] quarters or until they are too
 * small to see. A glow out of focus, the gold, and a light line along its
 * middle; drawn on a canvas, so the card written out has it too.
 */
@SuppressLint("ViewConstructor")
class SpiralView(context: Context, appContext: AppContext) : ExpoView(context, appContext), ReactPointerEventsView {
  override val pointerEvents: PointerEvents = PointerEvents.NONE

  private val density = resources.displayMetrics.density
  private var turns = 12
  private var inset = 0f
  private var line = 2f
  private var gold = Color.rgb(242, 182, 50)
  private var glow = Color.argb(140, 255, 196, 64)
  private var light = Color.rgb(255, 244, 194)
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeCap = Paint.Cap.ROUND
    strokeJoin = Paint.Join.ROUND
  }

  init {
    setWillNotDraw(false)
  }

  fun setTurns(count: Int) {
    turns = count
    invalidate()
  }

  fun setInset(points: Float) {
    inset = points * density
    invalidate()
  }

  fun setLine(points: Float) {
    line = points * density
    invalidate()
  }

  fun setGold(colour: String?) {
    gold = parsed(colour, gold)
    invalidate()
  }

  fun setGlow(colour: String?) {
    glow = parsed(colour, glow)
    invalidate()
  }

  fun setLight(colour: String?) {
    light = parsed(colour, light)
    invalidate()
  }

  private fun parsed(colour: String?, otherwise: Int): Int =
    try {
      if (colour == null) otherwise else Color.parseColor(colour)
    } catch (_: IllegalArgumentException) {
      otherwise
    }

  /** The spiral through the rectangle [left], [top], [w] by [h], as one path. */
  private fun spiral(left: Float, top: Float, w0: Float, h0: Float): Path {
    val path = Path()
    var x = left
    var y = top
    var w = w0
    var h = h0
    val oval = RectF()
    for (at in 0 until turns) {
      // Where the square is, its side, the corner the quarter turns about, and where the quarter starts.
      val side: Float
      val cx: Float
      val cy: Float
      val start: Float
      when (at % 4) {
        0 -> { side = w; cx = x; cy = y + side; start = 270f; y += side; h -= side }
        1 -> { side = h; cx = x + w - side; cy = y; start = 0f; w -= side }
        2 -> { side = w; cx = x + side; cy = y + h - side; start = 90f; h -= side }
        else -> { side = h; cx = x + side; cy = y + side; start = 180f; x += side; w -= side }
      }
      if (side < 0.5f) break
      oval.set(cx - side, cy - side, cx + side, cy + side)
      path.arcTo(oval, start, 90f, at == 0)
    }
    return path
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val frameWidth = width - inset * 2
    val frameHeight = height - inset * 2
    if (frameWidth <= 0f || frameHeight <= 0f) return
    val path = spiral(inset, inset, frameWidth, frameHeight)
    // The glow: wide, out of focus.
    paint.maskFilter = BlurMaskFilter(line * 2.2f, BlurMaskFilter.Blur.NORMAL)
    paint.color = glow
    paint.strokeWidth = line * 3.2f
    canvas.drawPath(path, paint)
    paint.maskFilter = null
    // The gold, and the light along its middle.
    paint.color = gold
    paint.strokeWidth = line
    canvas.drawPath(path, paint)
    paint.color = light
    paint.strokeWidth = line * 0.34f
    canvas.drawPath(path, paint)
  }
}
