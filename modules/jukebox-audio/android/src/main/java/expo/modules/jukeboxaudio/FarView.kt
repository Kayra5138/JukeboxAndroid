package expo.modules.jukeboxaudio

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.view.View
import android.view.ViewTreeObserver
import com.facebook.react.views.scroll.ReactScrollView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

/**
 * A part of a long page, left out of its drawing while it is well off the
 * screen: a shelf of the library, scrolled past.
 *
 * What is only off the screen is passed over when the page is drawn (see
 * [Culling]), but Android still goes through all that is attached to it,
 * before every frame, to see whether anything of it has changed: some six
 * hundred views of shelves at every frame of a scroll through the songs under
 * them (24 Dec). What is left out of the drawing is not gone through.
 *
 * Drawn again a window's height before it comes into sight, so that its
 * pictures are ready by then, and one shelf at a time as they come. What is
 * in it stays standing and laid out, for a screen reader as for the page.
 */
@SuppressLint("ViewConstructor")
class FarView(context: Context, appContext: AppContext) : ExpoView(context, appContext), ViewTreeObserver.OnPreDrawListener {
  private var far = false
  private var scroller: ReactScrollView? = null
  private var observed: ViewTreeObserver? = null

  init {
    // As React Native's own views: what reaches past its edges is drawn there.
    clipChildren = false
    clipToPadding = false
    setWillNotDraw(false)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    var at = parent
    while (at is View && at !is ReactScrollView) at = at.parent
    scroller = at as? ReactScrollView
    observed = viewTreeObserver.also { it.addOnPreDrawListener(this) }
  }

  override fun onDetachedFromWindow() {
    viewTreeObserver.removeOnPreDrawListener(this)
    observed?.takeIf { it.isAlive }?.removeOnPreDrawListener(this)
    observed = null
    scroller = null
    super.onDetachedFromWindow()
  }

  override fun onPreDraw(): Boolean {
    val list = scroller ?: return true
    var top = this.top
    var at = parent
    // Where it is in what the list holds, whatever is between them.
    while (at is View && at !== list) {
      top += at.top
      at = at.parent
    }
    val now = isFar(far, top - list.scrollY, top + height - list.scrollY, list.height)
    if (now != far) {
      far = now
      invalidate()
    }
    return true
  }

  override fun dispatchDraw(canvas: Canvas) {
    if (!far) super.dispatchDraw(canvas)
  }

  /*
    Where its children go is React Native's to say. `ExpoView` is a
    `LinearLayout` underneath, which left to itself stacks them one under
    another: see `FrostTargetView`.
  */
  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    setMeasuredDimension(MeasureSpec.getSize(widthMeasureSpec), MeasureSpec.getSize(heightMeasureSpec))
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) = Unit

  // Nothing clipped to its padding, which it has none of: see `FrostView`.
  override fun clipToPaddingBox(canvas: Canvas) = Unit

  companion object {
    /**
     * Whether what stands from [top] to [bottom] of a window [high] is far
     * enough off it to be left out. It is drawn from a window's height away,
     * and once drawn is left out only half as far off again, so that a list
     * moved to and fro at the edge does not draw it over and over.
     */
    fun isFar(was: Boolean, top: Int, bottom: Int, high: Int): Boolean {
      // Not laid out yet: drawn, as nothing says it is out of sight.
      if (high <= 0 || bottom <= top) return false
      val room = if (was) high else high + high / 2
      return bottom < -room || top > high + room
    }
  }
}
