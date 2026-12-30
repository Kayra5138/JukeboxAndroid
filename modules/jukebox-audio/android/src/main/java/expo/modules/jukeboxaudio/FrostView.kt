package expo.modules.jukeboxaudio

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import android.view.View
import android.view.ViewTreeObserver
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.ceil

/**
 * What scrolls under a bar of glass, out of focus behind it: the part of the
 * list under the bar, and no more.
 *
 * `expo-blur` did this for every bar by taking the whole of the list under it,
 * as big as the screen, through the blur on every frame of a scroll, and then
 * showing the strip of it behind the bar. Two bars were the screen blurred
 * twice a frame, three with the bar of what is playing; on a phone with a
 * modest graphics chip that was most frames late. This takes only the strip,
 * a little more for the blur to reach in from round it, at an eighth of the
 * size on each side, which a blur this soft does not show; and looks the
 * same, the radius and the tint being the library's. Measured on a slow
 * phone's stand-in, an emulator with two cores and no graphics chip, a theme
 * of glass went from nine frames in ten late to about one in three.
 *
 * The list is a [FrostTargetView], which keeps a record of what it drew that
 * can be drawn again here without drawing the list again. On Android 10
 * and 11, which have no blur to draw it through, it is softened instead
 * ([Softener]), to look the same.
 */
@SuppressLint("ViewConstructor")
class FrostView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  /**
   * How much smaller the strip is blurred than it is on the screen, each way.
   * It is drawn at half its size and halved twice from there, each time the
   * average of four of the step before: drawn at an eighth in one go, the
   * covers and the writing were picked out a pixel in eight, a different one
   * as the list moved by, and what was behind the bar shimmered as it went.
   */
  private val shrink = SHRINK

  companion object {
    /** See [shrink]. */
    const val SHRINK = 8f
  }

  /** How far out of focus, in pixels on the screen: the library's radius as it worked it out. */
  private var radius = 20f

  /** Laid over the blur, as the library's tint was. */
  private var overlay = 0

  /*
    A lens at its edge ([Lens]), in pixels on the screen: its corners, how
    far in from the edge it bends, and how far it bends there as a share of
    that. Nought for none, the bar's glass as it always was. Where there is
    one the strip is kept at its own size, not an eighth: bent at an eighth
    it was a smear sliding, and the bending was not to be seen.
  */
  private var lensCorner = 0f
  private var lensRim = 0f
  private var lensStrength = 0f
  private var lensZoom = 0f
  private var lensAcross = 0f
  private var lensFish = 0f
  /** What the strip's lens was made for, as numbers: made again only when one of them changes. */
  private val lensMade = FloatArray(15)
  private val lensAsked = FloatArray(15)
  private var lensSet = false
  /** The lens's program, made the first time it is wanted: see [Lens.shader]. */
  private var lensShader: RuntimeShader? = null
  /** The part of the strip that is on the screen, for the lens to take from: see [Lens.effect]. */
  private val lensDrawn = FloatArray(4)

  private fun lensOn() = Build.VERSION.SDK_INT >= 33 && lensRim > 0f

  private var targetId: Int? = null
  private var target: FrostTargetView? = null

  /*
    The page under the tabs where the theme has a picture or a light of its
    own there (the root layout's sky), drawn behind the list in the strip as
    the window's colour is: the list is only what a tab draws, and the sky is
    drawn under all the tabs, outside it. Without it, where no row passed
    under a bar, the bar blurred nothing and was only its wash, a blue over
    a green field (26 Nov, Kayra).
  */
  private var behindId: Int? = null

  /*
    A pane of its own, which draws what is behind it for itself and takes no
    part in the picture the bars near it share ([FrostTargetView.share]): a
    card over the page, opened now and then, the size of half the screen.
    Sharing with the bars along the top, the card was clear glass over a
    sharp page from its second opening on (11 Dec, Kayra), and one card has
    nothing to share for.
  */
  private var alone = false

  fun setAlone(on: Boolean) {
    if (on == alone) return
    alone = on
    invalidate()
  }
  private var behind: View? = null
  private val far = IntArray(2)
  private val node = if (Build.VERSION.SDK_INT >= 29) RenderNode("frost") else null
  /** The strip at a quarter of its size and at an eighth, halved down to from [node]: see [shrink]. */
  private val quarter = if (Build.VERSION.SDK_INT >= 31) RenderNode("frost-quarter") else null
  private val eighth = if (Build.VERSION.SDK_INT >= 31) RenderNode("frost-eighth") else null
  private val smooth = Paint(Paint.FILTER_BITMAP_FLAG)
  /** Android 10 and 11, which have nothing to blur through: see [Softener]. */
  private val softener = if (Build.VERSION.SDK_INT in 29..30) Softener("frost") else null
  /** The radius the strip's blur was made for: made again only when that changes, not with every frame. */
  private var blurred = 0f
  private val kept = Rect()
  /** What the strip is a picture of, in the pixels of what it blurs. */
  private val wanted = Rect()
  private val spot = IntArray(2)
  private val here = IntArray(2)
  private val there = IntArray(2)

  /**
   * Drawn again whenever the bar has moved over the list, as the bar of what
   * is playing does when it slides in, or the list has come into sight or
   * gone out of it: what is under the bar is something else. The list says
   * itself when it is drawn anew ([FrostTargetView.watch]). Only then: this is
   * asked before every drawing of the window, this bar's own included, and
   * drawing the bar again each time it was asked asked for another drawing,
   * sixty a second with nothing on the screen moving.
   */
  private val redraw = ViewTreeObserver.OnPreDrawListener {
    val list = target
    val ref = list ?: behind
    /*
      Out of sight, what it blurs is not drawn and nothing of it is: the
      glass is its tint alone, and where it is has not been written down.
      Asked whether it had moved then, it always had, and every glass over a
      list shut away (the shelves over the library's own list) was drawn again
      with every frame of anything on the screen, a turning record, a
      scroll: four of them, a frame's work twice over (29 Nov).
    */
    if (isShown && ref != null) {
      val shown = inSight(ref)
      if (shown != drewShown || (shown && moved(ref))) invalidate()
    }
    true
  }

  /*
    Whether what it blurs was in sight when it last drew. Shut away (see
    [CurtainView]) the list is not drawn and its record not kept up: blurred
    then, it would be what was last drawn of it, over the rack of records
    that stands in its place, and so the glass is only its tint until the
    list is back.
  */
  private var drewShown = false

  private fun inSight(list: View) = list.isShown && !CurtainView.hides(list)

  /** Where the bar was over the list when it was last drawn. */
  private var drawnAtX = 0
  private var drawnAtY = 0

  private fun moved(list: View): Boolean {
    getLocationInWindow(here)
    list.getLocationInWindow(there)
    return here[0] - there[0] != drawnAtX || here[1] - there[1] != drawnAtY
  }

  /*
    What is in it is drawn where it is, also where it reaches past its edges,
    as in any of React Native's own views. `ExpoView` is a `LinearLayout`
    underneath, which cuts what it holds off at its edges: the tabs, which
    reach below the foot of the page, were cut off there, and what was left on
    the screen under them from earlier stayed, a strip of it, or flickered.
  */
  init {
    setWillNotDraw(false)
    clipChildren = false
    clipToPadding = false
  }

  fun setTargetId(id: Int?) {
    if (id == targetId) return
    targetId = id
    attachTarget()
  }

  fun setBehindId(id: Int?) {
    if (id == behindId) return
    behindId = id
    behind = id?.let { runCatching { appContext.findView<View>(it) }.getOrNull() }
    listen(isAttachedToWindow && (target != null || behind != null))
    invalidate()
  }

  fun setRadius(pixels: Float) {
    radius = pixels
    invalidate()
  }

  /** [corner], [rim], [strength], [zoom], [across] and [fish] of the lens, in that order, the first two in pixels on the screen; empty for none. */
  fun setLens(lens: List<Float>?) {
    val density = resources.displayMetrics.density
    lensCorner = (lens?.getOrNull(0) ?: 0f) * density
    lensRim = (lens?.getOrNull(1) ?: 0f) * density
    lensStrength = lens?.getOrNull(2) ?: 0f
    lensZoom = lens?.getOrNull(3) ?: 0f
    lensAcross = lens?.getOrNull(4) ?: 0f
    lensFish = lens?.getOrNull(5) ?: 0f
    invalidate()
  }

  fun setOverlay(colour: Int) {
    overlay = colour
    invalidate()
  }

  /*
    Told of every drawing of the window through this view's own observer,
    which is the window's while it is in one and is the one it is taken off
    again: the target's could be another by the time this was let go of,
    one the listener was never taken off, holding this view for good.
  */
  private var listening = false

  private fun listen(on: Boolean) {
    if (on == listening) return
    listening = on
    if (on) viewTreeObserver.addOnPreDrawListener(redraw) else viewTreeObserver.removeOnPreDrawListener(redraw)
    target?.watch(this, on)
  }

  private fun attachTarget() {
    target?.watch(this, false)
    target = targetId?.let { runCatching { appContext.findView<FrostTargetView>(it) }.getOrNull() }
    if (listening) target?.watch(this, true)
    if (behind == null) behind = behindId?.let { runCatching { appContext.findView<View>(it) }.getOrNull() }
    listen(isAttachedToWindow && (target != null || behind != null))
    invalidate()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (target == null || behind == null) attachTarget() else listen(true)
  }

  override fun onDetachedFromWindow() {
    listen(false)
    super.onDetachedFromWindow()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val strip = node
    val list = target
    val recorded = list?.recorded
    /*
      With no list to blur, the page behind alone (`behindId`): glass laid on
      the page itself rather than over a list, a button among what scrolls,
      which cannot blur the list it is in without drawing itself into it.
    */
    val ref: View? = list ?: behind
    drewShown = ref != null && inSight(ref)
    /*
      Where it is over what it blurs, written down whenever it is drawn and
      not only when the blur is: drawn without it, for a list not yet
      recorded, it would otherwise have moved at every asking, and been drawn
      again at every frame for it.
    */
    if (ref != null) {
      getLocationInWindow(here)
      ref.getLocationInWindow(there)
      drawnAtX = here[0] - there[0]
      drawnAtY = here[1] - there[1]
    }
    if (strip != null && ref != null && (list == null || recorded != null) && drewShown && canvas.isHardwareAccelerated && width > 0 && height > 0) {
      // Room round the strip for the blur to draw from, as it would have had in the whole of the list.
      // A lens reaches further: what it bends in at the edge is from beyond it.
      val lens = lensOn()
      // A lens draws from inside itself, and needs room round it only for its blur and for the edge of its rim.
      // Whole pixels, so that a picture shared with the panes near it lines up with this one's strip.
      val reach = ceil(if (lens) maxOf(radius * 3f, lensRim * 0.25f) else radius)
      val full = Build.VERSION.SDK_INT < 31
      /*
        The strip at half its size, to be halved further from 12 and softened
        on 10 and 11 ([Softener]). Those two once had it at its full size, a
        picture four times the pixels, and with the softening's own pictures
        about it some three times what 12 draws for the same bar, every frame
        of a scroll, on the phones least able to.
      */
      /*
        With a lens, at half its size too, the lens and its blur worked out in
        the strip's own measures (1 Dec): at its full size it was some four
        times the pixels of the bars without one, run through a program and a
        blur on every frame of a scroll, the dearest thing a theme of glass
        drew. Tried once before and given up (26 Nov), because the part of the
        strip on the screen ([lensDrawn]) was handed over in the screen's
        measures and not the strip's, and only the top and left of the bar
        were bent and blurred, the rest of it sharp.
      */
      val scale = 2f
      val wideAt = ceil((width + reach * 2) / scale).toInt()
      val highAt = ceil((height + reach * 2) / scale).toInt()
      strip.setPosition(0, 0, wideAt, highAt)
      // What it is a picture of, in the pixels of what it blurs: the bar, and the room round it.
      val fromX = drawnAtX - reach.toInt()
      val fromY = drawnAtY - reach.toInt()
      wanted.set(fromX, fromY, fromX + width + 2 * reach.toInt(), fromY + height + 2 * reach.toInt())
      // From the picture shared by the panes near it: see [FrostTargetView.share].
      val shared = if (list != null && !alone) list.share(this, wanted, behind, scale) { into, area -> drawBehind(into, area, ref, recorded) } else null
      // And that blurred once for all of them, where the pane only blurs: it needs no strip of its own then.
      val soft = if (shared != null && !lens && Build.VERSION.SDK_INT >= 31) shared.soft(radius, smooth) else null
      if (shared != null && soft != null) {
        canvas.save()
        canvas.clipRect(0, 0, width, height)
        canvas.translate((shared.area.left - drawnAtX).toFloat(), (shared.area.top - drawnAtY).toFloat())
        canvas.scale(shrink, shrink)
        canvas.drawRenderNode(soft)
        canvas.restore()
        if (overlay != 0) canvas.drawColor(overlay)
        return
      }
      val record = strip.beginRecording()
      if (shared != null) {
        record.translate((shared.area.left - wanted.left) / scale, (shared.area.top - wanted.top) / scale)
        record.drawRenderNode(shared.node)
      } else {
        record.scale(1 / scale, 1 / scale)
        record.translate(-wanted.left.toFloat(), -wanted.top.toFloat())
        drawBehind(record, wanted, ref, recorded)
      }
      strip.endRecording()
      canvas.save()
      // Only the bar: the room round the strip is for the blur to draw from, not to be seen.
      canvas.clipRect(0, 0, width, height)
      canvas.translate(-reach, -reach)
      if (!lens && lensSet) {
        // A lens taken off: the strip as it was, without it.
        lensSet = false
        strip.setRenderEffect(null)
      }
      if (lens && Build.VERSION.SDK_INT >= 33) {
        // At its own size, through the lens and then a light blur: see [Lens].
        // The part of the strip on the screen: the bar's place in the window, less the room round it.
        // In the strip's own pixels, which are the screen's over [scale].
        val screen = rootView
        lensDrawn[0] = maxOf(0f, reach - here[0]) / scale
        lensDrawn[1] = maxOf(0f, reach - here[1]) / scale
        lensDrawn[2] = minOf(wideAt.toFloat(), (reach + screen.width - here[0]) / scale) - 1f
        lensDrawn[3] = minOf(highAt.toFloat(), (reach + screen.height - here[1]) / scale) - 1f
        /*
          What it is made for, compared as numbers: written out as words and
          compared, it was a new string with every frame of a scroll, for each
          bar, to find that nothing had changed.
        */
        lensAsked[0] = width.toFloat(); lensAsked[1] = height.toFloat(); lensAsked[2] = reach; lensAsked[3] = radius
        lensAsked[4] = lensCorner; lensAsked[5] = lensRim; lensAsked[6] = lensStrength; lensAsked[7] = lensZoom
        lensAsked[8] = lensAcross; lensAsked[9] = lensFish; lensAsked[10] = scale
        lensAsked[11] = lensDrawn[0]; lensAsked[12] = lensDrawn[1]; lensAsked[13] = lensDrawn[2]; lensAsked[14] = lensDrawn[3]
        if (!lensSet || !lensAsked.contentEquals(lensMade)) {
          lensSet = true
          lensAsked.copyInto(lensMade)
          val program = lensShader ?: Lens.shader().also { lensShader = it }
          strip.setRenderEffect(
            Lens.effect(
              program,
              width / scale,
              height / scale,
              reach / scale,
              lensCorner / scale,
              lensRim / scale,
              lensStrength,
              lensZoom,
              lensAcross,
              lensFish,
              radius / scale,
              lensDrawn
            )
          )
        }
        canvas.scale(scale, scale)
        canvas.drawRenderNode(strip)
      } else if (full) {
        // Drawn at its own size, which is half the bar's: twice that here, and half as far out of focus there.
        canvas.scale(scale, scale)
        softener!!.draw(canvas, strip, wideAt, highAt, radius / scale, null)
      } else {
        strip.setUseCompositingLayer(true, smooth)
        val small = halve(eighth!!, halve(quarter!!, strip, wideAt, highAt, smooth), ceil(wideAt / 2f).toInt(), ceil(highAt / 2f).toInt(), smooth)
        if (blurred != radius) {
          blurred = radius
          small.setRenderEffect(RenderEffect.createBlurEffect(radius / shrink, radius / shrink, Shader.TileMode.CLAMP))
        }
        canvas.scale(shrink, shrink)
        canvas.drawRenderNode(small)
      }
      canvas.restore()
    }
    if (overlay != 0) canvas.drawColor(overlay)
  }

  /**
   * What is behind the glass over [area] (in the pixels of [ref], what it
   * blurs), into [record] in those pixels: the window's colour where the
   * page is see-through, the sky, and the list, where there is one.
   */
  private fun drawBehind(record: Canvas, area: Rect, ref: View, recorded: RenderNode?) {
    // What is behind the list where it is see-through, as the library put there.
    appContext.currentActivity?.window?.decorView?.background?.let { colour ->
      // The window's own, sized here for the list and given back its size after: the window
      // drew itself to the list's size otherwise, and below a list shorter than the screen drew
      // nothing, so that the glass over there was drawn over what was there before, frame on frame.
      // Its view is not told, which would draw the window again for nothing.
      val view = colour.callback
      colour.callback = null
      colour.copyBounds(kept)
      // And as far as the bar reaches past the list's edge as well: the tabs' bar runs on to the foot of the
      // screen, past the open tab, and the strip under it with nothing behind there showed through unblurred.
      colour.setBounds(minOf(0, area.left), minOf(0, area.top), maxOf(ref.width, area.right), maxOf(ref.height, area.bottom))
      colour.draw(record)
      colour.bounds = kept
      colour.callback = view
    }
    behind?.takeIf { it.isShown && it.width > 0 }?.let { sky ->
      sky.getLocationInWindow(far)
      ref.getLocationInWindow(spot)
      record.save()
      record.translate((far[0] - spot[0]).toFloat(), (far[1] - spot[1]).toFloat())
      sky.draw(record)
      record.restore()
    }
    if (recorded != null) record.drawRenderNode(recorded)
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
