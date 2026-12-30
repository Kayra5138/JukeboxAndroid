package expo.modules.jukeboxaudio.window

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.os.Handler
import android.os.HandlerThread
import android.os.SystemClock
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

/**
 * The fire of a long combo in Tiles (29 Dec, Kayra): along the combo's bar,
 * or, as [tongue], the one that leaps from under a finger. See [FireField].
 *
 * Along the bar it moves in the steps of [Steps], each picture worked out on
 * a thread of its own and shown when it is ready, so that the board, drawn on
 * this one, never waits for it. Set back a step it all but goes out in smoke
 * and takes again in the colours of the step before. The tongue is a single
 * picture, moved by whoever holds it: it is over in half a second.
 */
@SuppressLint("ViewConstructor")
class FireView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var tongue = false
  /** The combo's step; nought is no fire. */
  var step = 0
  var burning = false
  /** Which of the tongues this is, so that no two are the same. */
  var seed = 0

  private val picture = Paint(Paint.FILTER_BITMAP_FLAG)
  private val dot = Paint(Paint.ANTI_ALIAS_FLAG)
  private val place = RectF()
  private val steps = Steps(this) { onStep() }

  private var thread: HandlerThread? = null
  private var worker: Handler? = null
  private var working = false
  private var cells: IntArray? = null
  private var front: Bitmap? = null
  private var back: Bitmap? = null

  /** What burns now, which for a fire going out is not what was last asked for; and what the last picture was asked as. */
  private var shown = 0
  private var asked: String? = null
  private var fellAt = 0L
  private var outOf = 0

  init {
    setWillNotDraw(false)
  }

  /** Once everything it is told has been told. */
  fun follow() {
    val asking = "$tongue $step $burning $seed"
    if (asking == asked) return
    asked = asking
    val now = SystemClock.uptimeMillis()
    if (step < shown && burning && !tongue) {
      fellAt = now
      outOf = shown
    } else if (step > shown || !burning) fellAt = 0
    shown = step
    if (burning && !tongue) steps.start() else {
      steps.stop()
      picture(now)
    }
  }

  private fun onStep() {
    val now = SystemClock.uptimeMillis()
    if (shown == 0 && now - fellAt > SMOKE_MS) {
      steps.stop()
      front = null
      invalidate()
      return
    }
    picture(now)
  }

  /** The next picture, worked out off this thread; not begun while the last is still being worked out. */
  private fun picture(now: Long) {
    val since = now - fellAt
    val falling = fellAt != 0L && since < SMOKE_MS
    val look = if (shown > 0) shown else if (falling) outOf else 0
    if (look == 0) {
      front = null
      invalidate()
      return
    }
    val lit = if (!falling) 1f else if (shown > 0) min(1f, 0.15f + since / TAKES_MS) else (1 - since / TAKES_MS).coerceAtLeast(0f)
    val on = worker ?: return
    if (working) return
    working = true
    val single = tongue
    val seconds = if (single) 3.7 * (seed + 1) else now / 1000.0
    val into = back
    on.post {
      val wide = FireField.cells(if (single) FireField.TONGUE_WIDE else FireField.BAR_WIDE)
      val tall = FireField.cells(if (single) FireField.TONGUE_TALL else FireField.BAR_TALL)
      val field = cells?.takeIf { it.size == wide * tall } ?: IntArray(wide * tall).also { cells = it }
      val fire = FireField.LOOKS[(look - 1).coerceIn(0, FireField.LOOKS.size - 1)]
      if (single) FireField.tongue(field, fire, seconds) else FireField.bar(field, fire, look, seconds, lit)
      val done = into?.takeIf { it.width == wide && it.height == tall } ?: Bitmap.createBitmap(wide, tall, Bitmap.Config.ARGB_8888)
      done.setPixels(field, 0, wide, 0, 0, wide, tall)
      post {
        working = false
        back = front
        front = done
        // Asked for something else while this was being worked out, and standing still: once more, as it is now.
        if (!burning || tongue) {
          if (shown != look) picture(SystemClock.uptimeMillis())
        }
        invalidate()
      }
    }
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val density = resources.displayMetrics.density
    front?.let {
      place.set(0f, 0f, it.width * FireField.CELL * density, it.height * FireField.CELL * density)
      if (tongue) place.set(0f, 0f, width.toFloat(), height.toFloat())
      canvas.drawBitmap(it, null, place, picture)
    }
    if (tongue) return
    val now = SystemClock.uptimeMillis()
    val left = (FireField.BAR_WIDE - FireField.BAR) / 2
    val since = now - fellAt
    if (fellAt != 0L && since < SMOKE_MS) {
      val gone = since / SMOKE_MS.toFloat()
      dot.color = SMOKE
      dot.alpha = (82 * (1 - gone)).toInt()
      for (k in 0 until PUFFS) {
        val x = left + FireField.BAR * (k + 0.5f) / PUFFS + 8 * sin(k * 2 + gone * 3)
        canvas.drawCircle(x * density, (FireField.BAR_FOOT - 19 - 46 * gone) * density, (7 + 14 * gone) * density, dot)
      }
    }
    if (shown == FireField.LOOKS.size && burning) {
      val round = (now % ROUND_MS) / ROUND_MS.toFloat() * 2 * PI.toFloat()
      for (k in 0 until ORBIT) {
        val at = round + k * 2 * PI.toFloat() / ORBIT
        dot.color = ORBIT_INKS[k % ORBIT_INKS.size]
        dot.alpha = (255 * (0.55f + 0.45f * sin(at))).toInt()
        canvas.drawCircle((FireField.BAR_WIDE / 2 + 84 * cos(at)) * density, (FireField.BAR_FOOT + 40 + 24 * sin(at)) * density, 2.6f * density, dot)
      }
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    thread = HandlerThread("fire").also {
      it.start()
      worker = Handler(it.looper)
    }
    working = false
    steps.attached()
    if (!burning || tongue) picture(SystemClock.uptimeMillis())
  }

  override fun onDetachedFromWindow() {
    steps.pause()
    worker = null
    thread?.quitSafely()
    thread = null
    front = null
    back = null
    super.onDetachedFromWindow()
  }

  companion object {
    /** How long the smoke of a fire set back hangs, and how long the fire itself takes to go out or to take again. */
    private const val SMOKE_MS = 800L
    private const val TAKES_MS = 500f
    private const val SMOKE = 0xFF969BAA.toInt()
    private const val PUFFS = 9
    /** The sparks that go round the count at the last step. */
    private const val ORBIT = 10
    private const val ROUND_MS = 1800L
    private val ORBIT_INKS = intArrayOf(0xFFFF7AE0.toInt(), 0xFFA78BFA.toInt(), 0xFFFFFFFF.toInt(), 0xFFFF3FD0.toInt())
  }
}
