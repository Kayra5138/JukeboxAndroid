package expo.modules.jukeboxaudio

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.Shader
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

/**
 * What it holds, fading from [from] of itself at [start] of its height to
 * [to] at [till] of it, [from] before and [to] after; or of its width, left
 * to right, [across]:
 * a record's reflection in the cover flow, which goes into whatever the
 * record stands on rather than into a colour laid over it. Laid over in the
 * page's colour, the fade was a box of that colour under each record where
 * the page is a picture (26 Nov, Kayra).
 *
 * Drawn into a layer of its own with room for what is clear, which the fade
 * is then put into. Not a hardware layer of the view's: one of those was made
 * without that room here, and what had faded to nothing was black.
 */
@SuppressLint("ViewConstructor")
class FadeView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private var from = 1f
  private var to = 0f
  private var till = 1f
  private var start = 0f
  private var across = false
  private val mask = Paint().apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN) }

  fun setFrom(share: Float) {
    if (share == from) return
    from = share
    shade()
  }

  fun setTo(share: Float) {
    if (share == to) return
    to = share
    shade()
  }

  fun setStart(share: Float) {
    if (share == start) return
    start = share
    shade()
  }

  fun setAcross(on: Boolean) {
    if (on == across) return
    across = on
    shade()
  }

  fun setTill(share: Float) {
    if (share == till) return
    till = share
    shade()
  }

  /*
    Where its children go is React Native's to say. `ExpoView` is a
    `LinearLayout` underneath, which left to itself stacks them one under
    another by their own measure: see `FrostTargetView`. On a turn of the
    phone Android lays the window out again itself, and the songs on the bar
    of what is playing were set down to a height of their own and cut off at
    the foot, the cover and the line under the name (28 Nov, Kayra).
  */
  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    setMeasuredDimension(MeasureSpec.getSize(widthMeasureSpec), MeasureSpec.getSize(heightMeasureSpec))
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) = Unit

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    shade()
  }

  private fun alpha(share: Float): Int = (share.coerceIn(0f, 1f) * 255).toInt() shl 24

  private fun shade() {
    val length = (if (across) width else height).toFloat()
    mask.shader =
      if (length > 0) {
        val begin = length * start.coerceIn(0f, 1f)
        val finish = (length * till.coerceIn(0.01f, 1f)).let { if (it > begin) it else begin + 1f }
        val colours = STOPS.map { at -> alpha(to + (from - to) * eased(at)) }.toIntArray()
        if (across) LinearGradient(begin, 0f, finish, 0f, colours, STOPS, Shader.TileMode.CLAMP)
        else LinearGradient(0f, begin, 0f, finish, colours, STOPS, Shader.TileMode.CLAMP)
      } else {
        null
      }
    invalidate()
  }

  private companion object {
    /** Where along the fade its strength is worked out: enough for the curve between them to look like one. */
    val STOPS = FloatArray(9) { it / 8f }

    /*
      How much is left at [at] of the way down: eased out at both ends, so
      that it leaves the sleeve gently and goes to nothing with no line where
      it ends, which a straight run from one to the other had at its foot.
    */
    fun eased(at: Float): Float {
      val left = 1f - at
      return left * left * (3f - 2f * left)
    }
  }

  override fun dispatchDraw(canvas: Canvas) {
    if (mask.shader == null) {
      super.dispatchDraw(canvas)
      return
    }
    val w = width.toFloat()
    val h = height.toFloat()
    val saved = canvas.saveLayer(0f, 0f, w, h, null)
    super.dispatchDraw(canvas)
    canvas.drawRect(0f, 0f, w, h, mask)
    canvas.restoreToCount(saved)
  }
}
