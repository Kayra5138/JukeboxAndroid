package expo.modules.jukeboxaudio

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.view.View
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.LruCache
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import java.lang.ref.WeakReference
import java.util.concurrent.Executors

/**
 * A row of a close wall of covers, the covers drawn by this one view.
 *
 * As views of their own, a cover each, a row of thirteen was some forty views
 * -- the cover's box, the picture's and the picture's own -- and a wall flung
 * along put up and drew a few rows of them every frame, more than a frame
 * had room for at a hundred and twenty a second. Here a row is one view and
 * one drawing, of pictures read small from the covers' small copies and kept
 * in memory for the next time they come by.
 */
@SuppressLint("ViewConstructor")
class CoverRowView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private var covers: List<String?> = emptyList()
  private var cell = 0f
  private var gap = 0f
  private var pad = 0f
  private val tile = Paint().apply { isAntiAlias = false }
  private val picture = Paint(Paint.FILTER_BITMAP_FLAG)
  private val from = Rect()
  private val to = RectF()

  init {
    setWillNotDraw(false)
  }

  fun setCovers(value: List<String?>) {
    if (value == covers) return
    covers = value
    invalidate()
  }

  fun setCell(points: Float) {
    cell = points * resources.displayMetrics.density
    invalidate()
  }

  fun setGap(points: Float) {
    gap = points * resources.displayMetrics.density
    invalidate()
  }

  fun setPad(points: Float) {
    pad = points * resources.displayMetrics.density
    invalidate()
  }

  fun setFill(colour: Int) {
    tile.color = colour
    invalidate()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (cell <= 0f) return
    val side = Math.round(cell)
    val top = (height - cell) / 2f
    covers.forEachIndexed { index, uri ->
      val left = pad + index * (cell + gap)
      to.set(left, top, left + cell, top + cell)
      val drawn = uri?.let { CoverBitmaps.get(context, it, side, this) }
      if (drawn == null) {
        canvas.drawRect(to, tile)
        return@forEachIndexed
      }
      // The middle square of it, as a cover is shown everywhere (contentFit cover).
      val short = minOf(drawn.width, drawn.height)
      val x = (drawn.width - short) / 2
      val y = (drawn.height - short) / 2
      from.set(x, y, x + short, y + short)
      canvas.drawBitmap(drawn, from, to, picture)
    }
  }
}

/**
 * The pictures of the close walls, read small and kept: shared by every row,
 * so that a cover scrolled away and back is drawn from memory.
 */
object CoverBitmaps {
  // An eighth of what the app may hold, at most: some thousands of small pictures.
  private val kept = object : LruCache<String, Bitmap>((Runtime.getRuntime().maxMemory() / 8 / 1024).toInt()) {
    override fun sizeOf(key: String, value: Bitmap): Int = value.byteCount / 1024
  }
  private val reading = Executors.newFixedThreadPool(2)
  private val main = Handler(Looper.getMainLooper())
  // Who is waiting for each picture being read, to be drawn again when it is.
  private val waiting = HashMap<String, MutableList<WeakReference<View>>>()
  // What could not be read, not tried again.
  private val failed = HashSet<String>()

  /** The picture of [uri] about [side] pixels across, if it is read; otherwise read for [view], drawn again when it is. */
  fun get(context: Context, uri: String, side: Int, view: View): Bitmap? {
    val key = "$uri@${bucket(side)}"
    kept.get(key)?.let { return it }
    if (key in failed) return null
    val list = waiting[key]
    if (list != null) {
      if (list.none { it.get() === view }) list.add(WeakReference(view))
      return null
    }
    waiting[key] = mutableListOf(WeakReference(view))
    val app = context.applicationContext
    reading.execute {
      val read = try { read(app, uri, bucket(side)) } catch (_: Throwable) { null }
      main.post {
        if (read != null) kept.put(key, read) else failed.add(key)
        waiting.remove(key)?.forEach { it.get()?.invalidate() }
      }
    }
    return null
  }

  // Read at one of a few sizes, so that a wall of 13 and one of 21 share most of their pictures; the largest for a recap's pictures, drawn large.
  private fun bucket(side: Int): Int = if (side <= 64) 64 else if (side <= 128) 128 else if (side <= 256) 256 else 512

  private fun read(context: Context, uri: String, side: Int): Bitmap? {
    val path = when {
      uri.startsWith("/") -> uri
      uri.startsWith("file://") -> Uri.parse(uri).path
      else -> null
    }
    // A cover looked up and not kept as a file is fetched, once: it is read twice, for its size and then for itself.
    val fetched = if (uri.startsWith("https://") || uri.startsWith("http://")) {
      (java.net.URL(uri).openConnection() as java.net.HttpURLConnection).run {
        connectTimeout = 10_000
        readTimeout = 10_000
        try { inputStream.use { it.readBytes() } } finally { disconnect() }
      }
    } else null
    val open = {
      when {
        fetched != null -> java.io.ByteArrayInputStream(fetched)
        path != null -> java.io.FileInputStream(path)
        else -> context.contentResolver.openInputStream(Uri.parse(uri))
      }
    }
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    open()?.use { BitmapFactory.decodeStream(it, null, bounds) }
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
    var sample = 1
    while (minOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= side) sample *= 2
    val options = BitmapFactory.Options().apply {
      inSampleSize = sample
      inPreferredConfig = Bitmap.Config.RGB_565
    }
    val decoded = open()?.use { BitmapFactory.decodeStream(it, null, options) } ?: return null
    val short = minOf(decoded.width, decoded.height)
    if (short <= side) {
      decoded.prepareToDraw()
      return decoded
    }
    // Brought down to the size drawn, so that what is kept and taken to the graphics chip is no bigger than it.
    val scale = side.toFloat() / short
    val scaled = Bitmap.createScaledBitmap(decoded, Math.round(decoded.width * scale), Math.round(decoded.height * scale), true)
    if (scaled !== decoded) decoded.recycle()
    scaled.prepareToDraw()
    return scaled
  }
}
