package expo.modules.jukeboxaudio

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Shader
import com.facebook.react.uimanager.PointerEvents
import com.facebook.react.uimanager.ReactPointerEventsView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import org.json.JSONObject
import kotlin.math.hypot
import kotlin.math.sin

/**
 * Beams of light and ribbons of silk over Cover glass's sky (29 Nov, Kayra),
 * as `patternOf` in `theme/coverGlass.ts` lays them out: given as the JSON of
 * a `SkyPattern`, every place and size a share of the view. Drawn here and not
 * as gradients in a style, which can only be straight or round, and drawn
 * again only when the pattern or the size changes: the sky's drifting moves
 * the view, not what is in it. Touches go through it.
 */
@SuppressLint("ViewConstructor")
class SkyPatternView(context: Context, appContext: AppContext) : ExpoView(context, appContext), ReactPointerEventsView {
  override val pointerEvents: PointerEvents = PointerEvents.NONE

  private class Beam(val at: Float, val width: Float, val lean: Float, val colour: Int)

  private class Ribbon(
    val at: Float,
    val rise: Float,
    val swell: Float,
    val waves: Float,
    val phase: Float,
    val depth: Float,
    val from: Int,
    val to: Int,
    val edge: Int,
  )

  private var beams: List<Beam> = emptyList()
  private var ribbons: List<Ribbon> = emptyList()
  private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
  private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeCap = Paint.Cap.ROUND
    strokeJoin = Paint.Join.ROUND
  }
  private val path = Path()

  init {
    setWillNotDraw(false)
  }

  fun setPattern(json: String?) {
    val read = runCatching { JSONObject(json ?: "{}") }.getOrNull()
    beams = read?.optJSONArray("beams")?.let { list ->
      (0 until list.length()).mapNotNull { at ->
        val beam = list.optJSONObject(at) ?: return@mapNotNull null
        Beam(beam.optDouble("at").toFloat(), beam.optDouble("width").toFloat(), beam.optDouble("lean").toFloat(), colourOf(beam.optString("colour")))
      }
    } ?: emptyList()
    ribbons = read?.optJSONArray("ribbons")?.let { list ->
      (0 until list.length()).mapNotNull { at ->
        val ribbon = list.optJSONObject(at) ?: return@mapNotNull null
        Ribbon(
          ribbon.optDouble("at").toFloat(),
          ribbon.optDouble("rise").toFloat(),
          ribbon.optDouble("swell").toFloat(),
          ribbon.optDouble("waves").toFloat(),
          ribbon.optDouble("phase").toFloat(),
          ribbon.optDouble("depth").toFloat(),
          colourOf(ribbon.optString("from")),
          colourOf(ribbon.optString("to")),
          colourOf(ribbon.optString("edge")),
        )
      }
    } ?: emptyList()
    invalidate()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val w = width.toFloat()
    val h = height.toFloat()
    if (w <= 0f || h <= 0f) return
    for (beam in beams) drawBeam(canvas, beam, w, h)
    for (ribbon in ribbons) drawRibbon(canvas, ribbon, w, h)
  }

  /** A band leaning across the whole view, fading out at either side so that it has no edge. */
  private fun drawBeam(canvas: Canvas, beam: Beam, w: Float, h: Float) {
    val left = beam.at * w
    val right = left + beam.width * w
    val middle = (left + right) / 2f
    // Long enough to reach past every corner however it leans.
    val reach = hypot(w, h)
    val clear = beam.colour and 0x00ffffff
    fill.shader = LinearGradient(left, 0f, right, 0f, intArrayOf(clear, beam.colour, beam.colour, clear), floatArrayOf(0f, 0.35f, 0.65f, 1f), Shader.TileMode.CLAMP)
    fill.alpha = 255
    canvas.save()
    canvas.rotate(beam.lean, middle, h / 2f)
    canvas.drawRect(left, h / 2f - reach, right, h / 2f + reach, fill)
    canvas.restore()
    fill.shader = null
  }

  /** Where a ribbon's top is, a share [t] of the way across. */
  private fun topOf(ribbon: Ribbon, t: Float, h: Float): Float =
    (ribbon.at - ribbon.rise * t + ribbon.swell * sin(t * ribbon.waves + ribbon.phase)) * h

  /** How deep it is there: thinner in places, never nothing. */
  private fun depthOf(ribbon: Ribbon, t: Float, h: Float): Float =
    ribbon.depth * (0.6f + 0.4f * sin(t * 3f + ribbon.phase)) * h

  /*
    A ribbon is laid as thin strips, one under the other, each fainter than
    the one over it: silk lit along its top and fading toward its foot, which
    one gradient could only do straight down and not along the curve.
  */
  private fun drawRibbon(canvas: Canvas, ribbon: Ribbon, w: Float, h: Float) {
    fill.shader = LinearGradient(0f, 0f, w, 0f, ribbon.from, ribbon.to, Shader.TileMode.CLAMP)
    for (strip in 0 until STRIPS) {
      val upper = strip.toFloat() / STRIPS
      val lower = (strip + 1f) / STRIPS
      path.rewind()
      for (step in 0..STEPS) {
        val t = step.toFloat() / STEPS
        val y = topOf(ribbon, t, h) + depthOf(ribbon, t, h) * upper
        if (step == 0) path.moveTo(t * w, y) else path.lineTo(t * w, y)
      }
      for (step in STEPS downTo 0) {
        val t = step.toFloat() / STEPS
        // A hair further down than the next strip's top, so that no seam of the sky shows between them.
        path.lineTo(t * w, topOf(ribbon, t, h) + depthOf(ribbon, t, h) * lower + 0.5f)
      }
      path.close()
      fill.alpha = (255 * (1f - (strip + 0.5f) / STRIPS)).toInt()
      canvas.drawPath(path, fill)
    }
    fill.shader = null
    fill.alpha = 255

    // The hairline of light along its top, with a little glow round it.
    path.rewind()
    for (step in 0..STEPS) {
      val t = step.toFloat() / STEPS
      val y = topOf(ribbon, t, h)
      if (step == 0) path.moveTo(t * w, y) else path.lineTo(t * w, y)
    }
    val density = resources.displayMetrics.density
    line.color = ribbon.edge
    line.alpha = (android.graphics.Color.alpha(ribbon.edge) * GLOW).toInt()
    line.strokeWidth = 3f * density
    canvas.drawPath(path, line)
    line.color = ribbon.edge
    line.strokeWidth = density
    canvas.drawPath(path, line)
  }

  companion object {
    /** How many strips a ribbon is laid in, and how many points along it. */
    private const val STRIPS = 16
    private const val STEPS = 64
    /** How strong the glow round a hairline is, as a share of the hairline's own strength. */
    private const val GLOW = 0.3f

    /** A colour as the app writes it, `#rrggbb` or `#rrggbbaa`, as Android's ARGB; clear if it cannot be read. */
    fun colourOf(css: String): Int {
      val hex = css.removePrefix("#")
      val value = hex.toLongOrNull(16) ?: return 0
      return when (hex.length) {
        6 -> (0xff000000 or value).toInt()
        8 -> (((value and 0xff) shl 24) or (value ushr 8)).toInt()
        else -> 0
      }
    }
  }
}
