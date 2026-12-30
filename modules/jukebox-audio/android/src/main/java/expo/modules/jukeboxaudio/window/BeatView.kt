package expo.modules.jukeboxaudio.window

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.os.SystemClock
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.min

/**
 * Three bars of a level meter, the mark of the song playing: each rising and
 * falling out of step with the others while [moving], and still at the
 * heights they begin at while not, which they come back to over [REST_MS].
 * One view that draws its bars, in the steps of [Steps].
 */
@SuppressLint("ViewConstructor")
class BeatView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val steps = Steps(this) { invalidate() }
  private val rest = Runnable {
    steps.stop()
    invalidate()
  }
  private var moving = false
  private var since = 0L
  /** Each bar's height as it was told to stand still, and when: where it comes back from. */
  private val left = FloatArray(BEATS.size)
  private var leftAt = 0L

  init {
    setWillNotDraw(false)
  }

  fun setColour(colour: Int) {
    if (paint.color == colour) return
    paint.color = colour
    invalidate()
  }

  fun setMoving(on: Boolean) {
    if (on == moving) return
    val now = SystemClock.uptimeMillis()
    if (on) since = now
    else {
      for (k in left.indices) left[k] = heightAt(k, (now - since) / BEAT_MS.toFloat())
      leftAt = now
    }
    moving = on
    removeCallbacks(rest)
    steps.start()
    // Come to rest by then whether or not it was seen to, and nothing kept going for a song that stands.
    if (!on) postDelayed(rest, REST_MS)
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val now = SystemClock.uptimeMillis()
    val wide = width * BAR
    val gap = (width - wide * BEATS.size) / (BEATS.size - 1)
    val corner = resources.displayMetrics.density
    for (k in BEATS.indices) {
      val high = height * if (moving) heightAt(k, (now - since) / BEAT_MS.toFloat())
      else left[k] + (BEATS[k][0] - left[k]) * min(1f, (now - leftAt) / REST_MS.toFloat())
      val x = k * (wide + gap)
      canvas.drawRoundRect(x, height - high, x + wide, height.toFloat(), corner, corner, paint)
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    steps.attached()
  }

  override fun onDetachedFromWindow() {
    steps.pause()
    super.onDetachedFromWindow()
  }

  companion object {
    /** How long the bars take to go round once, and to come to rest. */
    const val BEAT_MS = 1100L
    const val REST_MS = 160L
    /** Each bar's width, as a share of the whole. */
    private const val BAR = 0.2f

    /** Each bar's height through one round, as a share of the whole: starting and ending where it stands still. */
    val BEATS = arrayOf(
      floatArrayOf(0.55f, 0.9f, 0.35f, 0.75f, 0.55f),
      floatArrayOf(1f, 0.45f, 0.85f, 0.3f, 1f),
      floatArrayOf(0.75f, 0.35f, 1f, 0.55f, 0.75f),
    )

    /** The height of bar [k] after [rounds] rounds. */
    fun heightAt(k: Int, rounds: Float): Float {
      val heights = BEATS[k]
      val at = rounds.mod(1f) * (heights.size - 1)
      val before = min(at.toInt(), heights.size - 2)
      return heights[before] + (heights[before + 1] - heights[before]) * (at - before)
    }
  }
}
