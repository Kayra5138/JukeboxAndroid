package expo.modules.jukeboxaudio.transitions

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import expo.modules.jukeboxaudio.dj.PEAKS_A_SECOND
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.ceil
import kotlin.math.floor

/**
 * A song's sound with its two ends on it, for the trim card: all of it, or
 * only what lies about one place ([setAround]), where a finger's width is a
 * fraction of a second and not ten. What is left out is faint, and a line
 * goes along it with what is heard ([TrimEar]).
 *
 * Drawn here and not in React for that line, which moves with every frame,
 * and for the bars, which come as the song is decoded.
 */
class TrimWaveView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val density = resources.displayMetrics.density
  private val kept = Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeWidth = 2 * density; strokeCap = Paint.Cap.ROUND }
  private val out = Paint(kept)
  private val edge = Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeWidth = 3 * density; strokeCap = Paint.Cap.ROUND }
  private val now = Paint(Paint.ANTI_ALIAS_FLAG).apply { strokeWidth = 1.5f * density }

  private var from = 0.0
  private var to = 0.0
  private var whole = 0.0
  /** The place in the middle and how much is seen, both in milliseconds; less than nought for the whole song. */
  private var around = -1.0
  private var span = 0.0

  private var drawnAt = Double.NaN
  private var drawnPeaks = -1

  init {
    setWillNotDraw(false)
  }

  fun setFrom(ms: Double) { from = ms; invalidate() }
  fun setTo(ms: Double) { to = ms; invalidate() }
  fun setWhole(ms: Double) { whole = ms; invalidate() }
  fun setAround(ms: Double) { around = ms; invalidate() }
  fun setSpan(ms: Double) { span = ms; invalidate() }

  fun setColour(colour: Int) {
    kept.color = colour
    out.color = Color.argb(Color.alpha(colour) / 4, Color.red(colour), Color.green(colour), Color.blue(colour))
    invalidate()
  }

  fun setLine(colour: Int) {
    edge.color = colour
    now.color = Color.argb(Color.alpha(colour) * 7 / 10, Color.red(colour), Color.green(colour), Color.blue(colour))
    invalidate()
  }

  private val frame = object : Runnable {
    override fun run() {
      if (!isAttachedToWindow) return
      val ear = TrimEar.open
      if (ear != null && (ear.reader.at != drawnAt || ear.deck.peaksReady != drawnPeaks)) invalidate()
      postOnAnimation(this)
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    postOnAnimation(frame)
  }

  override fun onDetachedFromWindow() {
    removeCallbacks(frame)
    super.onDetachedFromWindow()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val near = around >= 0
    val seen = if (near) span else whole
    if (width <= 0 || height <= 0 || seen <= 0) return
    // Room at the sides for half an end's line, so that one at the very start is seen whole.
    val side = if (near) 0f else edge.strokeWidth / 2
    val wide = width - 2 * side
    val first = if (near) around - span / 2 else 0.0
    fun x(ms: Double) = (side + (ms - first) / seen * wide).toFloat()
    val middle = height / 2f
    val reach = middle - 6 * density

    val ear = TrimEar.open
    if (ear != null) {
      val peaks = ear.deck.peaks
      val ready = minOf(ear.deck.peaksReady, peaks.size)
      drawnPeaks = ear.deck.peaksReady
      // By the song and not by the screen: a bar is the same sound wherever the view has moved to, and does not flicker as it moves.
      val each = seen / wide * 3.5 * density
      val peakMs = 1000.0 / PEAKS_A_SECOND
      for (bar in maxOf(0, floor(first / each).toInt())..ceil((first + seen) / each).toInt()) {
        val begin = bar * each
        val start = (begin / peakMs).toInt()
        if (start >= ready) break
        val end = maxOf(start + 1, ((begin + each) / peakMs).toInt())
        var loudest = 0
        for (at in start until minOf(end, ready)) loudest = maxOf(loudest, peaks[at].toInt() and 0xFF)
        val tall = maxOf(loudest / 255f, 0.03f) * reach
        val centre = begin + each / 2
        if (centre > first + seen) break
        canvas.drawLine(x(centre), middle - tall, x(centre), middle + tall, if (centre in from..to) kept else out)
      }
      val at = ear.reader.at
      drawnAt = at
      if (at >= first && at <= first + seen) canvas.drawLine(x(at), 0f, x(at), height.toFloat(), now)
    }
    val cap = edge.strokeWidth / 2
    for (end in doubleArrayOf(from, to)) {
      if (end < first || end > first + seen) continue
      canvas.drawLine(x(end), cap, x(end), height - cap, edge)
    }
  }

  // Laid out by React Native, as every view of the app's own is: see `FrostTargetView`.
  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    setMeasuredDimension(MeasureSpec.getSize(widthMeasureSpec), MeasureSpec.getSize(heightMeasureSpec))
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) = Unit
}
