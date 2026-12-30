package expo.modules.jukeboxaudio

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.BlendMode
import android.graphics.Canvas
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.HardwareRenderer
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.Choreographer
import android.view.SurfaceHolder
import android.view.SurfaceView
import android.view.View
import androidx.annotation.RequiresApi
import com.facebook.react.uimanager.PointerEvents
import com.facebook.react.uimanager.ReactPointerEventsView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import java.net.URL
import java.nio.ByteBuffer
import java.util.IdentityHashMap
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.random.Random

/**
 * Rain on a window pane in front of Rainy glass's picture (5 Dec, Kayra):
 * the street through misted glass, and on it drops, each a small lens
 * showing the street turned over, in focus and a little brighter than the
 * mist round it, darker at its rim and lit at its top. `.local/drawn/
 * rain_window.py` is how it was agreed to look, and this draws it the same
 * way, in two passes:
 *
 * - Every drop is added into a map of the water on the pane, a small picture
 *   of a drop stretched to its size ([sprite]), added rather than laid over
 *   ([BlendMode.PLUS]): where two drops are near, their water adds up between
 *   them, and that is the neck of water two drops meeting are joined by. The
 *   map keeps, in each pixel, how deep the water is (alpha), which way its
 *   surface faces (red and green, as a share of the depth) and how big a drop
 *   it is part of (blue).
 * - One shader ([SOURCE]) then draws the pane from the map: the misted
 *   street where there is no water and the street wiped clear where a drop
 *   has run, and in each drop the street from the other side of it.
 *
 * On a surface of its own ([SurfaceView]), below the app's window, which
 * leaves a hole for it, and drawn there by a renderer of its own: anything
 * moving in the app's window, however small, has the phone go over the
 * whole of the window's views at every frame, 11 ms of every frame on
 * Kayra's phone with nothing else moving (5 Dec, measured twice: once with
 * the pane drawn whole, once in tiles, the same). On its own surface a frame
 * of rain is this view's few drawings and nothing of the app's. And there
 * too in tiles, each drawn again only when a drop has changed in it: the
 * pane drawn whole at every frame was the whole screen through the shader,
 * 5 ms of the phone's drawing thirty times a second (5 Dec, measured).
 *
 * A frame draws again the one rectangle round every tile changed in it, and
 * two drops changing far apart are most of the pane: what is changing is
 * looked at as seldom as can be seen. A running drop every frame, thirty a
 * second; a drop landing, drying, drawn into another or eased along, and
 * the pane misting over, a third as often ([RESTING_EVERY]), all on the same
 * frame, so that two frames in three have only the running drops' tiles.
 *
 * The page's picture stays where it is under the hole, unseen: the glass of
 * the bars blurs it (`FrostView`), so that a pane of glass is the still
 * street blurred, which is what the mist is, and is never blurred again for
 * a drop moving.
 *
 * Drawn thirty times a second at most, while it is [active] and in sight, and
 * not at all while the app is away or the screen is off, where the window is
 * not visible; left as it was when it stops, and going on from there. A
 * shader, so Android 13 and later; before that the page does not put it up.
 * Put on the screen only once the street is ready to be drawn on it: before,
 * the hole would show nothing.
 *
 * The drops themselves are [RainSim], as the preview has them, measured in
 * the preview's points ([unit] of the view's pixels each). A tile is drawn
 * again when a drop in it has changed how it looks, and where the pane is
 * misting over again behind a drop that ran, a few times a second
 * ([RESTING_EVERY]), with the wiped pane given to the shader afresh.
 */
@SuppressLint("ViewConstructor")
class RainView(context: Context, appContext: AppContext) : ExpoView(context, appContext), ReactPointerEventsView {
  override val pointerEvents: PointerEvents = PointerEvents.NONE

  /** The picture as the page has it: its address, and where an upright or a sideways screen cuts it. */
  private var picture: String? = null
  private var across = 0.5f
  private var down = 0f
  private var active = false

  /** The street, at half the view's size, cut as the page cuts it; and misted, at a quarter, blurred. */
  private var street: Bitmap? = null
  private var mist: Bitmap? = null
  private var source: Bitmap? = null
  private var loading: String? = null

  /** The rain, in the preview's points, and how many of the view's pixels one of them is: its shorter side has 540. */
  internal var sim: RainSim? = null
  internal var unit = 1f
  /** The tiles of the pane a drop has changed in since they were last drawn: see [Composite]. */
  internal val dirty = HashSet<Int>()
  /** How each drop looked when it was last drawn, to tell which tiles a drop has changed in. */
  private var looks = IdentityHashMap<RainSim.Drop, FloatArray>()
  /** Steps since the wiped pane was last looked at, and how it was when each tile's shader was last given it. */
  private var sinceWiped = 0
  internal var given: FloatArray? = null
  private var lastDrawn = 0L
  private var running = false

  /**
   * The surfaces the rain is drawn on, strips of the pane side by side ([STRIPS]),
   * put up once there is a street to draw; whether each is there to draw on;
   * and what draws on them, Android 13 and later.
   */
  private val surfaces = arrayOfNulls<SurfaceView>(STRIPS)
  private val ready = BooleanArray(STRIPS)
  private var parts: Any? = null

  fun setPicture(uri: String?) {
    if (uri == picture) return
    picture = uri
    source = null
    load()
  }

  fun setAcross(share: Float) {
    if (share == across) return
    across = share
    cut()
  }

  fun setDown(share: Float) {
    if (share == down) return
    down = share
    cut()
  }

  fun setActive(on: Boolean) {
    active = on
    loop()
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    sized()
    cut()
  }

  /** The surfaces are laid here, each over its strip: what the layout round them would give them is a column. */
  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
    for (k in 0 until STRIPS) surfaces[k]?.layout(stripLeft(k), 0, stripRight(k), height)
  }

  /** Where strip [k] of the pane begins and ends across: whole tiles of it, [ACROSS] / [STRIPS] of them. */
  private fun stripLeft(k: Int) = min(width, k * (ACROSS / STRIPS) * tileSize(width))
  private fun stripRight(k: Int) = if (k == STRIPS - 1) width else min(width, (k + 1) * (ACROSS / STRIPS) * tileSize(width))

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    attached++
    main.removeCallbacks(letGo)
    // Put back up after being taken down (see below): the tiles made again, for renderers made again.
    if (Build.VERSION.SDK_INT >= 33 && parts == null && street != null) Composite.made(this)
    loop()
  }

  /**
   * Taken down, the renderers are let go at once, and what they hold on the
   * graphics chip with them: left for the collector, every theme of rain put
   * up and taken down again kept its own until then (5 Dec, found in the
   * code while glass themes were said to grow slower, switching between them).
   */
  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    loop()
    if (Build.VERSION.SDK_INT >= 33) Composite.gone(this)
    attached = max(0, attached - 1)
    if (attached == 0) main.postDelayed(letGo, LET_GO_MS)
  }

  override fun onWindowVisibilityChanged(visibility: Int) {
    super.onWindowVisibilityChanged(visibility)
    loop()
  }

  override fun onVisibilityChanged(changedView: View, visibility: Int) {
    super.onVisibilityChanged(changedView, visibility)
    loop()
  }

  /** The picture read off the main thread: from the app's own pictures in a build, from the packager while developing. */
  private fun load() {
    val uri = picture ?: return
    // Read once for every pane: a page with rain put up again has it at once, not the sharp street first.
    kept?.takeIf { it.first == uri }?.let {
      source = it.second
      cut()
      return
    }
    if (loading == uri) return
    loading = uri
    val main = Handler(Looper.getMainLooper())
    Thread {
      val read = runCatching { decode(uri) }.getOrNull()
      main.post {
        if (loading == uri) loading = null
        if (picture != uri) return@post
        source = read
        if (read != null) kept = uri to read
        cut()
      }
    }.start()
  }

  private fun decode(uri: String): Bitmap? {
    // At half its size: the street is drawn at half the view's, and a picture as large as a screen held whole was a screen's worth of memory twice over.
    val options = BitmapFactory.Options().apply {
      inPreferredConfig = Bitmap.Config.ARGB_8888
      inSampleSize = 2
      inScaled = false
    }
    return when {
      uri.startsWith("http") -> URL(uri).openStream().use { BitmapFactory.decodeStream(it, null, options) }
      uri.startsWith("file:") || uri.startsWith("content:") ->
        context.contentResolver.openInputStream(Uri.parse(uri))?.use { BitmapFactory.decodeStream(it, null, options) }
      else -> {
        // A picture of the app's own is a drawable named for its path in a build.
        val id = context.resources.getIdentifier(uri, "drawable", context.packageName)
        if (id == 0) null else BitmapFactory.decodeResource(context.resources, id, options)
      }
    }
  }

  /**
   * The street cut from the picture as the page cuts it (cover, by its top,
   * across where the theme says; sideways a little over two thirds down), at
   * half the view's size: what a drop shows of it is drawn smaller than it is,
   * and loses nothing for it. And the mist: the same at a quarter, blurred as
   * the agreed preview blurs it, a little darker, as through glass. Both are
   * read smoothly between their pixels (`FILTER_MODE_LINEAR`): read at the
   * nearest, they were squares on the screen (5 Dec, Kayra: "pixelated").
   * Then the surface is put up, if it is not yet.
   */
  private fun cut() {
    val picture = source ?: return
    if (width <= 0 || height <= 0) return
    val key = "${this.picture} $width $height $across $down"
    cutKept?.takeIf { it.key == key }?.let {
      street = it.street
      mist = it.mist
      shown()
      return
    }
    val w = max(1, width / 2)
    val h = max(1, height / 2)
    val cutting = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val scale = max(w.toFloat() / picture.width, h.toFloat() / picture.height)
    val left = (w - picture.width * scale) * across
    val top = (h - picture.height * scale) * down
    Canvas(cutting).drawBitmap(picture, Matrix().apply { setScale(scale, scale); postTranslate(left, top) }, Paint(Paint.FILTER_BITMAP_FLAG))
    val sharp = still(cutting)
    street = sharp
    val quarter = Bitmap.createScaledBitmap(cutting, max(1, w / 2), max(1, h / 2), true)
    // The preview's mist is a blur of 3.5 of its points; here as many, in pixels of a quarter of the view's.
    val blurred = Mist.blurred(quarter, MIST_BLUR * unit / 4f, 0.9f)
    val misted = still(blurred)
    mist = misted
    // What they were made from let go, where the chip holds a copy of its own.
    if (sharp !== cutting) cutting.recycle()
    if (quarter !== cutting) quarter.recycle()
    if (misted !== blurred) blurred.recycle()
    cutKept = Cut(key, sharp, misted)
    shown()
  }

  /**
   * A picture the shader reads that does not change, as one held by the
   * graphics chip: given as it was, one that could be drawn on, it was sent
   * to the chip again at every frame, three of them, a fifth of the time a
   * frame took (5 Dec, measured).
   */
  private fun still(bitmap: Bitmap): Bitmap =
    bitmap.copy(Bitmap.Config.HARDWARE, false) ?: bitmap.copy(bitmap.config ?: Bitmap.Config.ARGB_8888, false) ?: bitmap

  /**
   * A part of the pane as the rain has wiped it, cells [c0]..[c1] across and
   * [r0]..[r1] down, a cell of it a pixel, for a tile's shader to read: a
   * copy that cannot be drawn on, as [still] is, made afresh each time it
   * changes. Each tile its own, small: one picture of the whole pane given
   * afresh to a tile at a time, every tile held one of its own, a screen's
   * worth of them.
   */
  internal fun wiped(c0: Int, r0: Int, c1: Int, r1: Int): Bitmap {
    val sim = sim
    val columns = max(1, c1 - c0 + 1)
    val rows = max(1, r1 - r0 + 1)
    val bitmap = Bitmap.createBitmap(columns, rows, Bitmap.Config.ALPHA_8)
    if (sim != null) {
      val stride = bitmap.rowBytes
      val bytes = ByteArray(stride * rows)
      for (row in 0 until rows) for (column in 0 until columns) {
        val k = (r0 + row) * sim.columns + c0 + column
        if (k < sim.clear.size) bytes[row * stride + column] = (sim.clear[k] * 255f).toInt().coerceIn(0, 255).toByte()
      }
      bitmap.copyPixelsFromBuffer(ByteBuffer.wrap(bytes))
    }
    return bitmap.copy(Bitmap.Config.ALPHA_8, false) ?: bitmap
  }

  /** The rain for a view of this size: the one there was, if the size is the same, so that a page put up again has it as it was. */
  private fun sized() {
    if (width <= 0 || height <= 0) return
    unit = min(width, height) / RainSim.SHORT
    val key = "$width $height"
    looks = IdentityHashMap()
    simKept?.takeIf { it.first == key }?.let {
      sim = it.second
      return
    }
    sim = RainSim(width / unit, height / unit).also {
      it.warm()
      simKept = key to it
    }
  }

  /** The tiles made for the street, and the surfaces put up if they are not yet; else the pane drawn again. */
  private fun shown() {
    if (Build.VERSION.SDK_INT < 33) return
    Composite.made(this)
    if (surfaces[0] == null) {
      for (k in 0 until STRIPS) {
        surfaces[k] = SurfaceView(context).also { view ->
          view.holder.setFormat(PixelFormat.OPAQUE)
          view.holder.addCallback(Holding(k))
          addView(view)
          view.layout(stripLeft(k), 0, stripRight(k), height)
        }
      }
    } else {
      draw()
    }
  }

  private inner class Holding(val strip: Int) : SurfaceHolder.Callback2 {
    override fun surfaceCreated(holder: SurfaceHolder) {
      if (Build.VERSION.SDK_INT >= 33) Composite.onto(this@RainView, strip, holder)
      ready[strip] = true
    }

    override fun surfaceChanged(holder: SurfaceHolder, format: Int, w: Int, h: Int) = draw(wait = true, strip = strip)

    /** Drawn before the hole is shown, so that it never shows the surface empty. */
    override fun surfaceRedrawNeeded(holder: SurfaceHolder) = draw(wait = true, strip = strip)

    override fun surfaceDestroyed(holder: SurfaceHolder) {
      ready[strip] = false
      if (Build.VERSION.SDK_INT >= 33) Composite.onto(this@RainView, strip, null)
    }
  }

  /** A frame of the strips a drop has changed in, or, waited for, of [strip] (or every one). */
  private fun draw(wait: Boolean = false, strip: Int = -1) {
    if (Build.VERSION.SDK_INT < 33) return
    Composite.draw(this, wait, strip)
  }

  private fun loop() {
    val go = active && isAttachedToWindow && windowVisibility == VISIBLE && isShown
    if (go == running) return
    running = go
    val choreographer = Choreographer.getInstance()
    if (go) {
      lastDrawn = 0L
      choreographer.postFrameCallback(frame)
    } else {
      choreographer.removeFrameCallback(frame)
    }
  }

  private val frame: Choreographer.FrameCallback = object : Choreographer.FrameCallback {
    override fun doFrame(now: Long) {
      if (!running) return
      // Thirty a second is enough for water this slow, and half the work of sixty or more.
      if (now - lastDrawn >= FRAME_NS) {
        step((now - (if (lastDrawn == 0L) now else lastDrawn)) / 1e9f)
        lastDrawn = now
        draw()
      }
      Choreographer.getInstance().postFrameCallback(this)
    }
  }

  /**
   * Some rain more, and the tiles marked where a drop has changed how it
   * looks; and now and then the wiped pane given to the shader afresh, where
   * it is misting over again.
   */
  private fun step(seconds: Float) {
    val sim = sim ?: return
    sim.step(min(0.1f, seconds))
    if (Build.VERSION.SDK_INT < 33) return
    val next = IdentityHashMap<RainSim.Drop, FloatArray>(looks.size + 8)
    fun look(drop: RainSim.Drop) {
      val now = floatArrayOf(drop.x, drop.y, drop.r, drop.shown(), drop.run(), drop.splay(), drop.reach())
      val was = looks.remove(drop)
      if (was == null || differs(was, now)) {
        if (was != null) Composite.under(this, was, dirty)
        Composite.under(this, now, dirty)
        next[drop] = now
      } else {
        // As it was drawn, so that a drop changing slowly is drawn again once it has changed enough, not never.
        next[drop] = was
      }
    }
    sinceWiped++
    val resting = sinceWiped >= RESTING_EVERY
    for (drop in sim.sliders) look(drop)
    if (resting) {
      for (drop in sim.statics) look(drop)
      for (drop in sim.draining) look(drop)
      // Gone: where it was is drawn again without it.
      for (was in looks.values) Composite.under(this, was, dirty)
    } else {
      // Not looked at this time: kept as they were drawn, to be looked at next time.
      for ((drop, was) in looks) next[drop] = was
    }
    looks = next
    if (resting) {
      sinceWiped = 0
      Composite.wiped(this)
    }
  }

  /**
   * Whether a drop looks other than it did when it was last drawn, by as
   * much as can be seen: moved or grown by a third of a pixel, or more or
   * less there, drawn out or drawn together by a fiftieth. Every change at
   * all had some tile in every row and column of the pane drawn again at
   * every frame, drops easing toward where they were going by less than a
   * pixel (5 Dec, measured).
   */
  private fun differs(was: FloatArray, now: FloatArray): Boolean {
    val pixel = 0.35f / unit
    return abs(was[0] - now[0]) > pixel || abs(was[1] - now[1]) > pixel || abs(was[2] - now[2]) > pixel ||
      abs(was[3] - now[3]) > 0.02f || abs(was[4] - now[4]) > 0.02f || abs(was[5] - now[5]) > 0.02f
  }

  /** The two passes and the renderer they are drawn by, Android 13 and later. */
  @RequiresApi(33)
  private object Composite {
    /**
     * A square of the pane with the shader on it, drawn again only when a
     * drop has changed in it, or the wiped pane under it has.
     */
    private class Tile(
      val node: RenderNode,
      val shader: RuntimeShader,
      val x0: Int,
      val y0: Int,
      val w: Int,
      val h: Int,
      val strip: Int,
    )

    /**
     * A strip of the pane, its own surface drawn by a renderer of its own:
     * a frame redraws the one rectangle round everything changed in it, and
     * on one surface that was most of the pane at every frame, a drop
     * landing at one side and another running at the other, and all between
     * drawn again (5 Dec, measured). In strips, each one's rectangle is its
     * own.
     */
    private class Strip(val renderer: HardwareRenderer, val root: RenderNode)

    private class Parts(
      val strips: List<Strip>,
      var tiles: List<Tile> = emptyList(),
      var columns: Int = 1,
      var size: Int = 1,
    )

    private fun parts(view: RainView): Parts =
      view.parts as? Parts ?: Parts(
        List(STRIPS) {
          Strip(HardwareRenderer(), RenderNode("rain")).also { strip ->
            strip.renderer.setContentRoot(strip.root)
            strip.renderer.isOpaque = true
          }
        },
      ).also { view.parts = it }

    /**
     * The tiles made again for a new street or a new size, each with the
     * shader given the street, the mist, the wiped pane and where the tile
     * is; and the pane laid out of them once. Every tile to be drawn.
     */
    fun made(view: RainView) {
      val street = view.street ?: return
      val mist = view.mist ?: return
      val sim = view.sim ?: return
      val parts = parts(view)
      val size = tileSize(view.width)
      val columns = ceil(view.width / size.toFloat()).toInt()
      val rows = ceil(view.height / size.toFloat()).toInt()
      val tiles = ArrayList<Tile>(columns * rows)
      for (row in 0 until rows) for (column in 0 until columns) {
        val x0 = column * size
        val y0 = row * size
        val shader = RuntimeShader(SOURCE)
        val strip = min(STRIPS - 1, column / (ACROSS / STRIPS))
        val tile = Tile(RenderNode("rain-tile"), shader, x0, y0, min(size, view.width - x0), min(size, view.height - y0), strip)
        shader.setInputShader("street", scaled(street, view.width.toFloat() / street.width))
        shader.setInputShader("mist", scaled(mist, view.width.toFloat() / mist.width))
        shader.setInputShader("clear", wipedIn(view, sim, tile))
        shader.setFloatUniform("unit", view.unit)
        shader.setFloatUniform("light", -0.35f, -0.45f)
        shader.setFloatUniform("origin", x0.toFloat(), y0.toFloat())
        // Placed on its strip's surface, which begins where the strip does.
        val left = x0 - view.stripLeft(strip)
        tile.node.setPosition(left, y0, left + tile.w, y0 + tile.h)
        tile.node.setRenderEffect(RenderEffect.createRuntimeShaderEffect(shader, "water"))
        tiles.add(tile)
      }
      parts.tiles = tiles
      parts.columns = columns
      parts.size = size
      for ((k, strip) in parts.strips.withIndex()) {
        val wide = view.stripRight(k) - view.stripLeft(k)
        strip.root.setPosition(0, 0, wide, view.height)
        val root = strip.root.beginRecording(max(1, wide), view.height)
        for (tile in tiles) if (tile.strip == k) root.drawRenderNode(tile.node)
        strip.root.endRecording()
      }
      view.given = view.sim?.clear?.copyOf()
      view.dirty.clear()
      view.dirty.addAll(tiles.indices)
    }

    /** The tiles a drop that looks as [look] has it (see `step`) reaches into, by their place in the pane. */
    fun under(view: RainView, look: FloatArray, into: MutableSet<Int>) {
      val parts = view.parts as? Parts ?: return
      if (parts.tiles.isEmpty()) return
      val x = look[0] * view.unit
      val y = look[1] * view.unit
      val reach = look[6] * view.unit
      val rows = parts.tiles.size / parts.columns
      val c0 = max(0, floor((x - reach) / parts.size).toInt())
      val c1 = min(parts.columns - 1, floor((x + reach) / parts.size).toInt())
      val r0 = max(0, floor((y - reach) / parts.size).toInt())
      val r1 = min(rows - 1, floor((y + reach) / parts.size).toInt())
      for (row in r0..r1) for (column in c0..c1) into.add(row * parts.columns + column)
    }

    /**
     * The wiped pane given to the shader afresh, in the tiles where it has
     * changed by enough to be seen since it was last given there ([given]):
     * a track just wiped at once, and one misting over a step at a time,
     * the slower the more it has misted. Given everywhere it was wiped at
     * every turn, most of the pane was drawn again six times a second, the
     * tracks taking a dozen seconds to mist over to nothing (5 Dec, measured).
     */
    fun wiped(view: RainView) {
      val parts = view.parts as? Parts ?: return
      val sim = view.sim ?: return
      if (parts.tiles.isEmpty()) return
      val given = view.given ?: FloatArray(sim.clear.size).also { view.given = it }
      for ((index, tile) in parts.tiles.withIndex()) {
        val (c0, r0, c1, r1) = cells(view, sim, tile)
        // How far the pane here has changed from what the tile's shader was last given: wiped anew, or misted over since.
        var change = 0f
        for (row in r0..r1) for (column in c0..c1) {
          val k = row * sim.columns + column
          change = max(change, abs(sim.clear[k] - given[k]))
        }
        if (change < WIPED_STEP) continue
        for (row in r0..r1) for (column in c0..c1) {
          val k = row * sim.columns + column
          given[k] = sim.clear[k]
        }
        tile.shader.setInputShader("clear", wipedIn(view, sim, tile))
        tile.node.setRenderEffect(RenderEffect.createRuntimeShaderEffect(tile.shader, "water"))
        view.dirty.add(index)
      }
    }

    /** The cells of the wiped pane under [tile]: first and last across, first and last down. */
    private fun cells(view: RainView, sim: RainSim, tile: Tile): IntArray {
      val cell = view.unit * RainSim.CELL
      return intArrayOf(
        max(0, (tile.x0 / cell).toInt()),
        max(0, (tile.y0 / cell).toInt()),
        min(sim.columns - 1, ((tile.x0 + tile.w) / cell).toInt()),
        min(sim.rows - 1, ((tile.y0 + tile.h) / cell).toInt()),
      )
    }

    /** The wiped pane under [tile] as its shader reads it, where it is on the pane. */
    private fun wipedIn(view: RainView, sim: RainSim, tile: Tile): BitmapShader {
      val (c0, r0, c1, r1) = cells(view, sim, tile)
      val cell = view.unit * RainSim.CELL
      return BitmapShader(view.wiped(c0, r0, c1, r1), Shader.TileMode.CLAMP, Shader.TileMode.CLAMP).apply {
        filterMode = BitmapShader.FILTER_MODE_LINEAR
        setLocalMatrix(Matrix().apply { setScale(cell, cell); postTranslate(c0 * cell, r0 * cell) })
      }
    }

    /**
     * The renderers let go of, and all they hold: each tile's water and the
     * picture its shader made of it on the chip, and the shader with the
     * street and mist it was given; see `onDetachedFromWindow`. Left, they
     * filled the chip's memory a theme switch at a time, until the covers
     * and blurs of the rest of the app were sent to it again at every frame
     * (5 Dec, measured: 145 MB of the chip's memory to 330 in four rounds of
     * Rainy glass and back, the library scrolling at 65 ms a frame after).
     */
    fun gone(view: RainView) {
      val parts = view.parts as? Parts ?: return
      for (tile in parts.tiles) {
        tile.node.setRenderEffect(null)
        tile.node.discardDisplayList()
      }
      parts.tiles = emptyList()
      for (strip in parts.strips) {
        strip.root.discardDisplayList()
        strip.renderer.setSurface(null)
        strip.renderer.destroy()
      }
      view.parts = null
    }

    /** The surface of strip [k] to draw on, or none while there is none. */
    fun onto(view: RainView, k: Int, holder: SurfaceHolder?) {
      // A surface gone needs no renderer made for it: one let go of is not made again only to be told so.
      if (holder == null) {
        (view.parts as? Parts)?.strips?.getOrNull(k)?.renderer?.setSurface(null)
        return
      }
      parts(view).strips[k].renderer.setSurface(holder.surface)
    }

    /** Read smoothly between its pixels: in a shader a bitmap is otherwise read at the nearest, and drawn larger it was squares. */
    private fun scaled(bitmap: Bitmap, by: Float) =
      BitmapShader(bitmap, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP).apply {
        filterMode = BitmapShader.FILTER_MODE_LINEAR
        setLocalMatrix(Matrix().apply { setScale(by, by) })
      }

    /**
     * A frame: the water drawn again into the tiles a drop has changed in,
     * and those drawn through the shader onto the surface. The rest of the
     * pane is as it was, and is not drawn again: drawn whole, every frame was
     * the whole screen (5 Dec, measured).
     */
    fun draw(view: RainView, wait: Boolean, only: Int) {
      val parts = view.parts as? Parts ?: return
      val sim = view.sim ?: return
      if (view.dirty.isEmpty() && !wait) return
      val changed = BooleanArray(STRIPS)
      for (index in view.dirty) {
        val tile = parts.tiles.getOrNull(index) ?: continue
        changed[tile.strip] = true
        val canvas = tile.node.beginRecording(tile.w, tile.h)
        // A breath of water over the whole tile, too little to be a drop: a tile that drew nothing was not drawn at all,
        // nor its shader, and showed the street sharp where the mist should be.
        canvas.drawRect(0f, 0f, tile.w.toFloat(), tile.h.toFloat(), film)
        for (drop in sim.statics) pour(view, tile, canvas, drop)
        for (drop in sim.draining) pour(view, tile, canvas, drop)
        for (drop in sim.sliders) pour(view, tile, canvas, drop)
        tile.node.endRecording()
      }
      view.dirty.clear()
      for ((k, strip) in parts.strips.withIndex()) {
        if (!view.ready[k]) continue
        val asked = wait && (only < 0 || only == k)
        if (changed[k] || asked) strip.renderer.createRenderRequest().setWaitForPresent(asked).syncAndDraw()
      }
    }

    /**
     * One drop into a tile's water, as the preview's `blob` adds it: splayed
     * as it lands and drawing together after, drawn out downward as it runs
     * and narrower above, as a tear, turned upright by its running, its
     * outline a little uneven, and with the smaller drop run into it beside
     * it where it has one. As deep as it is there ([RainSim.Drop.shown]),
     * and the shallower the more it is splayed.
     */
    private fun pour(view: RainView, tile: Tile, canvas: Canvas, drop: RainSim.Drop) {
      val unit = view.unit
      val reach = drop.reach() * unit
      val x = drop.x * unit
      val y = drop.y * unit
      if (x + reach < tile.x0 || x - reach > tile.x0 + tile.w) return
      if (y + reach < tile.y0 || y - reach > tile.y0 + tile.h) return
      val run = drop.run()
      val splay = drop.splay()
      val sx = 1f + 1.6f * splay
      val sy = 1f + 0.9f * splay
      val alpha = drop.shown() / sqrt(sx * sy)
      if (alpha <= 0.004f) return
      val turn = drop.turn * (1f - run)
      val tear = Math.round(run * (TEARS - 1))
      val sprite = sprite(drop.outline, tear)
      val paint = paints[((drop.r / RMAX).coerceIn(0f, 1f) * (LEVELS - 1)).toInt()]
      paint.alpha = (alpha * 255f).toInt().coerceIn(0, 255)
      val rx = drop.r * sx * unit
      val ry = drop.r * drop.squash * sy * (1f + 0.45f * run) * unit
      draw(canvas, sprite, paint, x - tile.x0, y - tile.y0, rx, ry, turn)
      val twin = drop.twin
      if (twin != null && drop.r > 2f) {
        val k = twin[2]
        draw(canvas, sprite, paint, x + twin[0] * drop.r * 1.3f * unit - tile.x0, y + twin[1] * drop.r * 1.3f * unit - tile.y0, rx * k, ry * k, turn)
      }
    }

    private fun draw(canvas: Canvas, sprite: Bitmap, paint: Paint, x: Float, y: Float, rx: Float, ry: Float, turn: Float) {
      matrix.setTranslate(-SPRITE / 2f, -SPRITE / 2f)
      matrix.postScale(2f * REACH * rx / SPRITE, 2f * REACH * ry / SPRITE)
      matrix.postRotate(turn)
      matrix.postTranslate(x, y)
      canvas.drawBitmap(sprite, matrix, paint)
    }

    private val matrix = Matrix()
    private val film = Paint().apply {
      color = 0x01000000
      blendMode = BlendMode.PLUS
    }

    /** How big a drop is, kept in the map's blue: the same picture of a drop with its blue scaled, one paint for each of a few sizes. */
    private val paints = Array(LEVELS) { level ->
      Paint(Paint.FILTER_BITMAP_FLAG).apply {
        blendMode = BlendMode.PLUS
        val blue = level / (LEVELS - 1f)
        colorFilter = ColorMatrixColorFilter(ColorMatrix().apply { setScale(1f, 1f, blue, 1f) })
      }
    }

    private val sprites = arrayOfNulls<Bitmap>(RainSim.OUTLINES * TEARS)

    /**
     * A drop of one of the uneven outlines, drawn out as a tear by so much: its
     * depth in alpha (deepest in the middle, as a lens is), which way its
     * surface faces in red and green (a half for flat, less toward the left
     * or top, more toward the right or bottom), and its blue whole, for
     * [paints] to scale to its size. At half its depth, so that two meeting
     * add up to no more than the map can hold. As the preview's `blob`
     * shapes it, reaching [REACH] of its size from its middle.
     */
    fun sprite(outline: Int, tear: Int): Bitmap {
      val index = outline * TEARS + tear
      sprites[index]?.let { return it }
      val shape = Random(outline * 7919 + 1)
      val a1 = RainSim.between(shape, 0.02f, 0.07f)
      val p1 = RainSim.between(shape, 0f, RainSim.TAU)
      val a2 = RainSim.between(shape, 0.01f, 0.04f)
      val p2 = RainSim.between(shape, 0f, RainSim.TAU)
      val run = tear / (TEARS - 1f)
      val pixels = IntArray(SPRITE * SPRITE)
      for (j in 0 until SPRITE) for (i in 0 until SPRITE) {
        val qy = ((j + 0.5f) / (SPRITE / 2f) - 1f) * REACH
        // A tear: narrower above, by how fast it runs.
        val qx = ((i + 0.5f) / (SPRITE / 2f) - 1f) * REACH / max(0.35f, 1f - 0.55f * run * (-qy).coerceIn(0f, 1f))
        val angle = atan2(qy, qx)
        val edge = 1f + a1 * sin(3f * angle + p1) + a2 * sin(5f * angle + p2)
        val depth = max(0f, 1f - (qx * qx + qy * qy) / (edge * edge)) * 0.5f
        val a = (depth * 255).toInt()
        val r = ((qx.coerceIn(-1f, 1f) + 1f) / 2f * 255).toInt().coerceIn(0, 255)
        val g = ((qy.coerceIn(-1f, 1f) + 1f) / 2f * 255).toInt().coerceIn(0, 255)
        pixels[j * SPRITE + i] = (a shl 24) or (r shl 16) or (g shl 8) or 255
      }
      // Written as colours are, not yet multiplied by their alpha: the bitmap does that, which is the share of the depth.
      return Bitmap.createBitmap(pixels, SPRITE, SPRITE, Bitmap.Config.ARGB_8888).also { sprites[index] = it }
    }
  }

  /** A street and its mist, as cut for a view of one size: see [cut]. */
  private class Cut(val key: String, val street: Bitmap, val mist: Bitmap)

  companion object {
    /** The picture last read, the street and mist last cut and the rain last on, kept for the next pane: one at a time is all there is. */
    private var kept: Pair<String, Bitmap>? = null
    private var cutKept: Cut? = null
    private var simKept: Pair<String, RainSim>? = null

    /** How many panes of rain are up; with none for a while, the street and mist kept for the next are let go. */
    private var attached = 0
    private val main = Handler(Looper.getMainLooper())
    private val letGo = Runnable {
      if (attached > 0) return@Runnable
      // Only let go of, not recycled: a pane taken down may be put up again, and draws from what it still holds.
      kept = null
      cutKept = null
    }
    /** How long with no rain up before what was kept for the next is let go: going to another tab and back keeps it. */
    const val LET_GO_MS = 10_000L

    /** How far the preview's mist is blurred, in its points. */
    const val MIST_BLUR = 3.5f
    /** The largest a drop is in the preview, which the map's blue is a share of. */
    const val RMAX = 16f
    const val SPRITE = 64
    const val LEVELS = 16
    /** How many steps of being drawn out as a tear there are pictures of. */
    const val TEARS = 4
    /** How far from its middle a picture of a drop reaches, as a share of its size: its uneven outline reaches past it. */
    const val REACH = 1.2f
    /** How many steps of the rain between looking at the drops not running, and at the wiped pane: ten a second. */
    const val RESTING_EVERY = 3
    /** How much the wiped pane has to have changed in a tile, nought to one, for its shader to be given it afresh. */
    const val WIPED_STEP = 0.08f
    /** How many tiles across: a running drop has a tile or two of the pane drawn again, not the whole of it. */
    const val ACROSS = 6
    /**
     * How many strips, each a surface of its own: one. Three side by side
     * cost more than one, each drawing again at nearly every frame for a drop
     * changing somewhere in it, and each drawing a fixed cost (5 Dec,
     * measured: 331 ms a second against 252); kept, should it be worth it
     * once fewer drops change at a time.
     */
    const val STRIPS = 1

    /** How wide and tall a tile is on a view [width] wide. */
    fun tileSize(width: Int) = max(1, ceil(width / ACROSS.toFloat()).toInt())
    const val FRAME_NS = 30_000_000L

    /**
     * The pane from the map of its water, as `render` in the preview draws
     * it. Where the water is deep enough there is a drop, the street turned
     * over in it: each point shows the street on the far side of the drop,
     * a little wider than the drop. Its rim darker, a glint where its
     * surface faces the light, and the light it gathers along its foot.
     * [origin] is where the tile is on the pane, which the street, the mist
     * and the cleared pane are read by.
     */
    const val SOURCE = """
      uniform shader water;
      uniform shader street;
      uniform shader mist;
      uniform shader clear;
      uniform float unit;
      uniform float2 light;
      uniform float2 origin;

      half4 main(float2 p) {
        float2 at = p + origin;
        half4 w = water.eval(p);
        half4 wiped = clear.eval(at);
        half4 pane = mix(mist.eval(at), street.eval(at), wiped.a);
        float depth = w.a * 2.0;
        if (depth < 0.06) return pane;
        float2 n = (float2(w.r, w.g) * 2.0 - w.a) / w.a;
        float size = w.b / w.a * 16.0 * unit;
        half4 seen = street.eval(at - n * size * 2.6) * 1.22 + 0.04;
        float lean = length(n);
        seen.rgb *= 1.0 - 0.45 * smoothstep(0.75, 0.95, lean);
        float2 off = n - light;
        float glint = exp(-dot(off, off) / 0.03) * clamp((size / unit - 1.5) / 2.0, 0.0, 1.0);
        float foot = smoothstep(0.35, 0.75, n.y) * smoothstep(0.55, 0.8, lean) * (1.0 - smoothstep(0.85, 1.0, lean));
        seen.rgb += 0.75 * glint + 0.18 * foot;
        return mix(pane, half4(seen.rgb, 1.0), smoothstep(0.08, 0.26, depth));
      }
    """
  }
}

/** The mist of the pane: a picture blurred, three passes of a box each way, which is near enough a gaussian's. */
internal object Mist {
  fun blurred(source: Bitmap, sigma: Float, dim: Float): Bitmap {
    val w = source.width
    val h = source.height
    val pixels = IntArray(w * h)
    source.getPixels(pixels, 0, w, 0, 0, w, h)
    // Three boxes of this half-width blur as a gaussian of [sigma] does.
    val radius = max(1, Math.round((sqrt(4f * sigma * sigma + 1f) - 1f) / 2f))
    val other = IntArray(w * h)
    repeat(3) {
      box(pixels, other, w, h, radius, true)
      box(other, pixels, w, h, radius, false)
    }
    for (i in pixels.indices) {
      val c = pixels[i]
      val r = ((c shr 16 and 255) * dim).toInt()
      val g = ((c shr 8 and 255) * dim).toInt()
      val b = ((c and 255) * dim).toInt()
      pixels[i] = (255 shl 24) or (r shl 16) or (g shl 8) or b
    }
    return Bitmap.createBitmap(pixels, w, h, Bitmap.Config.ARGB_8888)
  }

  /** One pass of a box blur, along rows or down columns, from [from] into [into], its ends held at the edge's colour. */
  private fun box(from: IntArray, into: IntArray, w: Int, h: Int, radius: Int, rows: Boolean) {
    val lines = if (rows) h else w
    val length = if (rows) w else h
    val span = radius * 2 + 1
    for (line in 0 until lines) {
      var r = 0
      var g = 0
      var b = 0
      fun at(k: Int): Int {
        val i = k.coerceIn(0, length - 1)
        return if (rows) from[line * w + i] else from[i * w + line]
      }
      for (k in -radius..radius) {
        val c = at(k)
        r += c shr 16 and 255
        g += c shr 8 and 255
        b += c and 255
      }
      for (k in 0 until length) {
        val out = (255 shl 24) or ((r / span) shl 16) or ((g / span) shl 8) or (b / span)
        if (rows) into[line * w + k] = out else into[k * w + line] = out
        val add = at(k + radius + 1)
        val drop = at(k - radius)
        r += (add shr 16 and 255) - (drop shr 16 and 255)
        g += (add shr 8 and 255) - (drop shr 8 and 255)
        b += (add and 255) - (drop and 255)
      }
    }
  }
}
