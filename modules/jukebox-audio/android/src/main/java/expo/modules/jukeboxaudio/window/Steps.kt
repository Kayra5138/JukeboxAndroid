package expo.modules.jukeboxaudio.window

import android.graphics.Rect
import android.os.SystemClock
import android.view.Choreographer
import android.view.View

/**
 * What moves on the screen for as long as music plays, moved in steps
 * [EVERY_MS] apart rather than at every frame: the record on the bar, the
 * bars beside the song playing.
 *
 * Every step of any one of them has the phone go over the whole window and
 * draw what has changed, however small it is. React Native's own animation
 * did that sixty times a second for as long as music played with the app in
 * front, and for a row scrolled off the screen as well (28 Dec). It cannot be
 * slowed: it sets what a view is moved by at every frame, and Android draws a
 * view so set again whether or not it has moved.
 *
 * All of them step on the same beat, counted from when the phone started and
 * not from when each was set going, so that two of them are one drawing. One
 * not to be seen keeps the beat and draws nothing.
 */
class Steps(private val view: View, private val onStep: () -> Unit) {
  private var on = false
  private var waiting = false
  private val seen = Rect()

  private val step = Choreographer.FrameCallback {
    waiting = false
    if (on) {
      if (view.isShown && view.getGlobalVisibleRect(seen)) onStep()
      next()
    }
  }

  fun start() {
    on = true
    next()
  }

  fun stop() {
    on = false
    pause()
  }

  /** For the view's own `onAttachedToWindow` and `onDetachedFromWindow`: nothing is waited for by one off the window. */
  fun attached() = next()

  fun pause() {
    waiting = false
    Choreographer.getInstance().removeFrameCallback(step)
  }

  private fun next() {
    if (!on || waiting || !view.isAttachedToWindow) return
    waiting = true
    Choreographer.getInstance().postFrameCallbackDelayed(step, untilNext(SystemClock.uptimeMillis()))
  }

  companion object {
    /** Thirty a second: some two pixels a step at the edge of the record on the bar. */
    const val EVERY_MS = 33L

    /** How long from [now] to the next beat; never nought, which would be the same beat twice. */
    fun untilNext(now: Long): Long = EVERY_MS - now % EVERY_MS
  }
}
