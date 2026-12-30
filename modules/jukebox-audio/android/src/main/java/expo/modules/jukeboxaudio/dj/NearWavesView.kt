package expo.modules.jukeboxaudio.dj

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

/** How many seconds across it shows at first, and how far a pinch may take it. */
private const val SECONDS = 12f
private const val FEWEST_SECONDS = 4f
private const val MOST_SECONDS = 40f

/**
 * Both decks' songs near where they play, one over the other: deck A's
 * loudness rising above the line across the middle, deck B's hanging under
 * it, each moving under the one line down the middle where both are heard,
 * each with its beats marked once they are known. Drawn at the speed each is
 * played at, so that two songs played at one tempo have their beats the same
 * distance apart, and in step their marks meet across the line (8 Dec,
 * Kayra's drawing: the big timeline). Each deck's loop, where it has one,
 * is marked under its wave.
 *
 * A finger on a half holds that deck's song and moves it, as a finger on
 * its record does; two fingers spread or close the seconds it shows.
 */
class NearWavesView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val density = resources.displayMetrics.density
  private val waves = arrayOf(Paint(), Paint())
  private val beat = Paint().apply { strokeWidth = 1f * density }
  private val bar = Paint().apply { strokeWidth = 2f * density }
  private val now = Paint().apply { strokeWidth = 2f * density }
  private val middle = Paint().apply { strokeWidth = 1f }
  private val ground = Paint().apply { color = Color.argb(20, 255, 255, 255) }
  private val looped = Paint()
  private var lines = FloatArray(0)
  private var seconds = SECONDS
  private val drawnAt = DoubleArray(2) { Double.NaN }

  // The deck a finger holds, where it came down, and whether a pinch has taken over.
  private var holding = -1
  private var downX = 0f
  private var pinched = false

  private val scale = ScaleGestureDetector(context, object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
    override fun onScaleBegin(detector: ScaleGestureDetector): Boolean {
      letGo()
      pinched = true
      return true
    }

    override fun onScale(detector: ScaleGestureDetector): Boolean {
      seconds = (seconds / detector.scaleFactor).coerceIn(FEWEST_SECONDS, MOST_SECONDS)
      invalidate()
      return true
    }
  })

  init {
    setWillNotDraw(false)
    setColours(listOf("#e0a040", "#a0a0a0"))
    setAccent("#ffffff")
  }

  fun setColours(colours: List<String>) {
    for (side in 0..1) {
      val colour = parse(colours.getOrNull(side), Color.LTGRAY)
      waves[side].color = colour
    }
    invalidate()
  }

  fun setAccent(colour: String?) {
    val parsed = parse(colour, Color.WHITE)
    now.color = parsed
    bar.color = Color.argb(170, Color.red(parsed), Color.green(parsed), Color.blue(parsed))
    beat.color = Color.argb(80, Color.red(parsed), Color.green(parsed), Color.blue(parsed))
    middle.color = Color.argb(60, Color.red(parsed), Color.green(parsed), Color.blue(parsed))
    looped.color = Color.argb(45, Color.red(parsed), Color.green(parsed), Color.blue(parsed))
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
      for (side in 0..1) if ((Mixer.decks.get(side)?.at ?: -1.0) != drawnAt[side]) {
        invalidate()
        break
      }
      postOnAnimation(this)
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    postOnAnimation(frame)
  }

  override fun onDetachedFromWindow() {
    removeCallbacks(frame)
    letGo()
    super.onDetachedFromWindow()
  }

  private fun letGo() {
    if (holding >= 0) Mixer.decks.get(holding)?.letGo()
    holding = -1
  }

  private val pixelsASecond get() = width / seconds

  @SuppressLint("ClickableViewAccessibility")
  override fun onTouchEvent(event: MotionEvent): Boolean {
    scale.onTouchEvent(event)
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        parent?.requestDisallowInterceptTouchEvent(true)
        pinched = false
        val side = if (event.y < height / 2f) 0 else 1
        val deck = Mixer.decks.get(side) ?: return true
        holding = side
        downX = event.x
        deck.hold()
      }
      MotionEvent.ACTION_MOVE -> {
        if (pinched || event.pointerCount > 1) return true
        val deck = Mixer.decks.get(holding) ?: return true
        // The song dragged left is the song moved on: what was to come is brought under the line.
        deck.turned = -(event.x - downX) / pixelsASecond * deck.tempo * deck.songRate
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> letGo()
    }
    return true
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val w = width
    val h = height.toFloat()
    if (w <= 0 || h <= 0) return
    canvas.drawRect(0f, 0f, w.toFloat(), h, ground)
    if (lines.size != w * 4) lines = FloatArray(w * 4)
    val half = h / 2
    for (side in 0..1) {
      val deck = Mixer.decks.get(side)
      drawnAt[side] = deck?.at ?: -1.0
      if (deck == null) continue
      val up = side == 0
      val atMs = deck.at * 1000 / deck.songRate
      // Milliseconds of the song a pixel is, at the speed it is played.
      val msAPixel = 1000.0 / pixelsASecond * deck.tempo
      // Its loop, where it has one, under its wave in its half.
      if (deck.looping) {
        val from = (w / 2.0 + (deck.loopStart * 1000 / deck.songRate - atMs) / msAPixel).toFloat()
        val to = (w / 2.0 + (deck.loopEnd * 1000 / deck.songRate - atMs) / msAPixel).toFloat()
        if (to > 0 && from < w) canvas.drawRect(maxOf(0f, from), if (up) 0f else half, minOf(w.toFloat(), to), if (up) half else h, looped)
      }
      val peaks = deck.peaks
      val ready = deck.peaksReady
      val tenths = 1000.0 / PEAKS_A_SECOND
      var count = 0
      for (x in 0 until w) {
        val fromMs = atMs + (x - w / 2.0) * msAPixel
        val from = (fromMs / tenths).toInt()
        val to = maxOf(from + 1, ((fromMs + msAPixel) / tenths).toInt())
        var loudest = 0
        for (at in maxOf(0, from) until minOf(ready, to)) loudest = maxOf(loudest, peaks[at].toInt() and 0xFF)
        if (loudest == 0) continue
        val reach = loudest / 255f * (half - density)
        lines[count++] = x + 0.5f
        lines[count++] = half
        lines[count++] = x + 0.5f
        lines[count++] = if (up) half - reach else half + reach
      }
      canvas.drawLines(lines, 0, count, waves[side])

      // Its beats, every fourth longer: the first of a bar, counted from the song's first beat.
      if (deck.bpm > 0) {
        val beatMs = 60_000.0 / deck.bpm
        val leftMs = atMs - w / 2.0 * msAPixel
        var index = kotlin.math.ceil((leftMs - deck.firstBeatMs) / beatMs).toLong()
        while (true) {
          val beatAt = deck.firstBeatMs + index * beatMs
          val x = (w / 2.0 + (beatAt - atMs) / msAPixel).toFloat()
          if (x > w) break
          val first = Math.floorMod(index, 4L) == 0L
          val reach = if (first) half else half * 0.35f
          canvas.drawLine(x, if (up) half - reach else half, x, if (up) half else half + reach, if (first) bar else beat)
          index++
        }
      }
    }
    canvas.drawLine(0f, half, w.toFloat(), half, middle)
    canvas.drawLine(w / 2f, 0f, w / 2f, h, now)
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
