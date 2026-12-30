package expo.modules.jukeboxaudio.dj

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.ViewConfiguration
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

/**
 * A deck's whole song as its loudness, from end to end: what has been played
 * in the wave's colour, what is still to come faint, what is not yet decoded
 * not at all, and a line where it is; its loop, where it has one, marked over
 * it. A tap goes to that place and a finger drawn along it at once moves
 * through the song (8 Dec, Kayra's drawing: timelines 1 and 2); a finger
 * held still for a moment and then drawn along it draws a loop, its ends on
 * the nearest beats, played from its start when the finger is lifted. Read
 * from the peaks the deck keeps as it decodes ([Deck.peaks]).
 */
class WaveView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val density = resources.displayMetrics.density
  private val wave = Paint().apply { strokeWidth = 1f }
  private val faint = Paint().apply { strokeWidth = 1f }
  private val now = Paint().apply { strokeWidth = 2f * density }
  private val ground = Paint().apply { color = Color.argb(20, 255, 255, 255) }
  private val looped = Paint()
  private val loopEdge = Paint().apply { strokeWidth = 2f * density }

  private var side = 0
  private val deck: Deck? get() = Mixer.decks.get(side)

  // The song's columns, worked out again only when more of it is decoded or the width changes.
  private var whole = FloatArray(0)
  private var wholeFor = -1
  private var wholeOf: Deck? = null
  private var lines = FloatArray(0)
  private var drawnAt = Double.NaN
  private var drawnLoop = Double.NaN

  // A finger on it: where it came down, whether it has gone to moving through the song or to drawing a loop, and the loop drawn so far.
  private var downX = 0f
  private var moving = false
  private var drawing = false
  private var drawnTo = 0f
  private val slop = ViewConfiguration.get(context).scaledTouchSlop
  private val startDrawing = Runnable {
    drawing = true
    drawnTo = downX
    performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
    invalidate()
  }

  init {
    setWillNotDraw(false)
    setColour("#e0a040")
    setAccent("#ffffff")
  }

  fun setSide(value: Int) {
    side = value.coerceIn(0, 1)
    wholeFor = -1
    invalidate()
  }

  fun setColour(colour: String?) {
    val parsed = parse(colour, Color.rgb(224, 160, 64))
    wave.color = parsed
    faint.color = Color.argb(70, Color.red(parsed), Color.green(parsed), Color.blue(parsed))
    invalidate()
  }

  fun setAccent(colour: String?) {
    val parsed = parse(colour, Color.WHITE)
    now.color = parsed
    looped.color = Color.argb(60, Color.red(parsed), Color.green(parsed), Color.blue(parsed))
    loopEdge.color = Color.argb(200, Color.red(parsed), Color.green(parsed), Color.blue(parsed))
    invalidate()
  }

  /** What it is drawn on: the theme's, so that it sits on the page as a card of it does. */
  fun setGround(colour: String?) {
    ground.color = parse(colour, Color.argb(20, 255, 255, 255))
    invalidate()
  }

  private fun parse(colour: String?, otherwise: Int) =
    try { if (colour == null) otherwise else Color.parseColor(colour) } catch (_: IllegalArgumentException) { otherwise }

  private val frame = object : Runnable {
    override fun run() {
      if (!isAttachedToWindow) return
      val deck = deck
      if ((deck?.at ?: -1.0) != drawnAt || (deck != null && (deck.peaksReady != wholeFor || deck !== wholeOf || loopOf(deck) != drawnLoop))) invalidate()
      postOnAnimation(this)
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    postOnAnimation(frame)
  }

  private fun loopOf(deck: Deck) = if (deck.looping) deck.loopStart * 7 + deck.loopEnd else -1.0

  override fun onDetachedFromWindow() {
    removeCallbacks(frame)
    removeCallbacks(startDrawing)
    super.onDetachedFromWindow()
  }

  /** Where [x] is in the song, in frames. */
  private fun framesAt(deck: Deck, x: Float) = (x / width).coerceIn(0f, 1f) * deck.durationMs / 1000.0 * deck.songRate

  @SuppressLint("ClickableViewAccessibility")
  override fun onTouchEvent(event: MotionEvent): Boolean {
    val deck = deck ?: return false
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        parent?.requestDisallowInterceptTouchEvent(true)
        downX = event.x
        moving = false
        drawing = false
        postDelayed(startDrawing, ViewConfiguration.getLongPressTimeout().toLong())
      }
      MotionEvent.ACTION_MOVE -> {
        if (drawing) {
          drawnTo = event.x
          invalidate()
        } else {
          if (!moving && kotlin.math.abs(event.x - downX) > slop) {
            moving = true
            removeCallbacks(startDrawing)
          }
          if (moving) deck.seek(framesAt(deck, event.x))
        }
      }
      MotionEvent.ACTION_UP -> {
        removeCallbacks(startDrawing)
        if (drawing) deck.loopBetween(framesAt(deck, downX), framesAt(deck, drawnTo), jump = true)
        else if (!moving) deck.seek(framesAt(deck, event.x))
        drawing = false
        invalidate()
      }
      MotionEvent.ACTION_CANCEL -> {
        removeCallbacks(startDrawing)
        drawing = false
        invalidate()
      }
    }
    return true
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val w = width
    val h = height.toFloat()
    if (w <= 0 || h <= 0) return
    canvas.drawRect(0f, 0f, w.toFloat(), h, ground)
    val deck = deck
    drawnAt = deck?.at ?: -1.0
    if (deck == null) return
    val peaks = deck.peaks
    val ready = deck.peaksReady
    if (lines.size != w * 4) lines = FloatArray(w * 4)

    val all = maxOf(1, (deck.durationMs / (1000 / PEAKS_A_SECOND)).toInt())
    if (wholeFor != ready || wholeOf !== deck || whole.size != w) {
      wholeFor = ready
      wholeOf = deck
      whole = FloatArray(w)
      for (x in 0 until w) {
        val from = (x.toLong() * all / w).toInt()
        val to = maxOf(from + 1, ((x + 1).toLong() * all / w).toInt())
        var loudest = 0
        for (at in from until minOf(ready, to)) loudest = maxOf(loudest, peaks[at].toInt() and 0xFF)
        whole[x] = loudest / 255f
      }
    }
    // Round the middle, as the big timeline is drawn.
    val middle = h / 2
    var count = 0
    for (x in 0 until w) {
      val reach = maxOf(whole[x], 0.03f) * (middle - density)
      lines[count++] = x + 0.5f
      lines[count++] = middle - reach
      lines[count++] = x + 0.5f
      lines[count++] = middle + reach
    }
    val done = minOf((ready.toFloat() / all * w).toInt(), w)
    val played = ((deck.at / deck.songRate * PEAKS_A_SECOND) / all * w).toFloat()
    val playedColumns = played.toInt().coerceIn(0, done)
    canvas.drawLines(lines, 0, playedColumns * 4, wave)
    if (done > playedColumns) canvas.drawLines(lines, playedColumns * 4, (done - playedColumns) * 4, faint)
    canvas.drawLine(played, 0f, played, h, now)

    // The loop, or the one being drawn.
    drawnLoop = loopOf(deck)
    val songFrames = deck.durationMs / 1000.0 * deck.songRate
    if (drawing) {
      canvas.drawRect(minOf(downX, drawnTo), 0f, maxOf(downX, drawnTo), h, looped)
    } else if (deck.looping && songFrames > 0) {
      val from = (deck.loopStart / songFrames * w).toFloat()
      val to = maxOf(from + 2 * density, (deck.loopEnd / songFrames * w).toFloat())
      canvas.drawRect(from, 0f, to, h, looped)
      canvas.drawLine(from, 0f, from, h, loopEdge)
      canvas.drawLine(to, 0f, to, h, loopEdge)
    }
  }

  /*
    Laid out by React Native, as every view of the app's own is: `ExpoView`
    is a `LinearLayout` underneath. See `FrostTargetView`.
  */
  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    setMeasuredDimension(MeasureSpec.getSize(widthMeasureSpec), MeasureSpec.getSize(heightMeasureSpec))
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) = Unit

  override fun clipToPaddingBox(canvas: Canvas) = Unit
}
