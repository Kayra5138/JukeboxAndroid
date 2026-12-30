package expo.modules.jukeboxaudio

import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import com.facebook.react.views.scroll.ReactScrollView
import com.facebook.react.views.view.ReactViewGroup

/**
 * What of a long list is off the screen, passed over when it is drawn.
 *
 * Android passes over a view that is wholly outside what is being drawn, and
 * all that is in it, but only where the view is cut off at its edges: one
 * that is not may draw anywhere, and has to be gone through to be sure.
 * React Native cuts nothing off, so the whole of a list was gone through at
 * every frame of a scroll, the shelves at its head long gone from the screen
 * among it, and gone through again for each strip of glass over it, which
 * shows two or three rows of it. In the library that was some seven hundred
 * views three times a frame (24 Dec).
 *
 * So what is in a list is cut off at its edges, where nothing in it reaches
 * past them and nothing is then seen to change.
 *
 * Seen to when the page is drawn anew, and again before the drawing after
 * anything is put into the page's containers or a list's. The page is not
 * drawn anew for that, and React Native tells Android of no change of
 * layout: the rows a pinch brings in the place of others were gone through
 * whole from then on (24 Dec).
 */
internal class Culling(private val page: ViewGroup) : ViewGroup.OnHierarchyChangeListener, ViewTreeObserver.OnPreDrawListener {
  private var changed = false
  private var looked = 0
  private var listening = false

  /** Listening for the window's drawings, while the page is in one: told through the page's own observer, as `FrostView` is. */
  fun watch(on: Boolean) {
    if (on == listening) return
    listening = on
    if (on) page.viewTreeObserver.addOnPreDrawListener(this) else page.viewTreeObserver.removeOnPreDrawListener(this)
  }

  override fun onChildViewAdded(parent: View?, child: View?) {
    changed = true
  }

  override fun onChildViewRemoved(parent: View?, child: View?) {
    changed = true
  }

  override fun onPreDraw(): Boolean {
    // Not yet, for a page out of sight: it is still to be seen to when it is back.
    if (changed && page.isShown) see()
    return true
  }

  /** The lists in the page seen to, but for those of a page within it that sees to its own. */
  fun see() {
    changed = false
    looked = 0
    find(page)
  }

  private fun listen(group: ViewGroup) {
    // React Native's plain views only: any other may have a listener of its own, and there is room for one.
    if (group.javaClass == ReactViewGroup::class.java) group.setOnHierarchyChangeListener(this)
  }

  private fun find(group: ViewGroup) {
    listen(group)
    for (at in 0 until group.childCount) {
      if (++looked > LOOKED_THROUGH) return
      val child = group.getChildAt(at) as? ViewGroup ?: continue
      if (child.visibility != View.VISIBLE || child is FrostTargetView || (child is CurtainView && child.shut)) continue
      if (child is ReactScrollView) (child.getChildAt(0) as? ViewGroup)?.let { cut(it, child.height) } else find(child)
    }
  }

  /** What is in [holder] cut off at its edges, and so on down through whatever is itself longer than the list's window of [high]. */
  private fun cut(holder: ViewGroup, high: Int) {
    listen(holder)
    // Only what is longer than the window has anything outside it.
    if (high <= 0 || holder.height <= high) return
    var within = true
    for (at in 0 until holder.childCount) {
      val child = holder.getChildAt(at)
      if (reachesOut(child)) within = false
      if (child is ViewGroup) cut(child, high)
    }
    if (holder.clipChildren != within) holder.clipChildren = within
  }

  /** Whether something in [view] is laid out past its edges, and would be cut. */
  private fun reachesOut(view: View): Boolean {
    val past = (view as? ReactViewGroup)?.overflowInset ?: return false
    return past.left < 0 || past.top < 0 || past.right < 0 || past.bottom < 0
  }

  private companion object {
    /** How many views are looked through for a list, at most: this is done whenever something is put in. */
    const val LOOKED_THROUGH = 200
  }
}
