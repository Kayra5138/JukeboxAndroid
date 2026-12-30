package expo.modules.jukeboxaudio

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.Shader
import android.os.Build
import android.view.View
import androidx.annotation.RequiresApi
import expo.modules.kotlin.AppContext
import java.util.Collections
import java.util.WeakHashMap
import expo.modules.kotlin.views.ExpoView
import kotlin.math.ceil

/**
 * What scrolls under the bars of glass: drawn as it always is, and kept as a
 * record of the drawing as well, which each bar's [FrostView] draws the strip
 * of it behind the bar from without drawing the list a second time.
 *
 * Kept from Android 10, which is as far back as the app goes and the first to
 * let an app draw a record again.
 */
@SuppressLint("ViewConstructor")
class FrostTargetView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  /** What was drawn last, or null where it is not kept. */
  val recorded: RenderNode? = if (Build.VERSION.SDK_INT >= 29) RenderNode("frost-target") else null

  /*
    The glass over it, told whenever it is drawn anew, so that each draws its
    strip again then and only then. The glass once asked instead whether this
    was about to be drawn, which it says it is whenever anything in it moves
    at all, a record turning on the bar of what is playing among them, though
    nothing of it is drawn again for that: four bars of glass were drawn
    again at every frame of a song for a record turning (29 Nov). Told here,
    from inside the drawing, the glass over it, drawn after it, is drawn again
    in the same frame.
  */
  private val watching: MutableSet<View> = Collections.newSetFromMap(WeakHashMap())

  fun watch(glass: View, on: Boolean) {
    if (on) watching.add(glass) else watching.remove(glass)
    if (!on) asked.remove(glass)
  }

  /**
   * One picture of what is behind a stretch of the glass over this, at a
   * [scale]th of its size, shared by every pane of glass that stretch holds.
   *
   * Each pane once drew its own strip of the list, the whole of the list's
   * record played again for each and its tree gone over again for each: four
   * panes floating over the library were the list drawn four more times a
   * frame, the dearest thing left of a theme of glass (1 Dec). Panes near one
   * another, the two along the top and the bar of what is playing over the
   * tabs, now take their strips from one picture of what is behind all of
   * them, drawn once a frame, and bend or blur their own part of it.
   */
  class Shared internal constructor() {
    val node: RenderNode = RenderNode("frost-shared")
    /** What it is a picture of, in this view's own pixels. */
    val area = Rect()
    internal var drawn = -1
    internal var behind: View? = null
    internal var scale = 0f
    /** The panes whose strips are drawn from it, as last made: told when it is made again of something else. */
    internal val users: MutableSet<View> = Collections.newSetFromMap(WeakHashMap())

    private var quarter: RenderNode? = null
    private var eighth: RenderNode? = null
    private var softened: RenderNode? = null
    /** How far out of focus [softened] is, or nought where it has not been made since this last was. */
    internal var softRadius = 0f

    /**
     * It out of focus by [radius] pixels of the screen, at a [FrostView.SHRINK]th
     * of its size, for every pane that is only blurred: made for the first of
     * them to ask and the same one for the rest. Null where it was made for
     * another radius, and the pane blurs its own strip.
     *
     * Each pane once cut its strip out of this, halved it twice and blurred
     * it for itself, several pictures more a pane with every frame of a
     * scroll (23 Dec).
     */
    @RequiresApi(31)
    internal fun soft(radius: Float, smooth: Paint): RenderNode? {
      softened?.let { if (softRadius == radius) return it }
      if (softRadius != 0f) return null
      val small = halve(
        eighth ?: RenderNode("frost-eighth").also { eighth = it },
        halve(quarter ?: RenderNode("frost-quarter").also { quarter = it }, node, node.width, node.height, smooth),
        ceil(node.width / 2f).toInt(),
        ceil(node.height / 2f).toInt(),
        smooth
      )
      small.setRenderEffect(RenderEffect.createBlurEffect(radius / FrostView.SHRINK, radius / FrostView.SHRINK, Shader.TileMode.CLAMP))
      // The blurred one drawn once more as a picture of its own: a blur is worked out again for every place it
      // is drawn to, cut to that place, and would be blurred once for each pane after all.
      val made = softened ?: RenderNode("frost-soft").also { softened = it }
      made.setPosition(0, 0, small.width, small.height)
      made.beginRecording().drawRenderNode(small)
      made.endRecording()
      made.setUseCompositingLayer(true, smooth)
      softRadius = radius
      return made
    }
  }

  /** How many times this has been drawn: a picture made since the last is still a picture of what is there. */
  private var drawings = 0
  private val shares = ArrayList<Shared>()
  /** What a pane of glass over this last wanted a picture of, and when. */
  private class Asked {
    val place = Rect()
    var at = 0
    var behind: View? = null
    var scale = 0f
  }
  private val asked = WeakHashMap<View, Asked>()
  private val smooth = Paint(Paint.FILTER_BITMAP_FLAG)

  /**
   * A picture of [wanted] (this view's pixels) for [glass], drawn by [draw]
   * with [behind] under it, or the one already made this time round where
   * that holds it. Made of [wanted] and the place every other pane near it
   * wanted last time, so that the first of them to ask makes it for all.
   */
  fun share(glass: View, wanted: Rect, behind: View?, scale: Float, draw: (Canvas, Rect) -> Unit): Shared {
    asked.getOrPut(glass) { Asked() }.let {
      it.place.set(wanted)
      it.at = drawings
      it.behind = behind
      it.scale = scale
    }
    // The largest that holds it: a pane asked again to take from a picture made for several still has its own, made before.
    var held: Shared? = null
    for (one in shares) {
      if (one.drawn != drawings || one.behind !== behind || one.scale != scale || !one.area.contains(wanted)) continue
      if (held == null || one.area.width() * one.area.height() > held.area.width() * held.area.height()) held = one
    }
    held?.let { found ->
      for (other in shares) if (other !== found) other.users.remove(glass)
      found.users.add(glass)
      return found
    }
    val area = Rect(wanted)
    var grew = true
    while (grew) {
      grew = false
      for ((other, last) in asked) {
        // Only a pane in sight that asked lately: one over a tab not open asks nothing, and where it was is no guide.
        if (other === glass || !other.isShown || drawings - last.at > 2 || area.contains(last.place) || !near(area, last.place)) continue
        // And one that could draw from it: of the same page behind, at the same size.
        if (last.behind !== behind || last.scale != scale) continue
        area.union(last.place)
        grew = true
      }
    }
    /*
      The one this pane drew from last, even where made already this time
      round: a pane that moves by itself while what is behind it stands still
      asks again at every frame of the move, and every picture is then this
      time round's. Otherwise one nobody draws from, and only then another
      pane's, whose panes are told to draw again. Taken the first that was
      not made this time round, a pane sliding on its own (the bar along the
      top going out of the way) made the picture under the tabs over into its
      own, and the tabs' glass, not drawn again, showed that until another tab
      was opened (1 Dec, Kayra).
    */
    /*
      And never one another pane in sight still draws from: its strip holds
      the picture itself and not a copy, so made over into this pane's it
      showed this pane's stretch, out of place, until it was drawn again, when
      it took one back the same way. A card over the page and the bars took
      each other's in turn, and the card was clear glass over a sharp page
      from its second opening on (11 Dec, Kayra). A new one instead.
    */
    val share = shares.firstOrNull { glass in it.users }
      ?: shares.firstOrNull { it.drawn != drawings && unused(it) }
      ?: Shared().also { shares.add(it) }
    /*
      Whoever drew from it as it was is drawn again, from what it is now or
      from a picture of its own. Gathered by walking the set and not with
      `toList`, which for a set that says it holds one asks its iterator for
      that one outright: a pane let go of, as the screen turns, is still
      counted until the set is next looked into, and asking for it threw
      (2 Dec, Kayra: the app gone in the middle of turning the phone).
    */
    val users = ArrayList<View>()
    for (user in share.users) users.add(user)
    for (user in users) if (user !== glass) user.invalidate()
    /*
      And whoever this holds the place of as well, and draws from another, is
      asked again, to take from this one. A scroll moves the list without
      drawing this anew, so that nobody asks while it lasts: of the two bars
      along the foot the first to be drawn had asked before the other was
      known and had a picture to itself, the second made one of both, and the
      list was played three times a frame for as long as it was scrolled, for
      two pictures' worth of glass (23 Dec, measured). Asked after this
      drawing, since it may have been drawn in it already, and only where it
      will find this one: it makes none then, and nobody is asked again for it.
    */
    for ((other, last) in asked) {
      if (other === glass || other in share.users || !other.isShown) continue
      if (last.behind === behind && last.scale == scale && area.contains(last.place)) other.post { other.invalidate() }
    }
    share.users.clear()
    share.users.add(glass)
    for (other in shares) if (other !== share) other.users.remove(glass)
    share.area.set(area)
    share.drawn = drawings
    share.behind = behind
    share.scale = scale
    share.softRadius = 0f
    val node = share.node
    node.setPosition(0, 0, ceil(area.width() / scale).toInt(), ceil(area.height() / scale).toInt())
    val record = node.beginRecording()
    record.scale(1 / scale, 1 / scale)
    record.translate(-area.left.toFloat(), -area.top.toFloat())
    draw(record, area)
    node.endRecording()
    // A picture of its own, drawn once and taken from by each pane, rather than played again in each.
    node.setUseCompositingLayer(true, smooth)
    return share
  }

  /** Whether no pane in sight draws from [share]: those let go of are kept in its set until they are collected. */
  private fun unused(share: Shared): Boolean {
    for (user in share.users) if (user.isAttachedToWindow && user.isShown) return false
    return true
  }

  /** Whether two pictures wanted are near enough to be one: side by side across, and less than a pane apart down. */
  private fun near(a: Rect, b: Rect): Boolean =
    a.left < b.right && b.left < a.right && a.top - NEAR < b.bottom && b.top - NEAR < a.bottom

  private val NEAR = (48 * resources.displayMetrics.density).toInt()

  /*
    What is in it is drawn where it is, also where it reaches past its edges,
    as in any of React Native's own views. `ExpoView` is a `LinearLayout`
    underneath, which cuts what it holds off at its edges: the tabs, which
    reach below the foot of the page, were cut off there, and what was left on
    the screen under them from earlier stayed, a strip of it, or flickered.
  */
  init {
    clipChildren = false
    clipToPadding = false
  }

  /** What of a list in it is off the screen, passed over: see [Culling]. */
  private val culling = Culling(this)

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    culling.watch(true)
  }

  override fun onDetachedFromWindow() {
    culling.watch(false)
    super.onDetachedFromWindow()
  }

  override fun dispatchDraw(canvas: Canvas) {
    culling.see()
    val node = recorded
    if (node == null || !canvas.isHardwareAccelerated) {
      super.dispatchDraw(canvas)
      return
    }
    drawings++
    node.setPosition(0, 0, width, height)
    node.clipToBounds = false
    val record = node.beginRecording()
    super.dispatchDraw(record)
    node.endRecording()
    canvas.drawRenderNode(node)
    // Walked and not `toList`ed: see `share`, where a pane let go of made that throw.
    val panes = ArrayList<View>()
    for (glass in watching) panes.add(glass)
    for (glass in panes) glass.invalidate()
  }

  /*
    Where its children go is React Native's to say, as for any of its own
    views. `ExpoView` is a `LinearLayout` underneath, and left to lay out its
    children it stacked them one under another whenever it was laid out again:
    a page's bar went off the foot of the screen.
  */
  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    setMeasuredDimension(MeasureSpec.getSize(widthMeasureSpec), MeasureSpec.getSize(heightMeasureSpec))
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) = Unit

  /**
   * Nothing clipped to its padding, which it has none of: `ExpoView` clips to a
   * path on every drawing otherwise, which for a view the size of the screen,
   * drawn with every frame of a scroll, was a good part of each frame.
   */
  override fun clipToPaddingBox(canvas: Canvas) = Unit

}

/** [from], [wide] by [high], drawn into [to] at half that, as a picture of its own. */
@RequiresApi(29)
internal fun halve(to: RenderNode, from: RenderNode, wide: Int, high: Int, smooth: Paint): RenderNode {
  to.setPosition(0, 0, ceil(wide / 2f).toInt(), ceil(high / 2f).toInt())
  to.beginRecording().also {
    it.scale(0.5f, 0.5f)
    it.drawRenderNode(from)
  }
  to.endRecording()
  to.setUseCompositingLayer(true, smooth)
  return to
}
