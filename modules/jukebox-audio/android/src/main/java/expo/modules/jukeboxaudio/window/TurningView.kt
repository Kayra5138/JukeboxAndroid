package expo.modules.jukeboxaudio.window

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.os.SystemClock
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.abs

/**
 * What is in it turned round and round with the song: the small record on
 * the bar of what is playing, in the steps of [Steps].
 */
@SuppressLint("ViewConstructor")
class TurningView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  /** Where the song is, in seconds, as last said. */
  var seconds = 0.0
  /** How fast the song goes, 1 as it was recorded; nought where the record stands still. */
  var rate = 0.0
  /** How much of the song is once round, in seconds. */
  var round = 5.0

  // The song's place when it was last set going, and when; [going] is the rate it was set going at, nought while it stands.
  private var from = 0.0
  private var since = 0L
  private var going = 0.0

  private val steps = Steps(this) { rotation = angleAt(songNow(), round) }

  init {
    // As React Native's own views: what reaches past its edges is drawn there.
    clipChildren = false
    clipToPadding = false
  }

  private fun songNow() = from + (SystemClock.uptimeMillis() - since) / 1000.0 * going

  /** What was said of the song taken up: left turning as it is where it is still with the song, and set again where it is not. */
  fun follow() {
    if (rate > 0.0 && rate == going && inStep(songNow(), seconds)) return
    from = seconds
    since = SystemClock.uptimeMillis()
    going = rate
    rotation = angleAt(seconds, round)
    if (going > 0.0) steps.start() else steps.stop()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    steps.attached()
  }

  override fun onDetachedFromWindow() {
    steps.pause()
    super.onDetachedFromWindow()
  }

  // Where its children go is React Native's to say: see `FarView`.
  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    setMeasuredDimension(MeasureSpec.getSize(widthMeasureSpec), MeasureSpec.getSize(heightMeasureSpec))
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) = Unit

  override fun clipToPaddingBox(canvas: Canvas) = Unit

  companion object {
    /** How far the song may be from where the turning has it before the record is set again, in seconds of it. */
    private const val IN_STEP_S = 0.75

    fun inStep(expected: Double, seconds: Double) = abs(expected - seconds) < IN_STEP_S

    /** The record's angle at [seconds] of the song, in degrees, once round in [round] of them. */
    fun angleAt(seconds: Double, round: Double): Float = ((seconds / round).mod(1.0) * 360.0).toFloat()
  }
}
