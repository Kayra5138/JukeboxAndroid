package expo.modules.jukeboxaudio.dj

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.view.MotionEvent
import expo.modules.jukeboxaudio.CoverBitmaps
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.min

/** A record at thirty-three and a third turns once in this many seconds: how far a finger's turn moves the song. */
private const val SECONDS_A_TURN = 1.8

/**
 * The record on a deck ([Deck], A or B by [side]), turning as the song plays and turned by a
 * finger: the finger's way round the middle, clockwise forward, is how far
 * the song is moved, a whole turn 1.8 seconds of it as on a turntable.
 *
 * Drawn and touched here rather than in JavaScript, so that between the
 * finger and the sound there is nothing but this view and the deck's own
 * thread: a touch that went through the bridge would come late, and late
 * by however busy the JavaScript thread happened to be.
 */
class PlatterView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val disc = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(18, 18, 20) }
  private val groove = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    color = Color.argb(28, 255, 255, 255)
  }
  private val shine = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    color = Color.argb(40, 255, 255, 255)
  }
  private val label = Paint(Paint.ANTI_ALIAS_FLAG)
  private val mark = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    color = Color.WHITE
    strokeCap = Paint.Cap.ROUND
  }
  private val spindle = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(200, 200, 205) }
  private val clip = Path()
  private val box = RectF()

  private var cover: String? = null
  /** Which deck it is the record of: 0 is A, 1 is B. */
  private var side = 0
  private val deck: Deck? get() = Mixer.decks.get(side)

  // The finger's angle round the middle at its last move, and how far it has gone round since it took hold, in radians.
  private var lastAngle = 0.0
  private var turnedBy = 0.0
  private var holding = false
  private var drawnAt = Double.NaN

  init {
    setWillNotDraw(false)
    setAccent("#e0a040")
  }

  fun setSide(value: Int) {
    side = value.coerceIn(0, 1)
    invalidate()
  }

  fun setCover(uri: String?) {
    cover = uri
    invalidate()
  }

  fun setAccent(colour: String?) {
    label.color = try { Color.parseColor(colour ?: "#e0a040") } catch (_: IllegalArgumentException) { Color.rgb(224, 160, 64) }
    invalidate()
  }

  // Drawn again at every frame the record has moved since it was last drawn, and not otherwise.
  private val frame = object : Runnable {
    override fun run() {
      if (!isAttachedToWindow) return
      val deck = deck
      if ((deck?.at ?: 0.0) != drawnAt) invalidate()
      postOnAnimation(this)
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    postOnAnimation(frame)
  }

  override fun onDetachedFromWindow() {
    removeCallbacks(frame)
    if (holding) deck?.letGo()
    holding = false
    super.onDetachedFromWindow()
  }

  private val radius get() = min(width, height) / 2f

  @SuppressLint("ClickableViewAccessibility")
  override fun onTouchEvent(event: MotionEvent): Boolean {
    val deck = deck ?: return false
    val cx = width / 2f
    val cy = height / 2f
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        if (hypot(event.x - cx, event.y - cy) > radius) return false
        // Nothing round it is to take this touch for a drag of its own.
        parent?.requestDisallowInterceptTouchEvent(true)
        lastAngle = atan2((event.y - cy).toDouble(), (event.x - cx).toDouble())
        turnedBy = 0.0
        holding = true
        deck.hold()
      }
      MotionEvent.ACTION_MOVE -> {
        if (!holding) return false
        for (at in 0 until event.historySize) follow(deck, event.getHistoricalX(at) - cx, event.getHistoricalY(at) - cy)
        follow(deck, event.x - cx, event.y - cy)
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
        holding = false
        deck.letGo()
      }
    }
    return true
  }

  private fun follow(deck: Deck, dx: Float, dy: Float) {
    val angle = atan2(dy.toDouble(), dx.toDouble())
    var by = angle - lastAngle
    if (by > PI) by -= 2 * PI
    if (by < -PI) by += 2 * PI
    lastAngle = angle
    // Near the middle the smallest move is a large angle: the label is held there, not turned.
    if (hypot(dx, dy) < radius * 0.12f) return
    turnedBy += by
    deck.turned = turnedBy / (2 * PI) * SECONDS_A_TURN * deck.songRate
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val r = radius
    if (r <= 0) return
    val cx = width / 2f
    val cy = height / 2f
    val deck = deck
    val at = deck?.at ?: 0.0
    drawnAt = at
    val degrees = if (deck == null) 0f else ((at / deck.songRate / SECONDS_A_TURN * 360.0) % 360.0).toFloat()

    canvas.drawCircle(cx, cy, r, disc)
    groove.strokeWidth = r / 200f
    var ring = r * 0.42f
    while (ring < r * 0.97f) {
      canvas.drawCircle(cx, cy, ring, groove)
      ring += r * 0.018f
    }
    // The light on the grooves stays where the lamp is, as it does on a record.
    shine.strokeWidth = r * 0.5f
    box.set(cx - r * 0.7f, cy - r * 0.7f, cx + r * 0.7f, cy + r * 0.7f)
    canvas.drawArc(box, 200f, 30f, false, shine)
    canvas.drawArc(box, 20f, 30f, false, shine)

    canvas.save()
    canvas.rotate(degrees, cx, cy)
    val inner = r * 0.36f
    canvas.drawCircle(cx, cy, inner, label)
    val picture = cover?.let { CoverBitmaps.get(context, it, (inner * 2).toInt(), this) }
    if (picture != null) {
      clip.reset()
      clip.addCircle(cx, cy, inner, Path.Direction.CW)
      canvas.save()
      canvas.clipPath(clip)
      val side = min(picture.width, picture.height)
      val scale = inner * 2 / side
      box.set(cx - picture.width * scale / 2, cy - picture.height * scale / 2, cx + picture.width * scale / 2, cy + picture.height * scale / 2)
      canvas.drawBitmap(picture, null, box, null)
      canvas.restore()
    }
    // A stripe across the record, so that its turning is seen when the song is quiet.
    mark.strokeWidth = r * 0.025f
    canvas.drawLine(cx, cy - r * 0.95f, cx, cy - r * 0.62f, mark)
    canvas.restore()
    canvas.drawCircle(cx, cy, r * 0.025f, spindle)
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
